// Who liked an Echo (issue #50): the likers list, newest first and paged,
// and the short preview of the newest few shown on every Echo.

export const LIKERS_PAGE_SIZE = 30;
export const LIKERS_PREVIEW_SIZE = 3;

function invalidCursorError() {
    const error = new Error("That page of likes isn't valid.");
    error.status = 400;
    error.code = "invalid_cursor";
    return error;
}

/**
 * The cursor for the page after a liker: when they liked it (epoch
 * milliseconds) and their ID, which breaks ties between likes made in the
 * same millisecond.
 */
export function encodeLikesCursor(row) {
    return `${Number(row.liked_at_ms)}_${row.user_id}`;
}

/** Reads `?before=`; null for the first page, a 400 when it isn't a cursor. */
export function parseLikesCursor(value) {
    if (value === undefined || value === null || value === "") {
        return null;
    }

    const match = /^(\d{1,15})_(\d{1,20})$/.exec(String(value));

    if (!match) {
        throw invalidCursorError();
    }

    return { likedAtMs: Number(match[1]), userId: match[2] };
}

/** A liker as the API returns them. */
export function presentLiker(row) {
    return {
        id: row.user_id,
        name: row.user_name,
        username: row.user_username,
        avatar_url: row.user_avatar_url ?? null,
        liked_at: row.liked_at ?? null
    };
}

/**
 * One page of likers from rows fetched newest first, one more than the
 * page holds: the extra row only says there is a next page.
 */
export function toLikersPage(rows, pageSize = LIKERS_PAGE_SIZE) {
    const page = rows.slice(0, pageSize);
    const hasMore = rows.length > pageSize;

    return {
        likers: page.map(presentLiker),
        next_cursor: hasMore && page.length > 0 ? encodeLikesCursor(page[page.length - 1]) : null
    };
}

/**
 * The preview likers per Echo, from rows of any order: each Echo's newest
 * few, newest first, keyed by the Echo's ID as a string.
 */
export function groupRecentLikers(rows, size = LIKERS_PREVIEW_SIZE) {
    const byMemory = new Map();
    const newestFirst = [...rows].sort((a, b) =>
        Number(b.liked_at_ms) - Number(a.liked_at_ms)
        || Number(b.user_id) - Number(a.user_id)
    );

    for (const row of newestFirst) {
        const key = String(row.memory_id);
        const likers = byMemory.get(key) ?? [];

        if (likers.length < size) {
            likers.push(presentLiker(row));
            byMemory.set(key, likers);
        }
    }

    return byMemory;
}

/**
 * Adds `recent_likers` to the Echoes the viewer can fully see. Locked
 * previews carry no counts, so they get no likers either.
 */
export function withRecentLikers(memories, recentLikers) {
    return memories.map((memory) => (memory.locked
        ? memory
        : { ...memory, recent_likers: recentLikers.get(String(memory.id)) ?? [] }));
}
