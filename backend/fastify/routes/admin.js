import crypto from 'crypto';
import pool from '../db.js';
import { Resend } from 'resend';

const resend = new Resend(process.env.RESEND_API_KEY);

const SESSION_DAYS = 30;
const sha256 = (value) => crypto.createHash('sha256').update(String(value)).digest();
const ADMIN_COLUMNS = 'id, parent_id, thread, name, body, status, hold_reason, is_author, contains_spoiler, created_at';

function passwordMatches(typed) {
    const expected = process.env.ADMIN_PASS;
    if (!expected || typeof typed !== 'string') return false;
    // Hash both first so the buffers are the same length, as timingSafeEqual requires.
    return crypto.timingSafeEqual(sha256(typed), sha256(expected));
}

export default async function adminRoutes(fastify) {
    fastify.addHook('preHandler', async (request, reply) => {
        const url = request.url.split('?')[0];
        if (url === '/admin/login' || url === '/admin' || url === '/admin/') return;

        const cookie = request.cookies['admin_token'];
        if (cookie) {
            const { rowCount } = await pool.query(
                `Select 1 From admin_sessions Where token_hash = $1 And expires_at > now()`,
                [sha256(cookie).toString('hex')]
            );
            if (rowCount > 0) return;
        }
        return reply.status(401).send({ error: 'Unauthorized' });
    });

    fastify.get('/', async (_request, reply) => {
        reply.header('Cache-Control', 'no-cache, no-store, must-revalidate');
        return reply.sendFile('admin.html');
    });

    fastify.post('/login', { config: { rateLimit: { max: 10, timeWindow: '15m' } } }, async (request, reply) => {
        if (!passwordMatches(request.body?.password)) {
            return reply.status(401).send({ error: 'Invalid password' });
        }

        await pool.query(`Delete From admin_sessions Where expires_at < now()`);
        const token = crypto.randomBytes(32).toString('hex');
        await pool.query(
            `Insert Into admin_sessions (token_hash, expires_at)
             Values ($1, now() + make_interval(days => $2))`,
            [sha256(token).toString('hex'), SESSION_DAYS]
        );
        reply.setCookie('admin_token', token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict',
            path: '/admin',
            maxAge: SESSION_DAYS * 24 * 60 * 60,
        });
        return reply.send({ success: true });
    });

    // A plain fetch from admin.html, used on load to decide whether to show the login form.
    fastify.get('/session', async () => ({ ok: true }));

    fastify.post('/logout', async (request, reply) => {
        const cookie = request.cookies['admin_token'];
        await pool.query(`Delete From admin_sessions Where token_hash = $1`, [sha256(cookie).toString('hex')]);
        reply.clearCookie('admin_token', { path: '/admin' });
        return reply.send({ success: true });
    });

    fastify.get('/comments', async (request, reply) => {
        const status = request.query.status || 'held';
        if (status === 'all') {
            const { rows } = await pool.query(`Select ${ADMIN_COLUMNS} From comments Order By created_at Desc`);
            return rows;
        }
        if (!['held', 'visible', 'hidden'].includes(status)) {
            return reply.status(400).send({ error: 'Unknown status' });
        }
        const { rows } = await pool.query(
            `Select ${ADMIN_COLUMNS} From comments Where status = $1 Order By created_at Desc`,
            [status]
        );
        return rows;
    });

    fastify.get('/comments/counts', async () => {
        const { rows } = await pool.query(`Select status, count(*)::int As n From comments Group By status`);
        return Object.fromEntries(rows.map(r => [r.status, r.n]));
    });

    fastify.patch('/comments/:id/status', {
        schema: {
            body: {
                type: 'object',
                required: ['status'],
                properties: { status: { type: 'string', enum: ['visible', 'held', 'hidden'] } },
            },
        },
    }, async (request, reply) => {
        const { rowCount } = await pool.query(
            `Update comments Set status = $1 Where id = $2`,
            [request.body.status, request.params.id]
        );
        if (rowCount === 0) return reply.status(404).send({ error: 'Not found' });
        return { success: true };
    });

    // Reply as Kat. Replies are one level deep, so replying to a reply attaches to its parent.
    fastify.post('/comments/:id/reply', {
        schema: {
            body: {
                type: 'object',
                required: ['body'],
                properties: {
                    body: { type: 'string', minLength: 1, maxLength: 2000 },
                    contains_spoiler: { type: 'boolean' },
                },
            },
        },
    }, async (request, reply) => {
        const { rows: target } = await pool.query(
            `Select thread, Coalesce(parent_id, id) As root From comments Where id = $1`,
            [request.params.id]
        );
        if (target.length === 0) return reply.status(404).send({ error: 'Not found' });
        const body = request.body.body.trim();
        if (!body) return reply.status(400).send({ error: 'Body is required' });

        const { rows } = await pool.query(
            `Insert Into comments (thread, parent_id, name, body, contains_spoiler, is_author, status)
             Values ($1, $2, $3, $4, $5, true, 'visible')
             Returning ${ADMIN_COLUMNS}`,
            [target[0].thread, target[0].root, process.env.AUTHOR_NAME || 'Kat', body, request.body.contains_spoiler || false]
        );
        return reply.status(201).send(rows[0]);
    });

    fastify.patch('/comments/:id/spoiler', async (request, reply) => {
        const { id } = request.params;
        const { rows } = await pool.query(
            `Update comments Set contains_spoiler = Not contains_spoiler Where id = $1 Returning contains_spoiler`,
            [id]
        );
        if (rows.length === 0) return reply.status(404).send({ error: 'Not found' });
        reply.send({ success: true, contains_spoiler: rows[0].contains_spoiler });
    });

    fastify.patch('/comments/:id/author', async (request, reply) => {
        const { id } = request.params;
        const { rows } = await pool.query(
            `Update comments Set is_author = Not is_author Where id = $1 Returning is_author`,
            [id]
        );
        if (rows.length === 0) return reply.status(404).send({ error: 'Not found' });
        reply.send({ success: true, is_author: rows[0].is_author });
    });

    fastify.patch('/comments/:id', async (request, reply) => {
        const { id } = request.params;
        const { body } = request.body;
        if (!body || !body.trim()) return reply.status(400).send({ error: 'Body is required' });
        const { rowCount } = await pool.query(
            `Update comments Set body = $1 Where id = $2`,
            [body.trim(), id]
        );
        if (rowCount === 0) return reply.status(404).send({ error: 'Not found' });
        reply.send({ success: true });
    });

    fastify.delete('/comments/:id', async (request, reply) => {
        const { id } = request.params;
        // Replies go too; otherwise the parent_id foreign key blocks deleting a comment that has replies.
        await pool.query(
            `Delete From comments Where id = $1 Or parent_id = $1`,
            [id]
        );
        reply.send({ success: true });
    });

    fastify.post('/notify', async (request, reply) => {
        const { title, url, blurb } = request.body;
        if (!title || !url) return reply.status(400).send({ error: 'title and url are required' });

        const { rowCount: inserted } = await pool.query(
            `INSERT INTO notifications (url, title) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
            [url, title]
        );
        if (inserted === 0) return reply.status(409).send({ error: `Already notified for ${url}` });

        const { rows } = await pool.query(
            `SELECT email, token FROM subs WHERE confirmed = true`
        );
        if (rows.length === 0) return reply.send({ success: true, sent: 0 });

        const articleUrl = `${process.env.SITE_URL}${url}`;

        await Promise.all(rows.map(({ email, token }) => {
            const unsubLink = `${process.env.SITE_URL}/subscribe/unsubscribe?token=${token}`;
            return resend.emails.send({
                from: 'Kat Kronicles <kat@katkronicles.com>',
                to: email,
                subject: `New post: ${title}`,
                html: `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#0d0820;font-family:Georgia,serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#0d0820;padding:40px 16px;">
    <tr><td align="center">
      <table width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;">
        <tr>
          <td style="background:#120a2a;border:1px solid rgba(190,173,229,0.14);border-radius:2px;padding:40px 36px;">
            <p style="margin:0 0 8px;font-family:Georgia,serif;font-size:10px;font-weight:700;letter-spacing:0.22em;text-transform:uppercase;color:#ff4fa3;">New from Kat's Kronicles</p>
            <h1 style="margin:0 0 16px;font-family:Georgia,serif;font-size:22px;font-weight:700;color:#e3dbf1;line-height:1.3;">${title}</h1>
            ${blurb ? `<p style="margin:0 0 24px;font-size:14px;color:rgba(226,217,243,0.65);line-height:1.7;">${blurb}</p>` : ''}
            <a href="${articleUrl}" style="display:inline-block;padding:12px 28px;background:#ff4fa3;color:#fff;font-family:Georgia,serif;font-size:11px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;text-decoration:none;border-radius:2px;">Read Now</a>
          </td>
        </tr>
        <tr>
          <td style="padding:20px 0;text-align:center;">
            <p style="margin:0 0 4px;font-size:10px;letter-spacing:0.1em;text-transform:uppercase;color:rgba(226,217,243,0.2);">katkronicles.com &middot; Personal game writing by Kat</p>
            <a href="${unsubLink}" style="font-size:10px;color:rgba(226,217,243,0.2);">Unsubscribe</a>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`
            });
        }));

        reply.send({ success: true, sent: rows.length });
    });
}