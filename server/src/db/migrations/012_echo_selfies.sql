USE echo;

-- Echo selfies. Run once, after 011.
--
-- An Echo is now two photos taken together: the back camera's photo
-- (image_url, as before) and a selfie from the front camera (selfie_url).
-- Echoes posted before this, or from a device with one camera, have no
-- selfie.
ALTER TABLE memories
    ADD COLUMN selfie_url VARCHAR(500) NULL AFTER image_public_id,
    ADD COLUMN selfie_public_id VARCHAR(500) NULL AFTER selfie_url;
