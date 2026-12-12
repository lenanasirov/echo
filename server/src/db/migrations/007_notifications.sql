USE echo;

-- Notifications (issue #45): one row per thing a user is told about.
--
-- Rows are written by the server in the same transaction as the action
-- that causes them: a friend request, an accepted request, a like or a
-- comment. Undoing the action deletes the row, and deleting a user, a
-- memory or a comment deletes its notifications through the foreign keys.
--
-- memory_id, comment_id and cycle_id say what the notification is about;
-- which one is set depends on the type. friends_posted is used from
-- Batch 3, for friends posting in the current cycle.
CREATE TABLE IF NOT EXISTS notifications (
    id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,

    -- Who is told, and who did it.
    user_id BIGINT UNSIGNED NOT NULL,
    actor_id BIGINT UNSIGNED NOT NULL,

    type ENUM(
        'friend_request',
        'friend_accepted',
        'memory_like',
        'memory_comment',
        'friends_posted'
    ) NOT NULL,

    memory_id BIGINT UNSIGNED NULL,
    comment_id BIGINT UNSIGNED NULL,
    cycle_id VARCHAR(100) NULL,

    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    read_at TIMESTAMP(3) NULL,

    -- Listing a user's notifications newest first, and counting unread ones.
    INDEX idx_notifications_user_id (user_id, id),
    INDEX idx_notifications_user_read (user_id, read_at),

    -- Finding the notifications an undone action created.
    INDEX idx_notifications_actor_type (actor_id, type),

    CONSTRAINT fk_notifications_user
        FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE CASCADE,

    CONSTRAINT fk_notifications_actor
        FOREIGN KEY (actor_id)
        REFERENCES users(id)
        ON DELETE CASCADE,

    CONSTRAINT fk_notifications_memory
        FOREIGN KEY (memory_id)
        REFERENCES memories(id)
        ON DELETE CASCADE,

    CONSTRAINT fk_notifications_comment
        FOREIGN KEY (comment_id)
        REFERENCES memory_comments(id)
        ON DELETE CASCADE,

    CONSTRAINT fk_notifications_cycle
        FOREIGN KEY (cycle_id)
        REFERENCES echo_cycles(id)
        ON DELETE CASCADE
);
