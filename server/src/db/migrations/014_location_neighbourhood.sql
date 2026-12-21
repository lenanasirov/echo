USE echo;

-- Showing the neighbourhood. Run once, after 013.
--
-- share_neighbourhood is the user's choice to name the neighbourhood in
-- the place added to their new Echoes ("Rova Gimel, Ashdod" instead of
-- "Ashdod, Israel"). Only used while share_location is on. Off until they
-- turn it on.
ALTER TABLE users
    ADD COLUMN share_neighbourhood BOOLEAN NOT NULL DEFAULT FALSE AFTER share_location;
