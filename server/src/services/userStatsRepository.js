// MySQL queries for a user's statistics.

export function createUserStatsRepository({ query }) {
    return {
        /**
         * The user's memories, oldest first, with their cycle and counts.
         * Used by both the statistics and the recap.
         */
        async findMemories(userId) {
            const [rows] = await query(
                `
                SELECT
                    m.id,
                    m.cycle_id,
                    m.created_at,
                    m.spotify_track_id,
                    m.song_title,
                    m.song_artist,
                    m.song_album_art_url,
                    m.mood,
                    m.image_url,
                    c.started_at AS cycle_started_at,
                    c.previous_cycle_id AS cycle_previous_cycle_id,
                    -- Vibes took the place of likes (issue #55).
                    (
                        SELECT COUNT(*)
                        FROM memory_vibes v
                        WHERE v.memory_id = m.id
                    ) AS like_count,
                    (
                        SELECT COUNT(*)
                        FROM memory_comments mc
                        WHERE mc.memory_id = m.id
                    ) AS comment_count
                FROM memories m
                LEFT JOIN echo_cycles c ON c.id = m.cycle_id
                WHERE m.user_id = ?
                ORDER BY m.created_at, m.id
                `,
                [userId]
            );

            return rows;
        },

        async findStreak(userId) {
            const [rows] = await query(
                `
                SELECT
                    streak,
                    last_streak_cycle_id
                FROM users
                WHERE id = ?
                `,
                [userId]
            );

            return rows[0] ?? null;
        }
    };
}
