// MySQL access for notifications (issue #45). Only queries live here; the
// rules live in notificationRules.js, notificationEvents.js and
// notificationService.js.
//
// Pass a transaction's query function to write notifications in the same
// transaction as the action that causes them.

import { COMMENT_NOTIFICATION_TYPES, NOTIFICATION_TYPE } from "./notificationRules.js";

// Likes on the same memory that were unread together, or read together,
// form one group: the newest like is shown, with how many others are in
// it. Rows marked read by one UPDATE share read_at, so a group stays
// together after it is read.
const SAME_LIKE_GROUP = `
    g.user_id = n.user_id
    AND g.type = 'memory_like'
    AND g.memory_id = n.memory_id
    AND g.read_at <=> n.read_at
`;

// The friend of n's recipient on the other side of friendship f.
const FRIEND_ID = "CASE WHEN f.user_low_id = n.user_id THEN f.user_high_id ELSE f.user_low_id END";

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
                WHERE type IN (?)
                  AND comment_id = ?
                `,
                [COMMENT_NOTIFICATION_TYPES, commentId]
            );
        },

        // Who has been told about the comment, as ID strings.
        async listCommentRecipients({ commentId }) {
            const [rows] = await query(
                `
                SELECT DISTINCT user_id
                FROM notifications
                WHERE type IN (?)
                  AND comment_id = ?
                `,
                [COMMENT_NOTIFICATION_TYPES, commentId]
            );

            return rows.map((row) => String(row.user_id));
        },

        /**
         * The poster's friends get one notification for the cycle: any
         * they already have is replaced by a new, unread one with the
         * poster as its actor. Returns how many friends were told.
         */
        async replaceFriendsPosted({ actorId, cycleId }) {
            await query(
                `
                DELETE n
                FROM notifications n
                INNER JOIN friendships f
                    ON f.status = 'accepted'
                   AND (
                       (f.user_low_id = ? AND f.user_high_id = n.user_id)
                       OR (f.user_high_id = ? AND f.user_low_id = n.user_id)
                   )
                WHERE n.type = ?
                  AND n.cycle_id = ?
                `,
                [actorId, actorId, NOTIFICATION_TYPE.FRIENDS_POSTED, cycleId]
            );

            const [result] = await query(
                `
                INSERT INTO notifications (
                    user_id,
                    actor_id,
                    type,
                    cycle_id
                )
                SELECT
                    CASE WHEN f.user_low_id = ? THEN f.user_high_id ELSE f.user_low_id END,
                    ?,
                    ?,
                    ?
                FROM friendships f
                WHERE f.status = 'accepted'
                  AND (f.user_low_id = ? OR f.user_high_id = ?)
                `,
                [actorId, actorId, NOTIFICATION_TYPE.FRIENDS_POSTED, cycleId, actorId, actorId]
            );

            return result.affectedRows;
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

        /**
         * Newest first; `before` is the ID of the last notification already
         * shown, or null for the first page. Each like group appears once,
         * as its newest like. others_count is how many other people are in
         * a like group, or how many other friends posted in the cycle; the
         * second_actor_* columns name the most recent of them.
         */
        async list({ userId, before = null, limit }) {
            const [rows] = await query(
                `
                SELECT
                    x.*,
                    b.name AS second_actor_name,
                    b.username AS second_actor_username,
                    b.avatar_url AS second_actor_avatar_url
                FROM (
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
                    a.avatar_url AS actor_avatar_url,
                    m.song_title AS memory_song_title,
                    m.song_artist AS memory_song_artist,
                    m.song_album_art_url AS memory_album_art_url,
                    m.image_url AS memory_image_url,
                    c.content AS comment_content,
                    r.username AS recipient_username,
                    -- The vibe the newest person gave, for "reacted 😂 Dying".
                    v.vibe AS actor_vibe,
                    CASE n.type
                        WHEN 'memory_like' THEN (
                            SELECT COUNT(*)
                            FROM notifications g
                            WHERE ${SAME_LIKE_GROUP}
                              AND g.id < n.id
                        )
                        WHEN 'friends_posted' THEN (
                            SELECT COUNT(*)
                            FROM friendships f
                            WHERE f.status = 'accepted'
                              AND (f.user_low_id = n.user_id OR f.user_high_id = n.user_id)
                              AND ${FRIEND_ID} <> n.actor_id
                              AND EXISTS (
                                  SELECT 1
                                  FROM memories pm
                                  WHERE pm.cycle_id = n.cycle_id
                                    AND pm.user_id = ${FRIEND_ID}
                              )
                        )
                        ELSE 0
                    END AS others_count,
                    CASE n.type
                        WHEN 'memory_like' THEN (
                            SELECT g.actor_id
                            FROM notifications g
                            WHERE ${SAME_LIKE_GROUP}
                              AND g.id < n.id
                            ORDER BY g.id DESC
                            LIMIT 1
                        )
                        WHEN 'friends_posted' THEN (
                            SELECT pm.user_id
                            FROM memories pm
                            INNER JOIN friendships f
                                ON f.status = 'accepted'
                               AND (f.user_low_id = n.user_id OR f.user_high_id = n.user_id)
                               AND pm.user_id = ${FRIEND_ID}
                            WHERE pm.cycle_id = n.cycle_id
                              AND pm.user_id <> n.actor_id
                            ORDER BY pm.created_at DESC, pm.id DESC
                            LIMIT 1
                        )
                        ELSE NULL
                    END AS second_actor_id
                FROM notifications n
                INNER JOIN users a
                    ON a.id = n.actor_id
                INNER JOIN users r
                    ON r.id = n.user_id
                LEFT JOIN memories m
                    ON m.id = n.memory_id
                LEFT JOIN memory_comments c
                    ON c.id = n.comment_id
                LEFT JOIN memory_vibes v
                    ON n.type = 'memory_like'
                   AND v.memory_id = n.memory_id
                   AND v.user_id = n.actor_id
                WHERE n.user_id = ?
                  AND (? IS NULL OR n.id < ?)
                  AND NOT (
                      n.type = 'memory_like'
                      AND EXISTS (
                          SELECT 1
                          FROM notifications g
                          WHERE ${SAME_LIKE_GROUP}
                            AND g.id > n.id
                      )
                  )
                ORDER BY n.id DESC
                LIMIT ?
                ) x
                LEFT JOIN users b
                    ON b.id = x.second_actor_id
                ORDER BY x.id DESC
                `,
                [userId, before, before, limit]
            );

            return rows;
        },

        // Unread likes on the same memory count once, as they are shown.
        async countUnread(userId) {
            const [rows] = await query(
                `
                SELECT
                    COUNT(CASE WHEN type <> 'memory_like' THEN 1 END)
                    + COUNT(DISTINCT CASE WHEN type = 'memory_like' THEN memory_id END)
                        AS unread_count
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
