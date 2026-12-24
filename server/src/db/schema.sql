CREATE DATABASE IF NOT EXISTS echo;

USE echo;


-- ============================================
-- Users
-- ============================================

CREATE TABLE users (
    id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,

    name VARCHAR(100) NOT NULL,
    username VARCHAR(50) NOT NULL UNIQUE,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,

    -- The emoji avatar, shown when there is no profile photo.
    avatar VARCHAR(255) NULL,
    -- The profile photo in Cloudinary (issue #50).
    avatar_url VARCHAR(500) NULL,
    avatar_public_id VARCHAR(255) NULL,
    -- The photo it was cropped from, and that crop as JSON, for reframing.
    avatar_original_url VARCHAR(500) NULL,
    avatar_original_public_id VARCHAR(255) NULL,
    avatar_crop VARCHAR(255) NULL,
    bio TEXT NULL,

    -- The profile song and up to 3 favourite genre IDs, comma-separated.
    profile_song_spotify_track_id VARCHAR(64) NULL,
    profile_song_title VARCHAR(255) NULL,
    profile_song_artist VARCHAR(255) NULL,
    profile_song_album_art_url VARCHAR(500) NULL,
    favorite_genres VARCHAR(255) NULL,

    -- Whether new Echoes get the place from the phone's location (013).
    share_location BOOLEAN NOT NULL DEFAULT FALSE,

    -- Whether that place names the neighbourhood too (014).
    share_neighbourhood BOOLEAN NOT NULL DEFAULT FALSE,

    -- The vibe a one-tap reaction gives next (issue #55).
    last_vibe VARCHAR(32) NULL,

    streak INT UNSIGNED NOT NULL DEFAULT 0,
    last_streak_cycle_id VARCHAR(100) NULL,

    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX idx_users_username (username),
    INDEX idx_users_email (email)
);


-- ============================================
-- Friendships
-- ============================================

-- One row per pair of users, whichever user sent the request.
-- The service always stores the smaller user ID in user_low_id. MySQL does
-- not allow a CHECK constraint on columns that have ON DELETE CASCADE, so
-- that order (which also rules out befriending yourself) is enforced by
-- friendshipService.js, the only code that writes this table.
CREATE TABLE friendships (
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


-- ============================================
-- Echo Cycles
-- ============================================

CREATE TABLE echo_cycles (
    id VARCHAR(100) PRIMARY KEY,

    started_at TIMESTAMP(3) NOT NULL,
    ends_at TIMESTAMP(3) NOT NULL,

    previous_cycle_id VARCHAR(100) NULL,

    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX idx_echo_cycles_started_at (started_at),
    INDEX idx_echo_cycles_ends_at (ends_at),

    -- At most one successor per cycle, so concurrent rotation can't split it.
    UNIQUE KEY uq_echo_cycles_previous_cycle (previous_cycle_id),

    CONSTRAINT fk_echo_cycles_previous_cycle
        FOREIGN KEY (previous_cycle_id)
        REFERENCES echo_cycles(id)
        ON DELETE SET NULL
);


-- ============================================
-- Memories / Echoes
-- ============================================

CREATE TABLE memories (
    id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,

    user_id BIGINT UNSIGNED NOT NULL,

    -- Sent by the client once per Create Memory visit, so a repeated save
    -- of the same form is rejected instead of stored twice.
    client_request_id VARCHAR(64) NULL,
    cycle_id VARCHAR(100) NOT NULL,

    spotify_track_id VARCHAR(100) NULL,
    song_title VARCHAR(255) NULL,
    song_artist VARCHAR(255) NULL,
    song_album_art_url VARCHAR(500) NULL,

    -- The mood's ID, such as "happy" (see services/moodRules.js).
    mood VARCHAR(100) NULL,
    caption TEXT NULL,
    location VARCHAR(255) NULL,

    image_url VARCHAR(500) NULL,
    image_public_id VARCHAR(500) NULL,

    -- The front camera's photo, taken with the back one (migration 012).
    selfie_url VARCHAR(500) NULL,
    selfie_public_id VARCHAR(500) NULL,

    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    CONSTRAINT fk_memories_user
        FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE CASCADE,

    CONSTRAINT fk_memories_cycle
        FOREIGN KEY (cycle_id)
        REFERENCES echo_cycles(id)
        ON DELETE CASCADE,

    INDEX idx_memories_user_id (user_id),
    INDEX idx_memories_cycle_id (cycle_id),
    INDEX idx_memories_created_at (created_at),
    UNIQUE KEY uq_memories_user_client_request (user_id, client_request_id),

    INDEX idx_memories_user_cycle (user_id, cycle_id)
);


-- ============================================
-- Likes (replaced by vibes in migration 011; kept, no longer used)
-- ============================================

CREATE TABLE memory_likes (
    memory_id BIGINT UNSIGNED NOT NULL,
    user_id BIGINT UNSIGNED NOT NULL,

    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (memory_id, user_id),

    CONSTRAINT fk_memory_likes_memory
        FOREIGN KEY (memory_id)
        REFERENCES memories(id)
        ON DELETE CASCADE,

    CONSTRAINT fk_memory_likes_user
        FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE CASCADE,

    INDEX idx_memory_likes_user_id (user_id)
);


-- ============================================
-- Vibes (issue #55)
-- ============================================

-- One vibe per person per Echo. photo_url is the selfie of an
-- in-the-moment reaction; regular vibes have none.
CREATE TABLE memory_vibes (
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

-- Each person's saved selfie for a regular vibe.
CREATE TABLE vibe_selfies (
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


-- ============================================
-- Comments
-- ============================================

CREATE TABLE memory_comments (
    id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,

    memory_id BIGINT UNSIGNED NOT NULL,
    user_id BIGINT UNSIGNED NOT NULL,
    -- The comment a reply answers; NULL for a comment on the Echo. One
    -- level deep: a reply to a reply is saved under the same top comment.
    parent_id BIGINT UNSIGNED NULL,
    -- For a reply to a reply, the reply it answers (quoted on the page);
    -- NULL otherwise, and once that reply is deleted.
    reply_to_id BIGINT UNSIGNED NULL,

    content TEXT NOT NULL,

    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    CONSTRAINT fk_memory_comments_memory
        FOREIGN KEY (memory_id)
        REFERENCES memories(id)
        ON DELETE CASCADE,

    CONSTRAINT fk_memory_comments_user
        FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE CASCADE,

    CONSTRAINT fk_memory_comments_parent
        FOREIGN KEY (parent_id)
        REFERENCES memory_comments(id)
        ON DELETE CASCADE,

    CONSTRAINT fk_memory_comments_reply_to
        FOREIGN KEY (reply_to_id)
        REFERENCES memory_comments(id)
        ON DELETE SET NULL,

    INDEX idx_memory_comments_memory_id (memory_id),
    INDEX idx_memory_comments_parent_id (parent_id),
    INDEX idx_memory_comments_reply_to_id (reply_to_id),
    INDEX idx_memory_comments_user_id (user_id),
    INDEX idx_memory_comments_created_at (created_at)
);


-- ============================================
-- User's last streak cycle
-- ============================================

ALTER TABLE users
ADD CONSTRAINT fk_users_last_streak_cycle
    FOREIGN KEY (last_streak_cycle_id)
    REFERENCES echo_cycles(id)
    ON DELETE SET NULL;


-- ============================================
-- Notifications (issue #45)
-- ============================================

-- Written in the same transaction as the action that causes them; undoing
-- the action deletes the row. See migrations/007_notifications.sql.
CREATE TABLE notifications (
    id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,

    -- Who is told, and who did it.
    user_id BIGINT UNSIGNED NOT NULL,
    actor_id BIGINT UNSIGNED NOT NULL,

    type ENUM(
        'friend_request',
        'friend_accepted',
        'memory_like',
        'memory_comment',
        'friends_posted',
        'comment_reply',
        'comment_mention'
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


-- ============================================
-- Spotify user OAuth (pending PKCE state)
-- ============================================

CREATE TABLE user_spotify_oauth_states (
    user_id BIGINT UNSIGNED NOT NULL PRIMARY KEY,
    state VARCHAR(128) NOT NULL,
    code_verifier VARCHAR(256) NOT NULL,
    expires_at TIMESTAMP(3) NOT NULL,
    consumed_at TIMESTAMP(3) NULL,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE KEY uq_user_spotify_oauth_states_state (state),
    INDEX idx_user_spotify_oauth_states_expires_at (expires_at),

    CONSTRAINT fk_user_spotify_oauth_states_user
        FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE CASCADE
);


-- ============================================
-- Spotify user connections
-- ============================================

CREATE TABLE user_spotify_connections (
    user_id BIGINT UNSIGNED NOT NULL PRIMARY KEY,
    refresh_token_encrypted TEXT NOT NULL,
    spotify_user_id VARCHAR(128) NULL,
    scope VARCHAR(512) NULL,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
        ON UPDATE CURRENT_TIMESTAMP(3),

    CONSTRAINT fk_user_spotify_connections_user
        FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE CASCADE
);