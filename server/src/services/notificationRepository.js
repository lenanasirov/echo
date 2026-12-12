// MySQL access for notifications (issue #45). Only queries live here; the
// rules live in notificationRules.js, notificationEvents.js and
// notificationService.js.
//
// Pass a transaction's query function to write notifications in the same
// transaction as the action that causes them.

import { NOTIFICATION_TYPE } from "./notificationRules.js";

export function createNotificationRepository({ query }) {
    if (typeof query !== "function") {
        throw new Error("A database query function is required.");
    }

    return {
        async add({ userId, actorId, type, memoryId = null, commentId = null, cycleId = null }) {
            await query(
                `
                INSERT INTO notifications (
                    user_id,
                    actor_id,
                    type,
                    memory_id,
                    comment_id,
                    cycle_id
                )
                VALUES (?, ?, ?, ?, ?, ?)
                `,
                [userId, actorId, type, memoryId, commentId, cycleId]
            );
        },

        // The like notification the liker's like created.
        async removeLike({ memoryId, actorId }) {
            await query(
                `
                DELETE FROM notifications
                WHERE type = ?
                  AND memory_id = ?
                  AND actor_id = ?
                `,
                [NOTIFICATION_TYPE.MEMORY_LIKE, memoryId, actorId]
            );
        },

        async removeComment({ commentId }) {
            await query(
                `
                DELETE FROM notifications
                WHERE type = ?
                  AND comment_id = ?
                `,
                [NOTIFICATION_TYPE.MEMORY_COMMENT, commentId]
            );
        },

        // Notifications of the given types between two users, whichever of
        // them was told.
        async removeBetween({ userId, otherUserId, types }) {
            await query(
                `
                DELETE FROM notifications
                WHERE type IN (?)
                  AND (
                      (user_id = ? AND actor_id = ?)
                      OR (user_id = ? AND actor_id = ?)
                  )
                `,
                [types, userId, otherUserId, otherUserId, userId]
            );
        },

        // Newest first; `before` is the ID of the last notification already
        // shown, or null for the first page.
        async list({ userId, before = null, limit }) {
            const [rows] = await query(
                `
                SELECT
                    n.id,
                    n.type,
                    n.memory_id,
                    n.comment_id,
                    n.cycle_id,
                    n.created_at,
                    n.read_at,
                    a.id AS actor_id,
                    a.name AS actor_name,
                    a.username AS actor_username,
                    a.avatar AS actor_avatar,
                    m.song_title AS memory_song_title,
                    m.song_artist AS memory_song_artist,
                    m.song_album_art_url AS memory_album_art_url,
                    c.content AS comment_content
                FROM notifications n
                INNER JOIN users a
                    ON a.id = n.actor_id
                LEFT JOIN memories m
                    ON m.id = n.memory_id
                LEFT JOIN memory_comments c
                    ON c.id = n.comment_id
                WHERE n.user_id = ?
                  AND (? IS NULL OR n.id < ?)
                ORDER BY n.id DESC
                LIMIT ?
                `,
                [userId, before, before, limit]
            );

            return rows;
        },

        async countUnread(userId) {
            const [rows] = await query(
                `
                SELECT COUNT(*) AS unread_count
                FROM notifications
                WHERE user_id = ?
                  AND read_at IS NULL
                `,
                [userId]
            );

            return Number(rows[0]?.unread_count ?? 0);
        },

        // Marks the user's unread notifications as read, up to and including
        // `upTo` (all of them when it is null). Returns how many changed.
        async markRead({ userId, upTo = null }) {
            const [result] = await query(
                `
                UPDATE notifications
                SET read_at = CURRENT_TIMESTAMP(3)
                WHERE user_id = ?
                  AND read_at IS NULL
                  AND (? IS NULL OR id <= ?)
                `,
                [userId, upTo, upTo]
            );

            return result.affectedRows;
        },

        async deleteReadBefore({ userId, cutoff }) {
            const [result] = await query(
                `
                DELETE FROM notifications
                WHERE user_id = ?
                  AND read_at IS NOT NULL
                  AND created_at < ?
                `,
                [userId, cutoff]
            );

            return result.affectedRows;
        }
    };
}
