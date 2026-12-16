import pool from "../db/connection.js";
import { runInTransaction } from "../db/transaction.js";

import friendshipService from "./friendships.js";
import echoCycleService from "./echoCycles.js";
import { applyPostToStreak } from "./streakRules.js";
import { createNotificationRepository } from "./notificationRepository.js";
import {
    commentDeleted,
    memoryCommented,
    memoryLiked,
    memoryPosted,
    memoryUnliked
} from "./notificationEvents.js";

import {
    MEMORY_ACCESS,
    getMemoryAccess,
    presentMemory,
    presentMemories,
    assertCanInteract,
    assertEditableCycle,
    memoryNotFoundError,
    normalizeClientRequestId
} from "./memoryVisibility.js";
import {
    VIBERS_PAGE_SIZE,
    VIBERS_PREVIEW_SIZE,
    assertNotOwnMemory,
    groupRecentVibers,
    isRegularVibeId,
    groupVibeCounts,
    normalizeVibeInput,
    parseVibeFilter,
    parseVibesCursor,
    toVibersPage,
    withVibes
} from "./vibeRules.js";
import { groupLatestComments, withLatestComments } from "./commentPreview.js";


// Full memory row with author and engagement. Callers add WHERE.
const MEMORY_SELECT = `
    SELECT
        m.id,
        m.user_id,
        m.cycle_id,
        m.spotify_track_id,
        m.song_title,
        m.song_artist,
        m.song_album_art_url,
        m.mood,
        m.caption,
        m.location,
        m.image_url,
        m.image_public_id,
        m.created_at,
        u.name AS user_name,
        u.username AS user_username,
        u.avatar_url AS user_avatar_url,

        (
            SELECT COUNT(*)
            FROM memory_vibes mv
            WHERE mv.memory_id = m.id
        ) AS vibe_count,

        (
            SELECT COUNT(*)
            FROM memory_comments mc
            WHERE mc.memory_id = m.id
        ) AS comment_count,

        (
            SELECT viewer_vibe.vibe
            FROM memory_vibes viewer_vibe
            WHERE viewer_vibe.memory_id = m.id
              AND viewer_vibe.user_id = ?
        ) AS viewer_vibe

    FROM memories m

    INNER JOIN users u
        ON m.user_id = u.id
`;

// A vibe with its person, for the vibes list and the newest few. vibed_at
// is when the vibe was last set; vibed_at_ms is that time as epoch
// milliseconds, for the paging cursor. photo_url is an in-the-moment
// selfie and selfie_url the person's vibe selfie for that vibe, from
// VIBER_JOINS.
const VIBER_COLUMNS = `
    mv.memory_id,
    mv.user_id,
    mv.vibe,
    mv.photo_url,
    vs.photo_url AS selfie_url,
    u.name AS user_name,
    u.username AS user_username,
    u.avatar_url AS user_avatar_url,
    mv.updated_at AS vibed_at,
    ROUND(UNIX_TIMESTAMP(mv.updated_at) * 1000) AS vibed_at_ms
`;

const VIBER_JOINS = `
    INNER JOIN users u
        ON mv.user_id = u.id
    LEFT JOIN vibe_selfies vs
        ON vs.user_id = mv.user_id
        AND vs.vibe = mv.vibe
`;

/** The newest people to give a vibe to each of these Echoes. */
async function getRecentVibers(memoryIds) {
    if (memoryIds.length === 0) {
        return new Map();
    }

    const [rows] = await pool.query(
        `
        SELECT *
        FROM (
            SELECT
                ${VIBER_COLUMNS},
                ROW_NUMBER() OVER (
                    PARTITION BY mv.memory_id
                    ORDER BY mv.updated_at DESC, mv.user_id DESC
                ) AS position
            FROM memory_vibes mv
            ${VIBER_JOINS}
            WHERE mv.memory_id IN (?)
        ) ranked
        WHERE position <= ?
        `,
        [memoryIds, VIBERS_PREVIEW_SIZE]
    );

    return groupRecentVibers(rows);
}

