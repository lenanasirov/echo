USE echo;

-- User IDs are assigned by the database instead of Date.now() (issue #32),
-- so two registrations in the same millisecond can no longer collide.
-- Existing IDs are kept; new IDs continue after the largest existing one.
--
-- friendships, memories, memory_likes, memory_comments and the Spotify
-- tables reference users.id, and MySQL refuses to change a referenced
-- column while foreign key checks are on. The column type stays
-- BIGINT UNSIGNED, so the references remain valid.
SET FOREIGN_KEY_CHECKS = 0;

ALTER TABLE users
    MODIFY id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT;

SET FOREIGN_KEY_CHECKS = 1;
