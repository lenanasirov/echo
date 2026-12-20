// Pure memory visibility rules. The backend is the security boundary:
// every memory read and interaction goes through these rules, and the
// frontend only renders what the API returns.

export const MEMORY_ACCESS = Object.freeze({
    FULL: "full",
    LOCKED: "locked",
    HIDDEN: "hidden"
});

function sameId(a, b) {
    return a !== null
        && a !== undefined
        && b !== null
        && b !== undefined
        && String(a) === String(b);
}

function isFriend(userId, friendIds) {
    if (!friendIds) {
        return false;
    }

    for (const friendId of friendIds) {
        if (sameId(friendId, userId)) {
            return true;
        }
    }

    return false;
}

/**
 * Decide what a viewer may see of one memory.
 *
 * - The viewer's own memories are always fully visible.
 * - Memories of users who are not accepted friends are hidden.
 * - Friends' memories from past cycles are hidden.
 * - Friends' current-cycle memories are locked until the viewer has
 *   posted in the current cycle.
 */
export function getMemoryAccess(memory, {
    viewerId,
    friendIds,
    currentCycleId,
    viewerHasPosted
}) {
    if (!memory || viewerId === null || viewerId === undefined) {
        return MEMORY_ACCESS.HIDDEN;
    }

    if (sameId(memory.user_id, viewerId)) {
        return MEMORY_ACCESS.FULL;
    }

    if (!isFriend(memory.user_id, friendIds)) {
        return MEMORY_ACCESS.HIDDEN;
    }

    if (!sameId(memory.cycle_id, currentCycleId)) {
        return MEMORY_ACCESS.HIDDEN;
    }

    return viewerHasPosted
        ? MEMORY_ACCESS.FULL
        : MEMORY_ACCESS.LOCKED;
}

/**
 * The minimal preview of a locked memory: author, mood and time only.
 * No image, selfie, caption, song, location, or counts.
 */
export function toLockedPreview(memory) {
    return {
        id: memory.id,
        user_id: memory.user_id,
        cycle_id: memory.cycle_id,
        mood: memory.mood ?? null,
        created_at: memory.created_at,
        user_name: memory.user_name,
        user_username: memory.user_username,
        user_avatar_url: memory.user_avatar_url ?? null,
        locked: true
    };
}

function toFullMemory(memory) {
    // The photos' public IDs are storage details the client never needs.
    // eslint-disable-next-line no-unused-vars
    const { image_public_id, selfie_public_id, ...rest } = memory;

    return {
        ...rest,
        locked: false
    };
}

/**
 * Apply the access rules to one memory row.
 * Returns null when the memory is hidden from the viewer.
 */
export function presentMemory(memory, context) {
    const access = getMemoryAccess(memory, context);

    if (access === MEMORY_ACCESS.HIDDEN) {
        return null;
    }

    return access === MEMORY_ACCESS.LOCKED
        ? toLockedPreview(memory)
        : toFullMemory(memory);
}

/**
 * Apply the access rules to a list of memory rows, dropping hidden ones.
 */
export function presentMemories(memories, context) {
    return memories
        .map((memory) => presentMemory(memory, context))
        .filter(Boolean);
}

function createStatusError(message, status, code) {
    const error = new Error(message);
    error.status = status;

    if (code) {
        error.code = code;
    }

    return error;
}

export function memoryNotFoundError() {
    return createStatusError("Echo not found.", 404, "memory_not_found");
}

export function memoryLockedError() {
    return createStatusError(
        "Share your own Echo today to react or comment on this one.",
        403,
        "memory_locked"
    );
}

/**
 * Throw unless the viewer may react to or comment on the memory.
 * Hidden memories return 404 so their existence is not revealed.
 */
export function assertCanInteract(memory, context) {
    const access = getMemoryAccess(memory, context);

    if (access === MEMORY_ACCESS.HIDDEN) {
        throw memoryNotFoundError();
    }

    if (access === MEMORY_ACCESS.LOCKED) {
        throw memoryLockedError();
    }
}

/**
 * Throw unless the memory belongs to the current cycle. Memories from
 * past cycles are kept as they were posted.
 */
export function assertEditableCycle(memory, currentCycleId) {
    if (!memory || !sameId(memory.cycle_id, currentCycleId)) {
        throw createStatusError(
            "Echoes from earlier days can't be edited.",
            403,
            "memory_cycle_closed"
        );
    }
}

const CLIENT_REQUEST_ID_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;

/**
 * Validate the idempotency key the client sends with a new memory.
 * Returns null when absent, and throws 400 when malformed.
 */
export function normalizeClientRequestId(value) {
    if (value === undefined || value === null || value === "") {
        return null;
    }

    if (
        typeof value !== "string" ||
        !CLIENT_REQUEST_ID_PATTERN.test(value)
    ) {
        throw createStatusError(
            "Invalid client request ID.",
            400,
            "invalid_client_request_id"
        );
    }

    return value;
}
