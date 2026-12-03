import { Resend } from 'resend';

const resend = new Resend(process.env.RESEND_API_KEY);

const PAGE_PATHS = { review: 'reviews', boss: 'bossfeatures', excited: 'im-excited' };

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// The site's dark email shell, shared by the comment emails.
export function emailLayout(inner) {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#0d0820;font-family:Georgia,serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#0d0820;padding:40px 16px;">
    <tr><td align="center">
      <table width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;">
        <tr>
          <td style="background:#120a2a;border:1px solid rgba(190,173,229,0.14);border-radius:2px;padding:40px 36px;">
            ${inner}
          </td>
        </tr>
        <tr>
          <td style="padding:20px 0;text-align:center;">
            <p style="margin:0;font-size:10px;letter-spacing:0.1em;text-transform:uppercase;color:rgba(226,217,243,0.2);">katkronicles.com &middot; Personal game writing by Kat</p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

const button = (href, label) =>
  `<a href="${href}" style="display:inline-block;padding:12px 28px;background:#ff4fa3;color:#fff;font-family:Georgia,serif;font-size:11px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;text-decoration:none;border-radius:2px;">${label}</a>`;

// Tells Kat a comment was posted (or held). Errors are the caller's to catch.
export async function sendCommentAlert({ comment, type, slug, status, holdReason }) {
  const to = process.env.COMMENT_ALERT_TO;
  if (!to) return;

  const thread = `${type}/${slug}`;
  const pageUrl = `${process.env.SITE_URL}/${PAGE_PATHS[type]}/${slug}/`;
  const adminUrl = `${process.env.API_URL}/admin#c-${comment.id}`;
  const held = status === 'held';
  const label = held ? `Held (${holdReason})` : comment.parent_id ? 'New reply' : 'New comment';

  await resend.emails.send({
    from: "Kat Kronicles <kat@katkronicles.com>",
    to,
    subject: `${label} on ${thread}`,
    html: emailLayout(`
            <p style="margin:0 0 8px;font-size:10px;font-weight:700;letter-spacing:0.22em;text-transform:uppercase;color:#ff4fa3;">${escapeHtml(label)}</p>
            <h1 style="margin:0 0 4px;font-size:20px;font-weight:700;color:#e3dbf1;line-height:1.3;">${escapeHtml(comment.name)}</h1>
            <p style="margin:0 0 20px;font-size:12px;color:rgba(226,217,243,0.45);">
              on <a href="${pageUrl}" style="color:rgba(226,217,243,0.65);">${escapeHtml(thread)}</a>${comment.contains_spoiler ? ' &middot; marked as spoiler' : ''}
            </p>
            <p style="margin:0 0 28px;font-size:14px;color:rgba(226,217,243,0.75);line-height:1.7;white-space:pre-wrap;">${escapeHtml(comment.body)}</p>
            ${button(adminUrl, held ? 'Review in admin' : 'Open in admin')}
            ${held ? '<p style="margin:20px 0 0;font-size:11px;color:rgba(226,217,243,0.35);">This comment is hidden until you approve it.</p>' : ''}`),
  });
}
