import { useState, useEffect, useRef } from 'react';
import { renderTurnstile } from './turnstile.js';

export const API_URL = import.meta.env.PUBLIC_COMMENTS_API || 'http://localhost:3000';
const NAME_MAX_LENGTH = 50;
const BODY_MAX_LENGTH = 2000;
const NAME_KEY = 'kk-comment-name';

function savedName() {
  try { return localStorage.getItem(NAME_KEY) || ''; } catch { return ''; }
}

function rememberName(name) {
  try { localStorage.setItem(NAME_KEY, name); } catch { /* private mode etc. */ }
}

// One form for both top-level comments and replies.
export default function CommentForm({ type, slug, parentId, onPosted, onCancel }) {
  const isReply = Boolean(parentId);
  const [name, setName] = useState('');
  const [body, setBody] = useState('');
  const [spoiler, setSpoiler] = useState(false);
  const [hp, setHp] = useState(''); // honeypot: hidden from people, bots fill it in
  const [token, setToken] = useState('');
  const [posting, setPosting] = useState(false);
  const [status, setStatus] = useState({ text: '', error: false });
  const turnstileEl = useRef(null);
  const widget = useRef(null);

  useEffect(() => { setName(savedName()); }, []);

  useEffect(() => {
    let cancelled = false;
    renderTurnstile(turnstileEl.current, {
      onToken: (t) => setToken(t),
      onExpire: () => setToken(''),
    })
      .then((w) => { if (cancelled) w.remove(); else widget.current = w; })
      .catch(() => setStatus({ text: "Couldn't load the spam check. Refresh and try again.", error: true }));
    return () => { cancelled = true; widget.current?.remove(); };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim() || !body.trim() || !token || posting) return;

    setPosting(true);
    setStatus({ text: 'Posting...', error: false });
    try {
      const res = await fetch(`${API_URL}/comments/${type}/${slug}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          body: body.trim(),
          contains_spoiler: spoiler,
          website: hp,
          turnstileToken: token,
          ...(parentId && { parentId }),
        }),
      });
      if (res.status === 429) throw new Error('Slow down a moment, then try again.');
      if (!res.ok) throw new Error("Couldn't post, try again.");

      const data = await res.json();
      rememberName(name.trim());
      setBody('');
      setSpoiler(false);
      if (data.status === 'held') {
        setStatus({ text: 'Thanks! Comments with links get a quick look before they go up.', error: false });
      } else {
        setStatus({ text: '', error: false });
      }
      onPosted?.(data.comment, data.status);
    } catch (err) {
      setStatus({ text: err.message || "Couldn't post, try again.", error: true });
    } finally {
      // Tokens are single-use: get a fresh one for the next post.
      setToken('');
      widget.current?.reset();
      setPosting(false);
    }
  };

  const ready = name.trim() && body.trim() && token && !posting;

  return (
    <form className={isReply ? 'comment comment-nested' : 'comment-form-wrap'} onSubmit={handleSubmit}>
      <div className={isReply ? 'comment-inner' : undefined}>
        <div className="comment-form">
          <input
            className="comment-name-input"
            type="text"
            placeholder="Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={NAME_MAX_LENGTH}
            aria-label="Name"
          />
          <input
            className="comment-hp"
            type="text"
            name="website"
            value={hp}
            onChange={(e) => setHp(e.target.value)}
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
          />
          <textarea
            className="comment-textarea"
            placeholder={isReply ? 'Write a reply...' : 'Write a comment...'}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            maxLength={BODY_MAX_LENGTH}
            aria-label={isReply ? 'Reply' : 'Comment'}
            autoFocus={isReply}
          />
          <p className="comment-char-count" aria-live="polite">
            {body.length}/{BODY_MAX_LENGTH}
          </p>
          <div ref={turnstileEl} className="comment-turnstile" />
          <div className="comment-form-footer">
            <label className="comment-spoiler-label">
              <input type="checkbox" checked={spoiler} onChange={(e) => setSpoiler(e.target.checked)} />
              Contains spoiler
            </label>
            {onCancel && (
              <button type="button" className="comment-reply-btn" onClick={onCancel}>
                Cancel
              </button>
            )}
            <button className="comment-submit" type="submit" disabled={!ready}>
              {isReply ? 'Post Reply' : 'Post Comment'}
            </button>
          </div>
          {status.text && (
            <p className="comment-form-status" data-state={status.error ? 'error' : undefined} aria-live="polite">
              {status.text}
            </p>
          )}
        </div>
      </div>
    </form>
  );
}
