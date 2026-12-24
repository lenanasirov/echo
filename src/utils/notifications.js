// Pure helpers for the notification bell and list (issue #45).

import { getVibe } from "./vibes.js";

export const NOTIFICATION_POLL_MS = 60_000;

// Focus and visibilitychange often fire together; refresh once.
export const NOTIFICATION_REFRESH_GAP_MS = 2_000;

function actorName(actor) {
    return actor?.name?.trim() || actor?.username || "Someone";
}

function songLine(memory) {
    if (!memory?.songTitle) {
        return null;
    }

    return memory.songArtist
        ? `${memory.songTitle} · ${memory.songArtist}`
        : memory.songTitle;
}

function memoryHref(memory) {
    return memory?.id ? `/memory/${memory.id}` : "/feed";
}

function profileHref(actor) {
    return actor?.username ? `/u/${encodeURIComponent(actor.username)}` : null;
}

// The anchor of a comment on the memory page.
export function getCommentAnchor(commentId) {
    return `comment-${commentId}`;
}

// The comment ID in a "#comment-12" hash, or null.
export function parseCommentHash(hash) {
    const match = /^#comment-([1-9][0-9]*)$/.exec(hash ?? "");
    return match ? Number(match[1]) : null;
}

function countOthers(count) {
    return `${count} ${count === 1 ? "other" : "others"}`;
}

function person(actor) {
    return { type: "person", name: actorName(actor), href: profileHref(actor) };
}

function words(text) {
    return { type: "text", text };
}

/**
 * Who did it, as parts to show in order: people (bold, linking to their
 * profiles) and plain words. One person: "Dana". Two: "Dana and Eli".
 * More: "Dana, Eli and 2 others".
 */
export function describePeople(notification) {
    const first = person(notification?.actor);
    const othersCount = Number.isFinite(notification?.othersCount) ? notification.othersCount : 0;
    const second = notification?.secondActor ? person(notification.secondActor) : null;

    if (othersCount <= 0) {
        return [first];
    }

    if (!second) {
        return [first, words(` and ${countOthers(othersCount)}`)];
    }

    if (othersCount === 1) {
        return [first, words(" and "), second];
    }

    return [first, words(", "), second, words(` and ${countOthers(othersCount - 1)}`)];
}

function describeAction(notification) {
    const memory = notification?.memory ?? null;

    switch (notification?.type) {
        case "friend_request":
            return {
                action: "sent you a friend request",
                detail: null,
                href: "/friends?tab=requests"
            };

        case "friend_accepted":
            return {
                action: "accepted your friend request",
                detail: null,
                href: profileHref(notification.actor) ?? "/friends"
            };

        // Vibes took the place of likes (issue #55), under the same type.
        case "memory_like": {
            const vibe = getVibe(notification.vibe);

            return {
                // One word for vibes, the same for one person or several
                action: notification.othersCount > 0 || !vibe
                    ? "vibed on your Echo"
                    : `vibed ${vibe.emoji} on your Echo`,
                detail: songLine(memory),
                href: memoryHref(memory)
            };
        }

        // With text, the words follow the action ("Dana commented: so
        // good"), which says the rest; without, the full wording.
        case "memory_comment":
            return {
                action: notification.comment?.excerpt ? "commented" : "commented on your Echo",
                quote: notification.comment?.excerpt || null,
                detail: notification.comment?.excerpt ? null : songLine(memory),
                href: memory?.id && notification.comment?.id
                    ? `${memoryHref(memory)}#${getCommentAnchor(notification.comment.id)}`
                    : memoryHref(memory)
            };

        // On someone else's Echo, so only the comment is shown, never
        // the Echo itself (the server sends just its ID).
        case "comment_reply":
        case "comment_mention":
            return {
                action: notification.type === "comment_reply"
                    ? notification.comment?.excerpt ? "replied" : "replied to your comment"
                    : notification.comment?.excerpt ? "mentioned you" : "mentioned you in a comment",
                quote: notification.comment?.excerpt || null,
                detail: null,
                href: memory?.id && notification.comment?.id
                    ? `${memoryHref(memory)}#${getCommentAnchor(notification.comment.id)}`
                    : memoryHref(memory)
            };

        case "friends_posted":
            return {
                action: notification.othersCount > 0 ? "posted Echoes" : "posted an Echo",
                detail: null,
                href: "/feed"
            };

        default:
            return {
                action: "sent you a notification",
                detail: null,
                href: "/feed"
            };
    }
}

