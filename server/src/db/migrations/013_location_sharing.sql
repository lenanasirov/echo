USE echo;

-- Location sharing. Run once, after 012.
--
-- share_location is the user's setting for adding where they are to the
-- Echoes they post, from their phone's location. Off until they turn it
-- on. Only the place's name is saved with an Echo (memories.location),
-- never the coordinates.
ALTER TABLE users
    ADD COLUMN share_location BOOLEAN NOT NULL DEFAULT FALSE AFTER favorite_genres;
