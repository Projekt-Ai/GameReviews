import { useState } from 'react';

function SpoilerBody({ text }) {
  const [revealed, setRevealed] = useState(false);
  if (revealed) return <p className="comment-body">{text}</p>;
  return (
    <p className="comment-body comment-spoiler">
      <button className="spoiler-reveal" onClick={() => setRevealed(true)}>
        Spoiler — click to reveal
      </button>
    </p>
  );
}

// One comment: head, badge, body, and (for top-level comments) a Reply button.
export default function Comment({ comment, nested = false, onReply, replying = false, children }) {
  return (
    <div className={nested ? 'comment comment-nested' : 'comment'}>
      <div className="comment-inner">
        <div>
          <div className="comment-head">
            <span className="comment-author">{comment.name}</span>
            {comment.is_author && <span className="comment-author-badge">Author</span>}
            <span className="comment-date">{new Date(comment.created_at).toLocaleDateString()}</span>
          </div>
          {comment.contains_spoiler
            ? <SpoilerBody text={comment.body} />
            : <p className="comment-body">{comment.body}</p>}
          {onReply && (
            <div className="comment-actions">
              <button className="comment-reply-btn" onClick={onReply} aria-expanded={replying}>
                Reply
              </button>
            </div>
          )}
        </div>
      </div>
      {children}
    </div>
  );
}
