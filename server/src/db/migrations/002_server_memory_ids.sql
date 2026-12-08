USE echo;

-- Memory IDs are assigned by the database instead of the browser.
-- Existing IDs are kept; new IDs continue after the largest existing one.
--
-- memory_likes and memory_comments reference memories.id, and MySQL refuses
-- to change a referenced column while foreign key checks are on. The column
-- type stays BIGINT UNSIGNED, so the references remain valid.
SET FOREIGN_KEY_CHECKS = 0;

ALTER TABLE memories
    MODIFY id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT;

SET FOREIGN_KEY_CHECKS = 1;

-- One ID per Create Memory visit, sent by the client so the server can
-- reject a repeated save of the same form. NULL for older memories.
ALTER TABLE memories
    ADD COLUMN client_request_id VARCHAR(64) NULL AFTER user_id,
    ADD UNIQUE KEY uq_memories_user_client_request (user_id, client_request_id);
