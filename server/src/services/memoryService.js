import pool from "../db/connection.js";
import { runInTransaction } from "../db/transaction.js";

import friendshipService from "./friendships.js";
import echoCycleService from "./echoCycles.js";
import { applyPostToStreak } from "./streakRules.js";
import { createNotificationRepository } from "./notificationRepository.js";
import {
    commentDeleted,
    commentPosted,
    memoryPosted
} from "./notificationEvents.js";
import {
    findMentionedUsers,
    parseParentId,
    planCommentNotifications,
    planEditedMentions,
    resolveReplyParent,
    resolveReplyTarget
} from "./commentRules.js";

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
    VIBERS_PREVIEW_SIZE,
    groupRecentVibers,
    groupVibeCounts,
    withVibes
} from "./vibeRules.js";
import { groupLatestComments, withLatestComments } from "./commentPreview.js";
import { createMemoryVibeService } from "./memoryVibeService.js";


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
        m.selfie_url,
        m.selfie_public_id,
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

/**
 * The newest people to give a vibe to each of these Echoes, at most
 * VIBERS_PREVIEW_SIZE each. `db` is the pool, or a connection in tests.
 */
export async function getRecentVibers(memoryIds, db = pool) {
    if (memoryIds.length === 0) {
        return new Map();
    }

    const [rows] = await db.query(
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
        imagePublicId,
        selfieUrl,
        selfiePublicId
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
                image_public_id,
                selfie_url,
                selfie_public_id
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
                imagePublicId || null,
                selfieUrl || null,
                selfiePublicId || null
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
            image_public_id,
            selfie_public_id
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
        selfiePublicId: memoryRows[0].selfie_public_id ?? null,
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
 * The SQL behind vibes: the rules are in memoryVibeService.js. The same
 * queries as comments use for access (memory row and visibility context).
 */
export function createMemoryVibeRepository() {
    return {
        async findMemory(memoryId) {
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

            return rows[0];
        },

        getVisibilityContext,

        inTransaction(work) {
            return withNotifications((query, notifications) => work({
                notifications,

                async findVibeForUpdate(memoryId, userId) {
                    const [rows] = await query(
                        `
                        SELECT photo_public_id
                        FROM memory_vibes
                        WHERE memory_id = ?
                          AND user_id = ?
                        FOR UPDATE
                        `,
                        [memoryId, userId]
                    );

                    return rows[0] ?? null;
                },

                async upsertVibe(memoryId, userId, vibe, photo) {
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

                    // 1 is a new row; 2 is an existing one that was changed.
                    return result.affectedRows === 1 ? "created" : "changed";
                },

                async deleteVibe(memoryId, userId) {
                    await query(
                        `
                        DELETE FROM memory_vibes
                        WHERE memory_id = ?
                          AND user_id = ?
                        `,
                        [memoryId, userId]
                    );
                },

                async setLastVibe(userId, vibe) {
                    await query(
                        `
                        UPDATE users
                        SET last_vibe = ?
                        WHERE id = ?
                        `,
                        [vibe, userId]
                    );
                }
            }));
        },

        async getLastVibe(userId) {
            const [users] = await pool.query("SELECT last_vibe FROM users WHERE id = ?", [userId]);

            return users[0]?.last_vibe ?? null;
        },

        getVibeSummary,

        async findVibers(memoryId, { vibe, cursor, limit }) {
            const vibedAtMs = "ROUND(UNIX_TIMESTAMP(mv.updated_at) * 1000)";
            const params = [memoryId];

            if (vibe) {
                params.push(vibe);
            }

            if (cursor) {
                params.push(cursor.vibedAtMs, cursor.vibedAtMs, cursor.userId);
            }

            params.push(limit);

            const [rows] = await pool.query(
                `
                SELECT ${VIBER_COLUMNS}
                FROM memory_vibes mv
                ${VIBER_JOINS}
                WHERE mv.memory_id = ?
                ${vibe ? "AND mv.vibe = ?" : ""}
                ${cursor ? `AND (${vibedAtMs} < ? OR (${vibedAtMs} = ? AND mv.user_id < ?))` : ""}
                ORDER BY mv.updated_at DESC, mv.user_id DESC
                LIMIT ?
                `,
                params
            );

            return rows;
        }
    };
}

// Setting, changing, removing and listing vibes; see memoryVibeService.js.
export const {
    assertCanVibe,
    setMemoryVibe,
    removeMemoryVibe,
    getMemoryVibers
} = createMemoryVibeService({ repository: createMemoryVibeRepository() });

// A comment row with its author. Callers add WHERE and ORDER BY.
const COMMENT_SELECT = `
    SELECT
        mc.id,
        mc.memory_id,
        mc.user_id,
        mc.parent_id,
        mc.reply_to_id,
        mc.content,
        mc.created_at,
        u.name AS user_name,
        u.username AS user_username,
        u.avatar_url AS user_avatar_url
    FROM memory_comments mc
    INNER JOIN users u
        ON mc.user_id = u.id
`;

function commentNotFoundError() {
    const error = new Error("Comment not found.");
    error.status = 404;
    error.code = "comment_not_found";
    return error;
}

/**
 * Everyone who may fully see the memory right now, as a Set of ID
 * strings: its owner, plus, while its cycle is current, the owner's
 * friends who have posted in it. Only they are told about its comments.
 */
async function getMemoryAudience(memory) {
    const audience = new Set([String(memory.user_id)]);
    const currentCycle = await echoCycleService.getCurrentCycle();

    if (String(memory.cycle_id) !== String(currentCycle.id)) {
        return audience;
    }

    const friendIds = await friendshipService.getFriendIds(memory.user_id);

    if (friendIds.length === 0) {
        return audience;
    }

    const [rows] = await pool.query(
        `
        SELECT DISTINCT user_id
        FROM memories
        WHERE cycle_id = ?
          AND user_id IN (?)
        `,
        [currentCycle.id, friendIds]
    );

    rows.forEach((row) => audience.add(String(row.user_id)));

    return audience;
}

/** Users by ID: { id, name, username, avatar_url }, in no set order. */
async function findUsers(ids) {
    if (ids.length === 0) {
        return [];
    }

    const [rows] = await pool.query(
        `
        SELECT id, name, username, avatar_url
        FROM users
        WHERE id IN (?)
        `,
        [ids]
    );

    return rows;
}

async function findCommenterIds(memoryId) {
    const [rows] = await pool.query(
        `
        SELECT DISTINCT user_id
        FROM memory_comments
        WHERE memory_id = ?
        `,
        [memoryId]
    );

    return rows.map((row) => String(row.user_id));
}

/**
 * The people `viewerId` may @mention on the memory: those who may fully
 * see it and whom the viewer already knows of (the owner, people in the
 * comments, or the viewer's own friends). Never the viewer.
 */
async function findMentionCandidates(memory, viewerId) {
    const [audience, commenterIds, viewerFriendIds] = await Promise.all([
        getMemoryAudience(memory),
        findCommenterIds(memory.id),
        friendshipService.getFriendIds(viewerId)
    ]);
    const known = new Set([String(memory.user_id), ...commenterIds, ...viewerFriendIds.map(String)]);
    const ids = [...audience].filter((id) => known.has(id) && id !== String(viewerId));

    return { audience, users: await findUsers(ids) };
}

/** The usernames a comment's mentions may link: the owner and anyone in the comments or able to see the Echo. */
async function findMentionableUsers(memory, commenterIds) {
    const audience = await getMemoryAudience(memory);

    return findUsers([...new Set([...audience, ...commenterIds])]);
}

/** Each comment with `mentions`: [{ id, username }] of the users its text mentions. */
function withMentions(comments, users) {
    return comments.map((comment) => ({
        ...comment,
        mentions: findMentionedUsers(comment.content, users).map((user) => ({
            id: user.id,
            username: user.username
        }))
    }));
}

async function findComment(commentId) {
    const [rows] = await pool.query(`${COMMENT_SELECT} WHERE mc.id = ?`, [commentId]);

    return rows[0];
}

async function presentComment(memory, comment) {
    const users = await findMentionableUsers(memory, [String(comment.user_id)]);

    return withMentions([comment], users)[0];
}

/** Throw unless the comment is on the memory and the user wrote it. */
async function requireOwnComment(memoryId, commentId, userId) {
    const [rows] = await pool.query(
        `
        SELECT id, user_id
        FROM memory_comments
        WHERE id = ?
          AND memory_id = ?
        `,
        [commentId, memoryId]
    );

    if (rows.length === 0) {
        throw commentNotFoundError();
    }

    if (String(rows[0].user_id) !== String(userId)) {
        const error = new Error("You can only modify your own comments.");
        error.status = 403;
        throw error;
    }
}

function requireContent(content) {
    if (typeof content !== "string" || !content.trim()) {
        const error = new Error("Comment content is required.");
        error.status = 400;
        throw error;
    }

    return content.trim();
}

/**
 * The memory's comments, oldest first. Replies carry `parent_id`, the
 * top comment they answer; each comment has `mentions` (see withMentions).
 */
export async function getMemoryComments(memoryId, viewerId) {
    const memory = await requireInteractableMemory(memoryId, viewerId);

    const [rows] = await pool.query(
        `
        ${COMMENT_SELECT}
        WHERE mc.memory_id = ?
        ORDER BY mc.created_at ASC, mc.id ASC
        `,
        [memoryId]
    );

    const users = await findMentionableUsers(memory, rows.map((row) => String(row.user_id)));

    return withMentions(rows, users);
}

/** The people the viewer may @mention on the memory: [{ id, name, username, avatar_url }]. */
export async function getMentionCandidates(memoryId, viewerId) {
    const memory = await requireInteractableMemory(memoryId, viewerId);
    const { users } = await findMentionCandidates(memory, viewerId);

    return users.sort((a, b) => String(a.name).localeCompare(String(b.name)));
}

/**
 * Adds a comment, or with `parentId` a reply, saved under the top comment
 * of that thread. Tells the replied-to author, the people mentioned and
 * the Echo's owner, each once (see planCommentNotifications).
 */
export async function createMemoryComment({
    memoryId,
    userId,
    content,
    parentId = null
}) {
    const memory = await requireInteractableMemory(memoryId, userId);
    const text = requireContent(content);
    const replyTo = parseParentId(parentId);

    let parent;

    if (replyTo !== null) {
        const [rows] = await pool.query(
            `
            SELECT id, memory_id, user_id, parent_id
            FROM memory_comments
            WHERE id = ?
            `,
            [replyTo]
        );
        parent = rows[0];
    }

    const threadId = resolveReplyParent(replyTo, parent, memoryId);
    const { audience, users } = await findMentionCandidates(memory, userId);
    const plan = planCommentNotifications({
        commenterId: userId,
        ownerId: memory.user_id,
        repliedToId: parent?.user_id ?? null,
        mentionedIds: findMentionedUsers(text, users).map((user) => user.id),
        canSee: (id) => audience.has(String(id))
    });

    const result = await withNotifications(async (query, notifications) => {
        const [inserted] = await query(
            `
            INSERT INTO memory_comments (
                memory_id,
                user_id,
                parent_id,
                reply_to_id,
                content
            )
            VALUES (?, ?, ?, ?, ?)
            `,
            [memoryId, userId, threadId, resolveReplyTarget(parent), text]
        );

        await commentPosted(notifications, {
            memory,
            commenterId: userId,
            commentId: inserted.insertId,
            plan
        });

        return inserted;
    });

    return presentComment(memory, await findComment(result.insertId));
}

/** Changes your own comment; people newly mentioned are told. */
export async function updateMemoryComment({
    memoryId,
    commentId,
    userId,
    content
}) {
    const text = requireContent(content);
    const memory = await requireInteractableMemory(memoryId, userId);

    await requireOwnComment(memoryId, commentId, userId);

    const { audience, users } = await findMentionCandidates(memory, userId);

    await withNotifications(async (query, notifications) => {
        await query(
            `
            UPDATE memory_comments
            SET content = ?
            WHERE id = ?
            `,
            [text, commentId]
        );

        const plan = planEditedMentions({
            commenterId: userId,
            mentionedIds: findMentionedUsers(text, users).map((user) => user.id),
            toldIds: await notifications.listCommentRecipients({ commentId }),
            canSee: (id) => audience.has(String(id))
        });

        await commentPosted(notifications, {
            memory,
            commenterId: userId,
            commentId,
            plan
        });
    });

    return presentComment(memory, await findComment(commentId));
}

/** Deletes your own comment, with its replies and their notifications. */
export async function deleteMemoryComment({
    memoryId,
    commentId,
    userId
}) {
    await requireInteractableMemory(memoryId, userId);
    await requireOwnComment(memoryId, commentId, userId);

    await withNotifications(async (query, notifications) => {
        // Removed first: they refer to the comment. Its replies' go with
        // them through the foreign keys.
        await commentDeleted(notifications, { commentId });

        await query(
            `
            DELETE FROM memory_comments
            WHERE id = ?
            `,
            [commentId]
        );
    });
}