/** How many chose each vibe, for each of these Echoes. */
async function getVibeCounts(memoryIds) {
    if (memoryIds.length === 0) {
        return new Map();
    }

    const [rows] = await pool.query(
        `
        SELECT memory_id, vibe, COUNT(*) AS count
        FROM memory_vibes
        WHERE memory_id IN (?)
        GROUP BY memory_id, vibe
        `,
        [memoryIds]
    );

    return groupVibeCounts(rows);
}

/** The newest comment on each of these Echoes, with its author. */
async function getLatestComments(memoryIds) {
    if (memoryIds.length === 0) {
        return new Map();
    }

    const [rows] = await pool.query(
        `
        SELECT *
        FROM (
            SELECT
                mc.id,
                mc.memory_id,
                mc.user_id,
                mc.content,
                mc.created_at,
                u.name AS user_name,
                u.username AS user_username,
                u.avatar_url AS user_avatar_url,
                ROW_NUMBER() OVER (
                    PARTITION BY mc.memory_id
                    ORDER BY mc.created_at DESC, mc.id DESC
                ) AS position
            FROM memory_comments mc
            INNER JOIN users u
                ON mc.user_id = u.id
            WHERE mc.memory_id IN (?)
        ) ranked
        WHERE position = 1
        `,
        [memoryIds]
    );

    return groupLatestComments(rows);
}

/**
 * Adds the vibe details and the latest comment to the Echoes the viewer
 * can fully see.
 */
async function addVibes(memories) {
    const ids = memories.filter((memory) => !memory.locked).map((memory) => memory.id);
    const [counts, recent, latest] = await Promise.all([
        getVibeCounts(ids),
        getRecentVibers(ids),
        getLatestComments(ids)
    ]);

    return withLatestComments(withVibes(memories, { counts, recent }), latest);
}

/**
 * The facts the visibility rules need about the viewer: their accepted
 * friends, the server's current cycle, and whether the viewer has posted
 * in it.
 */
export async function getVisibilityContext(viewerId) {
    const [friendIds, currentCycle] = await Promise.all([
        friendshipService.getFriendIds(viewerId),
        echoCycleService.getCurrentCycle()
    ]);

    const [rows] = await pool.query(
        `
        SELECT EXISTS (
            SELECT 1
            FROM memories
            WHERE user_id = ?
              AND cycle_id = ?
        ) AS viewer_has_posted
        `,
        [viewerId, currentCycle.id]
    );

    return {
        viewerId,
        friendIds,
        currentCycleId: currentCycle.id,
        viewerHasPosted: Boolean(rows[0]?.viewer_has_posted)
    };
}

/**
 * Memories the viewer may see: their own from every cycle, plus accepted
 * friends' current-cycle memories (locked previews until the viewer posts).
 */
export async function getVisibleMemories(viewerId) {
    const context = await getVisibilityContext(viewerId);

    const [rows] = await pool.query(
        `
        ${MEMORY_SELECT}
        WHERE m.user_id = ?
           OR (
               m.cycle_id = ?
               AND m.user_id IN (?)
           )
        ORDER BY m.created_at DESC, m.id DESC
        `,
        [
            viewerId,
            viewerId,
            context.currentCycleId,
            // IN () is invalid SQL; the viewer's own ID matches nothing new.
            context.friendIds.length > 0 ? context.friendIds : [viewerId]
        ]
    );

    return addVibes(presentMemories(rows, context));
}

/**
 * One memory, with the same rules as the list. Hidden memories are
 * reported as not found so their existence is not revealed.
 */
export async function getVisibleMemory(memoryId, viewerId) {
    const context = await getVisibilityContext(viewerId);

    const [rows] = await pool.query(
        `
        ${MEMORY_SELECT}
        WHERE m.id = ?
        `,
        [viewerId, memoryId]
    );

    const memory = rows[0] ? presentMemory(rows[0], context) : null;

    if (!memory) {
        throw memoryNotFoundError();
    }

    const [withVibeDetails] = await addVibes([memory]);

    return withVibeDetails;
}

/**
 * Runs work(query, notifications) in one transaction, so a like or comment
 * and the notification it causes (issue #45) are saved together.
 */
function withNotifications(work) {
    return runInTransaction(pool, (query) =>
        work(query, createNotificationRepository({ query }))
    );
}

/**
 * Throw unless the viewer may like or comment on the memory:
 * 404 when hidden or missing, 403 memory_locked when locked.
 * Returns the memory's id, owner and cycle.
 */
