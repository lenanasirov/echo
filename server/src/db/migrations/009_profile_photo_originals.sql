USE echo;

-- Profile photo originals (issue #50). Run once, after 008.
--
-- The profile photo in avatar_url is the 512 x 512 crop. The photo it was
-- cropped from is kept too (avatar_original_url, at most 2048 px), so the
-- photo can be reframed later, zooming out as well as in. avatar_crop is
-- the last framing as JSON: {"x", "y", "size"}, where x and y are the
-- crop's top-left corner as fractions of the original's width and height,
-- and size is the crop's side as a fraction of the original's shorter side.
ALTER TABLE users
    ADD COLUMN avatar_original_url VARCHAR(500) NULL AFTER avatar_public_id,
    ADD COLUMN avatar_original_public_id VARCHAR(255) NULL AFTER avatar_original_url,
    ADD COLUMN avatar_crop VARCHAR(255) NULL AFTER avatar_original_public_id;
