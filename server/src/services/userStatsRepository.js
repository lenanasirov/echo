// MySQL queries for a user's statistics.

/**
 * Each memory row with `vibe_counts` ({ vibeId: count }) from rows of
 * { memory_id, vibe, count }. A memory without vibes gets {}.
 */
export function attachVibeCounts(memories, vibeRows) {
    const byMemory = new Map();

    vibeRows.forEach((row) => {
        const key = String(row.memory_id);
        const counts = byMemory.get(key) ?? {};

        counts[row.vibe] = Number(row.count) || 0;
        byMemory.set(key, counts);
    });

    return memories.map((memory) => ({ ...memory, vibe_counts: byMemory.get(String(memory.id)) ?? {} }));
}

export function createUserStatsRepository({ query }) {
    return {
        /**
         * The user's memories, oldest first, with their cycle, counts, and
         * `vibe_counts`: how many of each vibe the memory got, by vibe ID.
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
                    m.caption,
                    m.image_url,
                    m.selfie_url,
                    c.started_at AS cycle_started_at,
                    c.previous_cycle_id AS cycle_previous_cycle_id,
                    (
                        SELECT COUNT(*)
                        FROM memory_vibes v
                        WHERE v.memory_id = m.id
                    ) AS vibe_count,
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

            const [vibeRows] = await query(
                `
                SELECT
                    v.memory_id,
                    v.vibe,
                    COUNT(*) AS count
                FROM memory_vibes v
                JOIN memories m ON m.id = v.memory_id
                WHERE m.user_id = ?
                GROUP BY v.memory_id, v.vibe
                `,
                [userId]
            );

            return attachVibeCounts(rows, vibeRows);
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
