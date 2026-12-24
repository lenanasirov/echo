// Notification rules (issue #45): the types, paging and retention, and how
// a stored row is presented to its recipient. No database access here.

export const NOTIFICATION_TYPE = Object.freeze({
    FRIEND_REQUEST: "friend_request",
    FRIEND_ACCEPTED: "friend_accepted",
    MEMORY_LIKE: "memory_like",
    MEMORY_COMMENT: "memory_comment",
    FRIENDS_POSTED: "friends_posted",
    COMMENT_REPLY: "comment_reply",
    COMMENT_MENTION: "comment_mention"
});

// Notifications about one comment, removed with it.
export const COMMENT_NOTIFICATION_TYPES = Object.freeze([
    NOTIFICATION_TYPE.MEMORY_COMMENT,
    NOTIFICATION_TYPE.COMMENT_REPLY,
    NOTIFICATION_TYPE.COMMENT_MENTION
]);

// The list returns this many notifications per page.
export const NOTIFICATION_PAGE_SIZE = 30;

// Read notifications older than this are deleted. Unread ones are kept.
export const NOTIFICATION_RETENTION_DAYS = 90;

// Comments are shown as an excerpt of at most this many characters.
export const COMMENT_EXCERPT_LENGTH = 120;

export function createStatusError(message, status, code) {
    const error = new Error(message);
    error.status = status;
    error.code = code;
    return error;
}

export function sameId(a, b) {
    return String(a) === String(b);
}

/** Users are never told about their own actions. */
export function shouldNotify(recipientId, actorId) {
    return recipientId != null && actorId != null && !sameId(recipientId, actorId);
}

/**
 * Parse a notification ID from the query string or request body. Returns
 * null when it is missing, and throws 400 unless it is a positive whole
 * number.
 */
export function parseNotificationId(value) {
    if (value === undefined || value === null || value === "") {
        return null;
    }

    const text = typeof value === "number" ? String(value) : value;

    if (typeof text !== "string" || !/^[1-9][0-9]{0,15}$/.test(text)) {
        throw createStatusError("Invalid notification ID.", 400, "invalid_notification_id");
    }

    const id = Number(text);

    if (!Number.isSafeInteger(id)) {
        throw createStatusError("Invalid notification ID.", 400, "invalid_notification_id");
    }

    return id;
}

/** Read notifications created before this moment are deleted. */
export function getRetentionCutoff(now) {
    return new Date(now.getTime() - NOTIFICATION_RETENTION_DAYS * 24 * 60 * 60 * 1000);
}

/** The comment's text, shortened to COMMENT_EXCERPT_LENGTH characters. */
export function toExcerpt(content) {
    const text = String(content ?? "").replace(/\s+/g, " ").trim();
    const characters = [...text];

    if (characters.length <= COMMENT_EXCERPT_LENGTH) {
        return text;
    }

    return `${characters.slice(0, COMMENT_EXCERPT_LENGTH - 1).join("").trimEnd()}…`;
}

/**
 * A reply or mention starts with "@you " (Reply puts it there), which the
 * notification already says. Drops it from the start of the text; your name
 * later in the text, and other people's, stay. Text that is only "@you" is
 * kept as it is.
 */
export function withoutLeadingMention(content, username) {
    const text = String(content ?? "");

    if (!username) {
        return text;
    }

    const name = String(username).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const rest = text.replace(new RegExp(`^\\s*@${name}(?![A-Za-z0-9_]|\\.[A-Za-z0-9_])[\\s,:;.!-]*`, "i"), "");

    return rest.trim() ? rest : text;
}

const isAboutOthersEcho = (type) =>
    type === NOTIFICATION_TYPE.COMMENT_REPLY || type === NOTIFICATION_TYPE.COMMENT_MENTION;

/**
 * A stored notification as its recipient sees it: who did what, and the
 * memory or comment it is about. Never includes email addresses. Only the
 * recipient's own Echo is shown (photo, song); for a reply or mention on
 * someone else's, just its ID, so nothing locked is revealed.
 */
export function presentNotification(row) {
    return {
        id: Number(row.id),
        type: row.type,
        createdAt: row.created_at,
        read: row.read_at != null,
        actor: {
            id: Number(row.actor_id),
            name: row.actor_name,
            username: row.actor_username,
            avatarUrl: row.actor_avatar_url ?? null
        },
        memory: row.memory_id == null
            ? null
            // A reply or mention can be on someone else's Echo, which the
            // recipient may no longer be able to see: only its ID, to open it.
            : isAboutOthersEcho(row.type)
                ? { id: Number(row.memory_id), songTitle: null, songArtist: null, albumArtUrl: null, imageUrl: null }
                : {
                    id: Number(row.memory_id),
                    songTitle: row.memory_song_title ?? null,
                    songArtist: row.memory_song_artist ?? null,
                    albumArtUrl: row.memory_album_art_url ?? null,
                    // The recipient's own photo, to show the Echo at a glance
                    imageUrl: row.memory_image_url ?? null
                },
        comment: row.comment_id == null
            ? null
            : {
                id: Number(row.comment_id),
                excerpt: toExcerpt(isAboutOthersEcho(row.type)
                    ? withoutLeadingMention(row.comment_content, row.recipient_username)
                    : row.comment_content)
            },
        cycleId: row.cycle_id ?? null,
        // On a vibe notification, the vibe the newest person gave.
        vibe: row.actor_vibe ?? null,
        // Others in a like group, or other friends who posted in the cycle,
        // and the most recent of them.
        othersCount: Number(row.others_count ?? 0),
        secondActor: row.second_actor_id == null
            ? null
            : {
                id: Number(row.second_actor_id),
                name: row.second_actor_name,
                username: row.second_actor_username,
                avatarUrl: row.second_actor_avatar_url ?? null
            }
    };
}
