USE echo;

-- Profile photos and details (issue #50). Run once.
--
-- avatar_url and avatar_public_id hold the profile photo stored in
-- Cloudinary; the emoji in `avatar` stays as the fallback without one.
-- The profile song is a song chosen with the song search, saved like a
-- memory's song. favorite_genres holds up to 3 genre IDs from the fixed
-- list in profileRules.js, separated by commas, or NULL.
ALTER TABLE users
    ADD COLUMN avatar_url VARCHAR(500) NULL AFTER avatar,
    ADD COLUMN avatar_public_id VARCHAR(255) NULL AFTER avatar_url,
    ADD COLUMN profile_song_spotify_track_id VARCHAR(64) NULL AFTER bio,
    ADD COLUMN profile_song_title VARCHAR(255) NULL AFTER profile_song_spotify_track_id,
    ADD COLUMN profile_song_artist VARCHAR(255) NULL AFTER profile_song_title,
    ADD COLUMN profile_song_album_art_url VARCHAR(500) NULL AFTER profile_song_artist,
    ADD COLUMN favorite_genres VARCHAR(255) NULL AFTER profile_song_album_art_url;