/**
 * What a notification says and where it leads:
 * { people, action, text, quote, detail, href, profileHref }. `people` is
 * who did it (see describePeople); `text` is the sentence up to the action;
 * `quote` is a comment's words, shown after it ("Dana replied: same!"), or
 * null; `detail` is a second line or null; `profileHref` opens the newest actor's profile, or
 * is null without a username.
 */
export function describeNotification(notification) {
    const people = describePeople(notification);
    const { action, quote = null, detail, href } = describeAction(notification);
    const lead = people.map((part) => (part.type === "person" ? part.name : part.text)).join("");

    return {
        people,
        action,
        text: `${lead} ${action}`,
        quote,
        detail,
        href,
        profileHref: profileHref(notification?.actor)
    };
}

/**
 * The song a notification's second line names, as { title, artist }, or
 * null when that line is something else (a comment) or there is none.
 * The list marks it with a note so it reads as a song.
 */
export function getSongDetail(notification) {
    const memory = notification?.memory;
    const isSongLine = notification?.type === "memory_like"
        || (notification?.type === "memory_comment" && !notification.comment?.excerpt);

    return isSongLine && memory?.songTitle
        ? { title: memory.songTitle, artist: memory.songArtist ?? null }
        : null;
}

// The small mark on the avatar's corner, saying at a glance what
// happened: the vibe given (the newest person's), or one per kind.
const BADGES = {
    friend_request: "👋",
    friend_accepted: "🤝",
    memory_comment: "💬",
    comment_reply: "↩️",
    comment_mention: "@",
    friends_posted: "📷"
};

export function getNotificationBadge(notification) {
    if (notification?.type === "memory_like") {
        return getVibe(notification.vibe)?.emoji ?? "💜";
    }

    return BADGES[notification?.type] ?? null;
}

function dayStart(date) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/**
 * The list in sections by when each came, newest first: Today,
 * Yesterday and Earlier, in the user's own time zone. Empty sections are
 * left out. Each is { key, label, notifications }.
 */
export function groupByDay(notifications, now = new Date()) {
    const today = dayStart(now);
    const yesterday = dayStart(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
    const sections = [
        { key: "today", label: "Today", notifications: [] },
        { key: "yesterday", label: "Yesterday", notifications: [] },
        { key: "earlier", label: "Earlier", notifications: [] }
    ];

    notifications.forEach((notification) => {
        const time = new Date(notification.createdAt).getTime();
        const index = Number.isNaN(time) || time < yesterday ? 2 : time < today ? 1 : 0;
        sections[index].notifications.push(notification);
    });

    return sections.filter((section) => section.notifications.length > 0);
}

/**
 * What accepting a friend request from a notification ended in, given the
 * thunk's rejection (or null when it succeeded): "friends", "gone" when
 * the request no longer exists, or "error" to offer another try.
 */
export function getAcceptOutcome(rejection) {
    if (!rejection) {
        return "friends";
    }

    if (rejection.code === "already_friends") {
        return "friends";
    }

    if (rejection.status === 404) {
        return "gone";
    }

    return "error";
}

// The badge shows at most "9+"; nothing when there are none.
export function formatBadgeCount(count) {
    if (!Number.isFinite(count) || count <= 0) {
        return "";
    }

    return count > 9 ? "9+" : String(Math.floor(count));
}

// The bell's accessible name, so screen readers hear the count.
export function describeUnreadCount(count) {
    if (!Number.isFinite(count) || count <= 0) {
        return "Notifications";
    }

    return `Notifications, ${count} unread`;
}

export function getNewestId(notifications) {
    return notifications.reduce(
        (newest, notification) =>
            newest === null || notification.id > newest ? notification.id : newest,
        null
    );
}

export function countUnread(notifications) {
    return notifications.filter((notification) => !notification.read).length;
}

// Adds an older page, skipping any notification already shown.
export function appendPage(shown, page) {
    const seen = new Set(shown.map((notification) => notification.id));
    return [...shown, ...page.filter((notification) => !seen.has(notification.id))];
}

/**
 * Whether a row stays highlighted while the list is open. Marking read
 * covers every notification up to the newest one, and unread ones are
 * always the newest, so the first `unreadAtOpen` rows were unread when
 * the list opened, even when an older page loads after marking.
 */
export function isHighlighted(notification, index, unreadAtOpen) {
    return !notification.read || index < unreadAtOpen;
}

// Whether a refresh should run now, given when the last one ran.
export function shouldRefresh(lastRefreshAt, now, gap = NOTIFICATION_REFRESH_GAP_MS) {
    return lastRefreshAt === null || now - lastRefreshAt >= gap;
}