async function requireInteractableMemory(memoryId, viewerId) {
    const [rows] = await pool.query(
        `
        SELECT
            id,
            user_id,
            cycle_id
        FROM memories
        WHERE id = ?
        `,
        [memoryId]
    );

    const context = await getVisibilityContext(viewerId);

    assertCanInteract(rows[0], context);

    return rows[0];
}

/**
 * Throw unless the memory exists and belongs to the user. A memory the
 * user cannot see is reported as not found, not forbidden.
 */
async function requireOwnMemory(memory, userId) {
    if (memory && String(memory.user_id) === String(userId)) {
        return;
    }

    const context = await getVisibilityContext(userId);

    if (getMemoryAccess(memory, context) === MEMORY_ACCESS.HIDDEN) {
        throw memoryNotFoundError();
    }

    const error = new Error("You can only change your own Echoes.");
    error.status = 403;
    throw error;
}

export async function createMemory(memoryData) {
    const {
        userId,
        clientRequestId,
        spotifyTrackId,
        songTitle,
        songArtist,
        songAlbumArtUrl,
        mood,
        caption,
        location,
        imageUrl,
        imagePublicId
    } = memoryData;

    // A memory always belongs to the server's current cycle; any cycle
    // the client names is ignored.
    const currentCycle = await echoCycleService.getCurrentCycle();

    // The memory and the streak update are saved together, or not at all.
    const connection = await pool.getConnection();
    let memoryId;
    let streak;

    try {
        await connection.beginTransaction();

        // Lock the user's row first: two posts at once then run one after
        // the other, so they can't both count or deadlock on the row.
        const [userRows] = await connection.query(
            `
            SELECT
                streak,
                last_streak_cycle_id
            FROM users
            WHERE id = ?
            FOR UPDATE
            `,
            [userId]
        );

        // The database assigns the memory ID. clientRequestId only makes
        // repeated saves of the same form idempotent: the unique key on
        // (user_id, client_request_id) rejects the duplicate insert, and
        // the rollback leaves the streak unchanged.
        const [result] = await connection.query(
            `
            INSERT INTO memories (
                user_id,
                client_request_id,
                cycle_id,
                spotify_track_id,
                song_title,
                song_artist,
                song_album_art_url,
                mood,
                caption,
                location,
                image_url,
                image_public_id
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `,
            [
                userId,
                normalizeClientRequestId(clientRequestId),
                currentCycle.id,
                spotifyTrackId || null,
                songTitle || null,
                songArtist || null,
                songAlbumArtUrl || null,
                mood || null,
                caption || null,
                location || null,
                imageUrl || null,
                imagePublicId || null
            ]
        );

        memoryId = result.insertId;

        streak = applyPostToStreak(userRows[0], currentCycle);

        await connection.query(
            `
            UPDATE users
            SET
                streak = ?,
                last_streak_cycle_id = ?
            WHERE id = ?
            `,
            [streak.streak, streak.last_streak_cycle_id, userId]
        );

        await connection.commit();
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }

    await notifyFriendsOfPost(userId, currentCycle.id);

    return {
        memory: await getVisibleMemory(memoryId, userId),
        streak
    };
}

/**
 * Tells the poster's friends (issue #45), once the memory is saved. This
 * runs in its own transaction: posts from friends with friends in common
 * replace the same rows, and a conflict there must never fail the post.
 */
async function notifyFriendsOfPost(posterId, cycleId) {
    try {
        await withNotifications((query, notifications) =>
            memoryPosted(notifications, { posterId, cycleId })
        );
    } catch (error) {
        console.error("Failed to notify friends about a new memory:", error);
    }
}

