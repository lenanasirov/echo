// UI helpers for friendships. The backend decides every friendship;
// these only choose what to show for a status it returned.

export const FRIENDSHIP_STATUS = Object.freeze({
    NONE: "none",
    PENDING_OUTGOING: "pending_outgoing",
    PENDING_INCOMING: "pending_incoming",
    FRIENDS: "friends",
    SELF: "self"
});

export const SEARCH_MIN_LENGTH = 2;

/**
 * The actions offered for a friendship status, in display order.
 * Each action names the thunk the UI dispatches for it.
 */
export function getFriendActions(status) {
    switch (status) {
        case FRIENDSHIP_STATUS.NONE:
            return [{ type: "send", label: "Add friend", primary: true }];
        case FRIENDSHIP_STATUS.PENDING_OUTGOING:
            return [{ type: "cancel", label: "Cancel request" }];
        case FRIENDSHIP_STATUS.PENDING_INCOMING:
            return [
                { type: "accept", label: "Accept", primary: true },
                { type: "decline", label: "Decline" }
            ];
        case FRIENDSHIP_STATUS.FRIENDS:
            return [{ type: "remove", label: "Remove friend", confirm: true }];
        default:
            return [];
    }
}

/**
 * The status after an action that failed because the friendship changed
 * elsewhere, judged from the error code. null means "unknown: reload".
 */
export function getStatusAfterConflict(code) {
    switch (code) {
        case "already_friends":
            return FRIENDSHIP_STATUS.FRIENDS;
        case "request_already_sent":
            return FRIENDSHIP_STATUS.PENDING_OUTGOING;
        case "friendship_not_found":
        case "request_not_found":
        default:
            return null;
    }
}

/** Trimmed search text, or "" when it is too short to search. */
export function normalizeSearchQuery(text) {
    const query = typeof text === "string" ? text.trim() : "";
    return query.length >= SEARCH_MIN_LENGTH ? query : "";
}

/**
 * Tracks the latest of several overlapping requests, so a slow response
 * to an older search can't replace the results of a newer one.
 */
export function createLatestRequestTracker() {
    let latest = 0;

    return {
        start() {
            latest += 1;
            return latest;
        },
        isLatest(id) {
            return id === latest;
        },
        invalidate() {
            latest += 1;
        }
    };
}
