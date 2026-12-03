import { useState, useEffect, useRef } from 'react';
import Comment from './Comment.jsx';
import CommentForm, { API_URL } from './CommentForm.jsx';

// type: 'review' | 'boss' | 'excited'; slug: the entry's slug.
export default function CommentsWidget({ type, slug }) {
  const [comments, setComments] = useState([]);
  const [loadError, setLoadError] = useState(false);
  const [replyTo, setReplyTo] = useState(null);
  const jumped = useRef(false);

  useEffect(() => {
    fetch(`${API_URL}/comments/${type}/${slug}`)
      .then((res) => {
        if (!res.ok) throw new Error();
        return res.json();
      })
      .then(setComments)
      .catch(() => setLoadError(true));
  }, [type, slug]);

  // A link like /reviews/x/#c-<id> arrives before the comments exist, so the browser
  // can't scroll to it. Once they've loaded, jump to the linked comment and highlight it.
  useEffect(() => {
    if (jumped.current || comments.length === 0 || !location.hash.startsWith('#c-')) return;
    jumped.current = true;
    const el = document.getElementById(location.hash.slice(1));
    if (!el) return;
    el.scrollIntoView({ block: 'center' });
    el.classList.add('comment-linked');
  }, [comments]);

  const addComment = (comment, status) => {
    if (status === 'visible' && comment) setComments((list) => [...list, comment]);
  };

  const topLevel = comments.filter((c) => !c.parent_id);
  const topIds = new Set(topLevel.map((c) => c.id));
  // Replies whose parent was hidden are dropped rather than shown out of place.
  const shown = comments.filter((c) => !c.parent_id || topIds.has(c.parent_id));
  const repliesTo = (id) => comments.filter((c) => c.parent_id === id);

  return (
    <section className="review-comments" data-comment-thread={`${type}/${slug}`}>
      <div className="comments-header">
        <span className="comments-header-pip"></span>
        <h2 className="comments-title">Discussion</h2>
        <span className="comments-count">{shown.length}</span>
      </div>

      <CommentForm type={type} slug={slug} onPosted={addComment} />
      {loadError && (
        <p className="comment-form-status" data-state="error">Failed to load comments.</p>
      )}

      <div className="comments-list">
        {topLevel.map((comment) => {
          const replies = repliesTo(comment.id);
          const replying = replyTo === comment.id;
          return (
            <Comment
              key={comment.id}
              comment={comment}
              replying={replying}
              onReply={() => setReplyTo(replying ? null : comment.id)}
            >
              {(replies.length > 0 || replying) && (
                <div className="comment-replies">
                  {replies.map((reply) => (
                    <Comment key={reply.id} comment={reply} nested />
                  ))}
                  {replying && (
                    <CommentForm
                      type={type}
                      slug={slug}
                      parentId={comment.id}
                      onPosted={(c, status) => {
                        addComment(c, status);
                        if (status === 'visible') setReplyTo(null);
                      }}
                      onCancel={() => setReplyTo(null)}
                    />
                  )}
                </div>
              )}
            </Comment>
          );
        })}
      </div>
    </section>
  );
}