export async function updateMemory({
    memoryId,
    userId,
    spotifyTrackId,
    songTitle,
    songArtist,
    songAlbumArtUrl,
    mood,
    caption,
    imageUrl,
    imagePublicId
}) {
    const [memoryRows] = await pool.query(
        `
        SELECT
            id,
            user_id,
            cycle_id,
            image_public_id
        FROM memories
        WHERE id = ?
        `,
        [memoryId]
    );

    await requireOwnMemory(memoryRows[0], userId);

    const currentCycle = await echoCycleService.getCurrentCycle();
    assertEditableCycle(memoryRows[0], currentCycle.id);

    let updateQuery = `
        UPDATE memories
        SET
            spotify_track_id = ?,
            song_title = ?,
            song_artist = ?,
            song_album_art_url = ?,
            mood = ?,
            caption = ?
    `;

    const updateValues = [
        spotifyTrackId || null,
        songTitle || null,
        songArtist || null,
        songAlbumArtUrl || null,
        mood || null,
        caption || null
    ];

    if (imageUrl !== undefined) {
        updateQuery += `,
            image_url = ?,
            image_public_id = ?
        `;

        updateValues.push(
            imageUrl,
            imagePublicId || null
        );
    }

    updateQuery += `
        WHERE id = ?
    `;

    updateValues.push(memoryId);

    await pool.query(updateQuery, updateValues);

    const memory = await getVisibleMemory(memoryId, userId);

    return {
        memory,
        previousImagePublicId: imageUrl !== undefined
            ? memoryRows[0].image_public_id
            : null
    };
}

export async function deleteMemory({ memoryId, userId }) {
    const [memoryRows] = await pool.query(
        `
        SELECT
            id,
            user_id,
            cycle_id,
            image_public_id
        FROM memories
        WHERE id = ?
        `,
        [memoryId]
    );

    await requireOwnMemory(memoryRows[0], userId);

    // Its vibes go with it (ON DELETE CASCADE), so their in-the-moment
    // photos are collected first, to be deleted from storage.
    const [vibePhotoRows] = await pool.query(
        `
        SELECT photo_public_id
        FROM memory_vibes
        WHERE memory_id = ?
          AND photo_public_id IS NOT NULL
        `,
        [memoryId]
    );

    await pool.query(
        `
        DELETE FROM memories
        WHERE id = ?
        `,
        [memoryId]
    );

    return {
        imagePublicId: memoryRows[0].image_public_id,
        vibePhotoPublicIds: vibePhotoRows.map((row) => row.photo_public_id)
    };
}

/**
 * The Echo's vibe details after a vibe is set or removed, so it updates
 * straight away: the total, the viewer's vibe, the count per vibe and the
 * newest people.
 */
async function getVibeSummary(memoryId, viewerId) {
    const [[rows], counts, recent] = await Promise.all([
        pool.query(
            `
            SELECT
                COUNT(*) AS vibe_count,
                MAX(CASE WHEN user_id = ? THEN vibe END) AS viewer_vibe
            FROM memory_vibes
            WHERE memory_id = ?
            `,
            [viewerId, memoryId]
        ),
        getVibeCounts([memoryId]),
        getRecentVibers([memoryId])
    ]);

    return {
        vibe_count: Number(rows[0]?.vibe_count ?? 0),
        viewer_vibe: rows[0]?.viewer_vibe ?? null,
        vibe_counts: counts.get(String(memoryId)) ?? {},
        recent_vibers: recent.get(String(memoryId)) ?? []
    };
}

/**
 * Who gave an Echo a vibe, newest first, VIBERS_PAGE_SIZE at a time,
 * optionally only one vibe. `before` is the previous page's next_cursor.
 * The same access rules as reacting apply: 404 when hidden or missing,
 * 403 memory_locked when locked. The Echo's owner sees everyone.
 */
export async function getMemoryVibers(memoryId, viewerId, { vibe, before } = {}) {
    const vibeFilter = parseVibeFilter(vibe);
    const cursor = parseVibesCursor(before);

    await requireInteractableMemory(memoryId, viewerId);

    const vibedAtMs = "ROUND(UNIX_TIMESTAMP(mv.updated_at) * 1000)";
    const params = [memoryId];

    if (vibeFilter) {
        params.push(vibeFilter);
    }

    if (cursor) {
        params.push(cursor.vibedAtMs, cursor.vibedAtMs, cursor.userId);
    }

    params.push(VIBERS_PAGE_SIZE + 1);

    const [rows] = await pool.query(
        `
        SELECT ${VIBER_COLUMNS}
        FROM memory_vibes mv
        ${VIBER_JOINS}
        WHERE mv.memory_id = ?
        ${vibeFilter ? "AND mv.vibe = ?" : ""}
        ${cursor ? `AND (${vibedAtMs} < ? OR (${vibedAtMs} = ? AND mv.user_id < ?))` : ""}
        ORDER BY mv.updated_at DESC, mv.user_id DESC
        LIMIT ?
        `,
        params
    );

    return toVibersPage(rows);
}

