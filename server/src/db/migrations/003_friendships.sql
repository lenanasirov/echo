USE echo;

-- One row per pair of users, whichever user sent the request.
-- The service always stores the smaller user ID in user_low_id. MySQL does
-- not allow a CHECK constraint on columns that have ON DELETE CASCADE, so
-- that order (which also rules out befriending yourself) is enforced by
-- friendshipService.js, the only code that writes this table.
CREATE TABLE IF NOT EXISTS friendships (
    user_low_id BIGINT UNSIGNED NOT NULL,
    user_high_id BIGINT UNSIGNED NOT NULL,
    requester_id BIGINT UNSIGNED NOT NULL,

    status ENUM('pending', 'accepted') NOT NULL DEFAULT 'pending',

    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    accepted_at TIMESTAMP(3) NULL,

    PRIMARY KEY (user_low_id, user_high_id),

    INDEX idx_friendships_low_status (user_low_id, status),
    INDEX idx_friendships_high_status (user_high_id, status),

    CONSTRAINT fk_friendships_user_low
        FOREIGN KEY (user_low_id)
        REFERENCES users(id)
        ON DELETE CASCADE,

    CONSTRAINT fk_friendships_user_high
        FOREIGN KEY (user_high_id)
        REFERENCES users(id)
        ON DELETE CASCADE,

    CONSTRAINT fk_friendships_requester
        FOREIGN KEY (requester_id)
        REFERENCES users(id)
        ON DELETE CASCADE
);
