// MySQL access for friendships. Only queries live here; the rules live in
// friendshipService.js. Every pair of users has at most one row, stored
// with user_low_id < user_high_id.

import { pickTopMood } from "./moodRules.js";

const USER_FIELDS = `
    u.id,
    u.name,
    u.username,
    u.avatar_url
`;

export function createFriendshipRepository({ query }) {
    if (typeof query !== "function") {
        throw new Error("A database query function is required.");
    }

    return {
        async userExists(userId) {
            const [rows] = await query(
                "SELECT 1 FROM users WHERE id = ? LIMIT 1",
                [userId]
            );

            return rows.length > 0;
        },

        async findUserByUsername(username) {
            const [rows] = await query(
                `
                SELECT
                    ${USER_FIELDS},
                    u.bio,
                    u.profile_song_spotify_track_id,
                    u.profile_song_title,
                    u.profile_song_artist,
                    u.profile_song_album_art_url,
                    u.favorite_genres,
                    u.created_at,
                    u.streak,
                    u.last_streak_cycle_id
                FROM users u
                WHERE u.username = ?
                LIMIT 1
                `,
                [username]
            );

            return rows[0] ?? null;
        },

        async findPair(lowId, highId) {
            const [rows] = await query(
                `
                SELECT
                    user_low_id,
                    user_high_id,
                    requester_id,
                    status,
                    created_at,
                    accepted_at
                FROM friendships
                WHERE user_low_id = ?
                  AND user_high_id = ?
                `,
                [lowId, highId]
            );

            return rows[0] ?? null;
        },

        async insertPendingRequest({ lowId, highId, requesterId }) {
            await query(
                `
                INSERT INTO friendships (
                    user_low_id,
                    user_high_id,
                    requester_id,
                    status
                )
                VALUES (?, ?, ?, 'pending')
                `,
                [lowId, highId, requesterId]
            );
        },

        // Accepts only a request that is still pending and was sent by
        // requesterId, so a request cancelled meanwhile is not accepted.
        async acceptPendingRequest({ lowId, highId, requesterId }) {
            const [result] = await query(
                `
                UPDATE friendships
                SET
                    status = 'accepted',
                    accepted_at = CURRENT_TIMESTAMP(3)
                WHERE user_low_id = ?
                  AND user_high_id = ?
                  AND requester_id = ?
                  AND status = 'pending'
                `,
                [lowId, highId, requesterId]
            );

            return result.affectedRows;
        },

        async deletePair({ lowId, highId, status }) {
            const [result] = await query(
                `
                DELETE FROM friendships
                WHERE user_low_id = ?
                  AND user_high_id = ?
                  AND status = ?
                `,
                [lowId, highId, status]
            );

            return result.affectedRows;
        },

        async getFriendIds(userId) {
            const [rows] = await query(
                `
                SELECT
                    IF(user_low_id = ?, user_high_id, user_low_id) AS friend_id
                FROM friendships
                WHERE (user_low_id = ? OR user_high_id = ?)
                  AND status = 'accepted'
                `,
                [userId, userId, userId]
            );

            return rows.map((row) => row.friend_id);
        },

        // The mood ID a user has posted most, the most recent winning a
        // tie, or null. Old saved moods count as their IDs.
        async findTopMood(userId) {
            const [rows] = await query(
                `
                SELECT mood, COUNT(*) AS count, MAX(created_at) AS last_used_at
                FROM memories
                WHERE user_id = ?
                  AND mood IS NOT NULL
                  AND TRIM(mood) <> ''
                GROUP BY mood
                `,
                [userId]
            );

            return pickTopMood(rows);
        },

        async countEchoes(userId) {
            const [rows] = await query(
                "SELECT COUNT(*) AS echo_count FROM memories WHERE user_id = ?",
                [userId]
            );

            return Number(rows[0]?.echo_count ?? 0);
        },

        async countFriends(userId) {
            const [rows] = await query(
                `
                SELECT COUNT(*) AS friend_count
                FROM friendships
                WHERE (user_low_id = ? OR user_high_id = ?)
                  AND status = 'accepted'
                `,
                [userId, userId]
            );

            return Number(rows[0]?.friend_count ?? 0);
        },

        async listFriends(userId) {
            const [rows] = await query(
                `
                SELECT
                    ${USER_FIELDS},
                    f.accepted_at
                FROM friendships f
                INNER JOIN users u
                    ON u.id = IF(f.user_low_id = ?, f.user_high_id, f.user_low_id)
                WHERE (f.user_low_id = ? OR f.user_high_id = ?)
                  AND f.status = 'accepted'
                ORDER BY u.name ASC, u.id ASC
                `,
                [userId, userId, userId]
            );

            return rows;
        },

        async listPendingRequests(userId) {
            const [rows] = await query(
                `
                SELECT
                    ${USER_FIELDS},
                    f.requester_id,
                    f.created_at
                FROM friendships f
                INNER JOIN users u
                    ON u.id = IF(f.user_low_id = ?, f.user_high_id, f.user_low_id)
                WHERE (f.user_low_id = ? OR f.user_high_id = ?)
                  AND f.status = 'pending'
                ORDER BY f.created_at DESC
                `,
                [userId, userId, userId]
            );

            return rows;
        },

        // People the viewer has no friendship row with (no request either
        // way), most mutual friends first, then whoever posted an Echo
        // most recently, then the newest users.
        async listSuggestions({ viewerId, limit }) {
            const [rows] = await query(
                `
                SELECT
                    ${USER_FIELDS},
                    COUNT(vf.friend_id) AS mutual_count,
                    (SELECT MAX(m.created_at) FROM memories m WHERE m.user_id = u.id) AS last_echo_at
                FROM users u
                LEFT JOIN friendships uf
                    ON (uf.user_low_id = u.id OR uf.user_high_id = u.id)
                   AND uf.status = 'accepted'
                LEFT JOIN (
                    SELECT IF(user_low_id = ?, user_high_id, user_low_id) AS friend_id
                    FROM friendships
                    WHERE (user_low_id = ? OR user_high_id = ?)
                      AND status = 'accepted'
                ) vf
                    ON vf.friend_id = IF(uf.user_low_id = u.id, uf.user_high_id, uf.user_low_id)
                WHERE u.id <> ?
                  AND NOT EXISTS (
                      SELECT 1
                      FROM friendships f
                      WHERE f.user_low_id = LEAST(u.id, ?)
                        AND f.user_high_id = GREATEST(u.id, ?)
                  )
                GROUP BY u.id, u.name, u.username, u.avatar_url
                ORDER BY
                    mutual_count DESC,
                    last_echo_at IS NULL,
                    last_echo_at DESC,
                    u.id DESC
                LIMIT ?
                `,
                [viewerId, viewerId, viewerId, viewerId, viewerId, viewerId, limit]
            );

            return rows;
        },

        // pattern is a LIKE pattern that escapes with "!".
        async searchUsers({ viewerId, pattern, exact, limit }) {
            const [rows] = await query(
                `
                SELECT
                    ${USER_FIELDS},
                    f.requester_id,
                    f.status
                FROM users u
                LEFT JOIN friendships f
                    ON f.user_low_id = LEAST(u.id, ?)
                   AND f.user_high_id = GREATEST(u.id, ?)
                WHERE u.id <> ?
                  AND (
                      u.username LIKE ? ESCAPE '!'
                      OR u.name LIKE ? ESCAPE '!'
                  )
                ORDER BY
                    (u.username = ?) DESC,
                    u.username ASC
                LIMIT ?
                `,
                [viewerId, viewerId, viewerId, pattern, pattern, exact, limit]
            );

            return rows;
        }
    };
}