/**
 * Throws unless the viewer may give this Echo a vibe: it must be one they
 * can interact with, and not their own. Checked before an in-the-moment
 * photo is uploaded.
 */
export async function assertCanVibe(memoryId, userId) {
    const memory = await requireInteractableMemory(memoryId, userId);

    assertNotOwnMemory(memory, userId);

    return memory;
}

function vibeNotFoundError() {
    const error = new Error("You haven't given this Echo a vibe.");
    error.status = 404;
    error.code = "vibe_not_found";
    return error;
}

/**
 * Sets or changes the viewer's vibe on a friend's Echo. A regular vibe
 * becomes their next one-tap vibe. An extra vibe comes with `photo`, an
 * in-the-moment selfie already stored ({ url, publicId }); a regular vibe
 * never has one. Only a new vibe notifies the Echo's owner; changing it
 * sends nothing new.
 *
 * Returns { vibes, previousPhotoPublicId }: the Echo's vibe details with
 * `last_vibe`, and the in-the-moment photo this replaced (to delete), or
 * null.
 */
export async function setMemoryVibe(memoryId, userId, vibeInput, { photo = null } = {}) {
    const vibe = normalizeVibeInput(vibeInput, { hasPhoto: Boolean(photo) });
    const memory = await assertCanVibe(memoryId, userId);
    let previousPhotoPublicId = null;

    await withNotifications(async (query, notifications) => {
        const [previous] = await query(
            `
            SELECT photo_public_id
            FROM memory_vibes
            WHERE memory_id = ?
              AND user_id = ?
            FOR UPDATE
            `,
            [memoryId, userId]
        );

        const [result] = await query(
            `
            INSERT INTO memory_vibes (memory_id, user_id, vibe, photo_url, photo_public_id)
            VALUES (?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE
                vibe = VALUES(vibe),
                photo_url = VALUES(photo_url),
                photo_public_id = VALUES(photo_public_id),
                updated_at = CURRENT_TIMESTAMP(3)
            `,
            [memoryId, userId, vibe, photo?.url ?? null, photo?.publicId ?? null]
        );

        // Only regular vibes are given with one tap.
        if (isRegularVibeId(vibe)) {
            await query(
                `
                UPDATE users
                SET last_vibe = ?
                WHERE id = ?
                `,
                [vibe, userId]
            );
        }

        // 1 is a new row; 2 is an existing one that was changed.
        if (result.affectedRows === 1) {
            await memoryLiked(notifications, { memory, likerId: userId });
        }

        previousPhotoPublicId = previous[0]?.photo_public_id ?? null;
    });

    const [users] = await pool.query("SELECT last_vibe FROM users WHERE id = ?", [userId]);

    return {
        vibes: { ...(await getVibeSummary(memoryId, userId)), last_vibe: users[0]?.last_vibe ?? null },
        previousPhotoPublicId
    };
}

/**
 * Removes the viewer's vibe from an Echo, and its notification. Returns
 * { vibes, previousPhotoPublicId }: the Echo's vibe details, and its
 * in-the-moment photo (to delete), or null.
 */
export async function removeMemoryVibe(memoryId, userId) {
    const memory = await requireInteractableMemory(memoryId, userId);
    let previousPhotoPublicId = null;

    await withNotifications(async (query, notifications) => {
        const [previous] = await query(
            `
            SELECT photo_public_id
            FROM memory_vibes
            WHERE memory_id = ?
              AND user_id = ?
            FOR UPDATE
            `,
            [memoryId, userId]
        );

        if (previous.length === 0) {
            throw vibeNotFoundError();
        }

        await query(
            `
            DELETE FROM memory_vibes
            WHERE memory_id = ?
              AND user_id = ?
            `,
            [memoryId, userId]
        );

        await memoryUnliked(notifications, { memory, likerId: userId });

        previousPhotoPublicId = previous[0].photo_public_id ?? null;
    });

    return {
        vibes: await getVibeSummary(memoryId, userId),
        previousPhotoPublicId
    };
}

