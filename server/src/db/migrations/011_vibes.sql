USE echo;

-- Vibes (issue #55). Run once.
--
-- Friends now react to an Echo with a vibe instead of a like (see
-- server/src/services/vibeRules.js):
--
--   - memory_vibes: one vibe per person per Echo. photo_url is the
--     selfie of an in-the-moment reaction; regular vibes have none.
--   - vibe_selfies: each person's saved selfie for a regular vibe.
--   - users.last_vibe: the vibe a one-tap reaction gives next.
--
-- Existing likes are copied as 🥰 Love it vibes, at the time they were
-- liked. Likes on your own Echo are not copied, since vibes can't be given
-- to your own Echo. memory_likes is left in place and is no longer used.
--
-- Preview what is copied:
--   SELECT COUNT(*) FROM memory_likes l
--   INNER JOIN memories m ON m.id = l.memory_id
--   WHERE m.user_id <> l.user_id;

ALTER TABLE users
    ADD COLUMN last_vibe VARCHAR(32) NULL AFTER favorite_genres;

CREATE TABLE IF NOT EXISTS memory_vibes (
    memory_id BIGINT UNSIGNED NOT NULL,
    user_id BIGINT UNSIGNED NOT NULL,

    vibe VARCHAR(32) NOT NULL,

    photo_url VARCHAR(500) NULL,
    photo_public_id VARCHAR(255) NULL,

    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    -- When the vibe was last set or changed: the list's order.
    updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (memory_id, user_id),

    CONSTRAINT fk_memory_vibes_memory
        FOREIGN KEY (memory_id)
        REFERENCES memories(id)
        ON DELETE CASCADE,

    CONSTRAINT fk_memory_vibes_user
        FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE CASCADE,

    INDEX idx_memory_vibes_memory_updated (memory_id, updated_at),
    INDEX idx_memory_vibes_user_id (user_id)
);

CREATE TABLE IF NOT EXISTS vibe_selfies (
    user_id BIGINT UNSIGNED NOT NULL,
    vibe VARCHAR(32) NOT NULL,

    photo_url VARCHAR(500) NOT NULL,
    photo_public_id VARCHAR(255) NOT NULL,

    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (user_id, vibe),

    CONSTRAINT fk_vibe_selfies_user
        FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE CASCADE
);

INSERT IGNORE INTO memory_vibes (memory_id, user_id, vibe, created_at, updated_at)
SELECT l.memory_id, l.user_id, 'love', l.created_at, l.created_at
FROM memory_likes l
INNER JOIN memories m
    ON m.id = l.memory_id
WHERE m.user_id <> l.user_id;
