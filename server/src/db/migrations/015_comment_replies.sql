USE echo;

-- Replies and @mentions in comments. Run once, after 014.
--
-- memory_comments.parent_id: the comment a reply answers, or NULL for a
-- comment on the Echo itself. Replies are one level deep: a reply to a
-- reply is saved under the same top comment. Deleting a comment deletes
-- its replies (and, through fk_notifications_comment, their notifications).
--
-- memory_comments.reply_to_id: for a reply to a reply, the reply it
-- answers, so the page can quote it. NULL for a comment on the Echo, for a
-- reply to the top comment, and once the answered reply is deleted.
--
-- notifications.type gains comment_reply ("replied to your comment") and
-- comment_mention ("mentioned you in a comment"). Mentions themselves
-- aren't stored: the server finds them in the comment's text.
--
-- Nothing existing changes: every comment so far is a top comment.

ALTER TABLE memory_comments
    ADD COLUMN parent_id BIGINT UNSIGNED NULL AFTER user_id,
    ADD CONSTRAINT fk_memory_comments_parent
        FOREIGN KEY (parent_id)
        REFERENCES memory_comments(id)
        ON DELETE CASCADE,
    ADD COLUMN reply_to_id BIGINT UNSIGNED NULL AFTER parent_id,
    ADD CONSTRAINT fk_memory_comments_reply_to
        FOREIGN KEY (reply_to_id)
        REFERENCES memory_comments(id)
        ON DELETE SET NULL,
    ADD INDEX idx_memory_comments_parent_id (parent_id),
    ADD INDEX idx_memory_comments_reply_to_id (reply_to_id);

ALTER TABLE notifications
    MODIFY type ENUM(
        'friend_request',
        'friend_accepted',
        'memory_like',
        'memory_comment',
        'friends_posted',
        'comment_reply',
        'comment_mention'
    ) NOT NULL;
