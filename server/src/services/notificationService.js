// Reading notifications (issue #45): the signed-in user's list, unread
// count, and marking them as read. Notifications are created by the
// actions themselves; see notificationEvents.js.

import {
    NOTIFICATION_PAGE_SIZE,
    getRetentionCutoff,
    parseNotificationId,
    presentNotification
} from "./notificationRules.js";

export function createNotificationService({ repository, now = () => new Date() }) {
    if (!repository) {
        throw new Error("A notification repository is required.");
    }

    return {
        /**
         * The user's notifications, newest first, NOTIFICATION_PAGE_SIZE at
         * a time. `before` is the ID of the last one already shown;
         * `nextBefore` is null when there are no more.
         */
        async list(userId, beforeValue) {
            const before = parseNotificationId(beforeValue);

            // Old read notifications go when the list is read, so the table
            // only keeps what users can still reach.
            await repository.deleteReadBefore({ userId, cutoff: getRetentionCutoff(now()) });

            const rows = await repository.list({
                userId,
                before,
                limit: NOTIFICATION_PAGE_SIZE + 1
            });

            const page = rows.slice(0, NOTIFICATION_PAGE_SIZE).map(presentNotification);

            return {
                notifications: page,
                nextBefore: rows.length > NOTIFICATION_PAGE_SIZE ? page.at(-1).id : null
            };
        },

        async unreadCount(userId) {
            return { unreadCount: await repository.countUnread(userId) };
        },

        /**
         * Marks the user's notifications up to and including `upTo` as read,
         * or all of them without it, so notifications that arrive after the
         * list was opened stay unread.
         */
        async markRead(userId, upToValue) {
            const upTo = parseNotificationId(upToValue);

            await repository.markRead({ userId, upTo });

            return { unreadCount: await repository.countUnread(userId) };
        }
    };
}
