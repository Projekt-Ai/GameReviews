import pool from '../db.js';
import { verifyTurnstile } from '../turnstile.js';
import { holdReason } from '../moderation.js';
import { sendCommentAlert } from '../comment-emails.js';

// Columns safe to send to the public. Never Select * here.
export const PUBLIC_COLUMNS = 'id, parent_id, name, is_author, body, contains_spoiler, created_at';

const threadParams = {
  type: 'object',
  required: ['type', 'slug'],
  properties: {
    type: { type: 'string', enum: ['review', 'boss', 'excited'] },
    slug: { type: 'string', pattern: '^[a-z0-9][a-z0-9-]*$', maxLength: 200 },
  },
};

const commentBody = {
  type: 'object',
  required: ['name', 'body'],
  properties: {
    name: { type: 'string', minLength: 1, maxLength: 50 },
    body: { type: 'string', minLength: 1, maxLength: 2000 },
    contains_spoiler: { type: 'boolean' },
    parentId: { type: 'string', format: 'uuid' },
    website: { type: 'string' },                          // honeypot
    turnstileToken: { type: 'string', maxLength: 2048 },  // checked in the handler, so a bot filling the honeypot still gets a fake 201
  },
};

export default async function commentRoutes(fastify) {
  // Visible comment counts per slug for one content type, e.g. { "barrel-roll-...": 4 }.
  // Counts the same comments the widget shows: replies only when their parent is visible too.
  fastify.get('/counts', {
    schema: {
      querystring: {
        type: 'object',
        required: ['type'],
        properties: { type: { type: 'string', enum: ['review', 'boss', 'excited'] } },
      },
    },
  }, async (request, reply) => {
    const { rows } = await pool.query(
      `Select substring(c.thread From position('/' In c.thread) + 1) As slug, count(*)::int As n
       From comments c
       Left Join comments p On p.id = c.parent_id
       Where c.thread Like $1
         And c.status = 'visible'
         And (c.parent_id Is Null Or p.status = 'visible')
       Group By c.thread`,
      [`${request.query.type}/%`]
    );
    reply.header('Cache-Control', 'public, max-age=300');
    return Object.fromEntries(rows.map(r => [r.slug, r.n]));
  });

  fastify.get('/:type/:slug',{ schema: { params: threadParams } }, async (request) => {
    const { type, slug } = request.params;
    const { rows } = await pool.query(
      `Select ${PUBLIC_COLUMNS} From comments
       Where thread = $1 And status = 'visible'
       Order By created_at Asc`,
      [`${type}/${slug}`]
    );
    return rows;
  });

  fastify.post('/:type/:slug', {
    schema: { params: threadParams, body: commentBody },
    config: { rateLimit: { max: 3, timeWindow: 120000 } },
  }, async (request, reply) => {
    const { type, slug } = request.params;
    const thread = `${type}/${slug}`;
    const { name, body, contains_spoiler, parentId, website, turnstileToken } = request.body;

    // 1. Honeypot: pretend it worked, save nothing.
    if (website) return reply.status(201).send({ status: 'visible', comment: null });

    // 2. Turnstile.
    if (!(await verifyTurnstile(turnstileToken, request.ip))) {
      return reply.status(400).send({ error: 'Verification failed. Please try again.' });
    }

    const cleanName = name.trim();
    const cleanBody = body.trim();
    if (!cleanName || !cleanBody) {
      return reply.status(400).send({ error: 'Name and comment are required.' });
    }

    // 3. Replies attach to a visible, top-level comment in the same thread.
    if (parentId) {
      const { rows } = await pool.query(
        `Select 1 From comments
         Where id = $1 And thread = $2 And status = 'visible' And parent_id Is Null`,
        [parentId, thread]
      );
      if (rows.length === 0) {
        return reply.status(400).send({ error: 'That comment can no longer be replied to.' });
      }
    }

    // 4. Hold rules.
    const reason = holdReason(cleanName, cleanBody);
    const status = reason ? 'held' : 'visible';

    // 5. Insert.
    const { rows } = await pool.query(
      `Insert Into comments (thread, parent_id, name, body, contains_spoiler, status, hold_reason)
       Values ($1, $2, $3, $4, $5, $6, $7)
       Returning ${PUBLIC_COLUMNS}`,
      [thread, parentId || null, cleanName, cleanBody, contains_spoiler || false, status, reason]
    );
    const comment = rows[0];

    // 6. Alert Kat without holding up the response; email failures never fail the post.
    sendCommentAlert({ comment, type, slug, status, holdReason: reason })
      .catch(err => console.error('Comment alert email failed:', err.message));

    return reply.status(201).send({ status, comment: status === 'visible' ? comment : null });
  });
}
