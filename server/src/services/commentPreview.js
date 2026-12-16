// The latest comment on each Echo, shown under it on the Feed (issue #55),
// in the same shape as GET /api/memories/:memoryId/comments returns.

/** A comment row, as the API returns it. */
export function presentComment(row) {
    return {
        id: row.id,
        memory_id: row.memory_id,
        user_id: row.user_id,
        content: row.content,
        created_at: row.created_at,
        user_name: row.user_name,
        user_username: row.user_username,
        user_avatar_url: row.user_avatar_url ?? null
    };
}

/**
 * Each Echo's newest comment from rows of any order (newest by time, then
 * by ID), keyed by the Echo's ID as a string.
 */
export function groupLatestComments(rows) {
    const byMemory = new Map();

    for (const row of rows) {
        const key = String(row.memory_id);
        const current = byMemory.get(key);
        const isNewer = !current
            || new Date(row.created_at) > new Date(current.created_at)
            || (new Date(row.created_at).getTime() === new Date(current.created_at).getTime()
                && Number(row.id) > Number(current.id));

        if (isNewer) {
            byMemory.set(key, row);
        }
    }

    return new Map([...byMemory].map(([key, row]) => [key, presentComment(row)]));
}

/**
 * Adds `latest_comment` (or null) to the Echoes the viewer can fully see.
 * Locked previews carry none.
 */
export function withLatestComments(memories, latest = new Map()) {
    return memories.map((memory) => (memory.locked
        ? memory
        : { ...memory, latest_comment: latest.get(String(memory.id)) ?? null }));
}