export async function getMemoryComments(memoryId, viewerId) {
    await requireInteractableMemory(memoryId, viewerId);

    const [rows] = await pool.query(        
        `
        SELECT
            mc.id,
            mc.memory_id,
            mc.user_id,
            mc.content,
            mc.created_at,
            u.name AS user_name,
            u.username AS user_username,
            u.avatar_url AS user_avatar_url
        FROM memory_comments mc
        INNER JOIN users u
            ON mc.user_id = u.id
        WHERE mc.memory_id = ?
        ORDER BY mc.created_at ASC
        `,
        [memoryId]
    );

    return rows;
}

export async function createMemoryComment({
    memoryId,
    userId, 
    content
}) {
    const memory = await requireInteractableMemory(memoryId, userId);

    if (!content || !content.trim()) {
        const error = new Error("Comment content is required.");
        error.status = 400;
        throw error;
    }

    const result = await withNotifications(async (query, notifications) => {
        const [inserted] = await query(
            `
            INSERT INTO memory_comments (
                memory_id,
                user_id,
                content
            )
            VALUES (?, ?, ?)
            `,
            [
                memoryId,
                userId,
                content.trim()
            ]
        );

        await memoryCommented(notifications, {
            memory,
            commenterId: userId,
            commentId: inserted.insertId
        });

        return inserted;
    });

    const [rows] = await pool.query(
        `
        SELECT
            mc.id,
            mc.memory_id,
            mc.user_id,
            mc.content,
            mc.created_at,
            u.name AS user_name,
            u.username AS user_username,
            u.avatar_url AS user_avatar_url
        FROM memory_comments mc
        INNER JOIN users u
            ON mc.user_id = u.id
        WHERE mc.id = ?
        `,
        [result.insertId]
    );

    return rows[0];
}

export async function updateMemoryComment({
    memoryId,
    commentId,
    userId,
    content
}) {
    if(!content || !content.trim()) {
        const error = new Error("Comment content is required.");
        error.status = 400;
        throw error;
    }

    await requireInteractableMemory(memoryId, userId);

    const [commentRows] = await pool.query(
        `
        SELECT 
            id,
            user_id
        FROM memory_comments
        WHERE id = ?
            AND memory_id = ?
        `,
        [
            commentId,
            memoryId
        ]
    );

    if (commentRows.length === 0) {
        const error = new Error("Comment not found.");
        error.status = 404;
        throw error;
    }

    if(commentRows[0].user_id !== userId) {
        const error = new Error("You can only modify your own comments.");
        error.status = 403;
        throw error;
    }

    await pool.query(
        `
        UPDATE memory_comments
        SET content = ?
        WHERE id = ?
        `,
        [
            content.trim(),
            commentId
        ]
    );

    const [rows] = await pool.query(
        `
        SELECT
            mc.id,
            mc.memory_id,
            mc.user_id,
            mc.content,
            mc.created_at,
            u.name AS user_name,
            u.username AS user_username,
            u.avatar_url AS user_avatar_url
        FROM memory_comments mc
        INNER JOIN users u
            ON mc.user_id = u.id
        WHERE mc.id = ?
        `,
        [commentId]
    );

    return rows[0];
}

export async function deleteMemoryComment({
    memoryId,
    commentId,
    userId
}) {
    await requireInteractableMemory(memoryId, userId);

    const [commentRows] = await pool.query(
        `
        SELECT 
            id,
            user_id
        FROM memory_comments
        WHERE id = ?
            AND memory_id = ?
        `,
        [
            commentId,
            memoryId
        ]
    );

    if (commentRows.length === 0) {
        const error = new Error("Comment not found.");
        error.status = 404;
        throw error;
    }

    if(commentRows[0].user_id !== userId) {
        const error = new Error("You can only modify your own comments.");
        error.status = 403;
        throw error;
    }

    await withNotifications(async (query, notifications) => {
        // Removed first: it refers to the comment.
        await commentDeleted(notifications, { commentId });

        await query(
            `
            DELETE FROM memory_comments
            WHERE id = ?
            `,
            [
                commentId
            ]
        );
    });
}