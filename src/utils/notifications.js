// Pure helpers for the notification bell and list (issue #45).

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

        case "memory_like":
            return {
                action: "liked your memory",
                detail: songLine(memory),
                href: memoryHref(memory)
            };

        case "memory_comment":
            return {
                action: "commented on your memory",
                detail: notification.comment?.excerpt
                    ? `“${notification.comment.excerpt}”`
                    : songLine(memory),
                href: memory?.id && notification.comment?.id
                    ? `${memoryHref(memory)}#${getCommentAnchor(notification.comment.id)}`
                    : memoryHref(memory)
            };

        case "friends_posted":
            return {
                action: "shared a memory this Echo",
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
 * { name, action, text, detail, href, profileHref }. `text` is the whole
 * sentence; `detail` is a second line or null; `profileHref` opens the
 * actor's profile, or is null without a username.
 */
export function describeNotification(notification) {
    const name = actorName(notification?.actor);
    const { action, detail, href } = describeAction(notification);

    return {
        name,
        action,
        text: `${name} ${action}`,
        detail,
        href,
        profileHref: profileHref(notification?.actor)
    };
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
