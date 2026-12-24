// Test-only: an in-memory stand-in for notificationRepository.js with the
// same contract, plus a fake transaction that applies notification writes
// only when the work succeeds, like a real commit.

const COMMENT_TYPES = ["memory_comment", "comment_reply", "comment_mention"];

const USERS = new Map([
    [101, { id: 101, name: "Alice Adams", username: "alice", avatar: "🎧", email: "alice@example.com" }],
    [202, { id: 202, name: "Bob Brown", username: "bob", avatar: null, email: "bob@example.com" }],
    [303, { id: 303, name: "Carol Cole", username: "carol", avatar: null, email: "carol@example.com" }],
    [404, { id: 404, name: "Dan Diaz", username: "dan", avatar: null, email: "dan@example.com" }]
]);

// Likes on the same memory with the same read_at form one group, like
// SAME_LIKE_GROUP in the SQL.
function sameLikeGroup(a, b) {
    return a.type === "memory_like" && b.type === "memory_like"
        && a.user_id === b.user_id
        && a.memory_id === b.memory_id
        && (a.read_at?.getTime?.() ?? null) === (b.read_at?.getTime?.() ?? null);
}

/**
 * `friendsOf` maps a user to their friends' IDs; `postersOf` maps a cycle
 * to the users who posted in it.
 */
export function createFakeNotificationRepository({
    memories = new Map(),
    comments = new Map(),
    users = USERS,
    friendsOf = new Map(),
    postersOf = new Map()
} = {}) {
    const rows = [];
    let nextId = 1;

    function othersCount(row) {
        if (row.type === "memory_like") {
            return rows.filter((other) => sameLikeGroup(other, row) && other.id < row.id).length;
        }

        if (row.type === "friends_posted") {
            const posters = postersOf.get(row.cycle_id) ?? [];
            return (friendsOf.get(row.user_id) ?? [])
                .filter((friendId) => friendId !== row.actor_id && posters.includes(friendId))
                .length;
        }

        return 0;
    }

    // The most recent of the others, like second_actor_id in the SQL.
    function secondActorId(row) {
        if (row.type === "memory_like") {
            return rows
                .filter((other) => sameLikeGroup(other, row) && other.id < row.id)
                .sort((a, b) => b.id - a.id)[0]?.actor_id ?? null;
        }

        if (row.type === "friends_posted") {
            const posters = postersOf.get(row.cycle_id) ?? [];
            const friends = friendsOf.get(row.user_id) ?? [];
            // postersOf lists posters oldest first.
            return [...posters].reverse()
                .find((posterId) => posterId !== row.actor_id && friends.includes(posterId)) ?? null;
        }

        return null;
    }

    function isHiddenInGroup(row) {
        return rows.some((other) => sameLikeGroup(other, row) && other.id > row.id);
    }

    const repository = {
        async add({ userId, actorId, type, memoryId = null, commentId = null, cycleId = null, createdAt = new Date() }) {
            rows.push({
                id: nextId++,
                user_id: userId,
                actor_id: actorId,
                type,
                memory_id: memoryId,
                comment_id: commentId,
                cycle_id: cycleId,
                created_at: createdAt,
                read_at: null
            });
        },

        async removeLike({ memoryId, actorId }) {
            remove((row) => row.type === "memory_like" && row.memory_id === memoryId && row.actor_id === actorId);
        },

        async removeComment({ commentId }) {
            remove((row) => COMMENT_TYPES.includes(row.type) && row.comment_id === commentId);
        },

        async listCommentRecipients({ commentId }) {
            return [...new Set(rows
                .filter((row) => COMMENT_TYPES.includes(row.type) && row.comment_id === commentId)
                .map((row) => String(row.user_id)))];
        },

        async replaceFriendsPosted({ actorId, cycleId }) {
            const friends = friendsOf.get(actorId) ?? [];
            remove((row) => row.type === "friends_posted" && row.cycle_id === cycleId && friends.includes(row.user_id));

            for (const friendId of friends) {
                await repository.add({ userId: friendId, actorId, type: "friends_posted", cycleId });
            }

            return friends.length;
        },

        async removeBetween({ userId, otherUserId, types }) {
            remove((row) => types.includes(row.type) && (
                (row.user_id === userId && row.actor_id === otherUserId) ||
                (row.user_id === otherUserId && row.actor_id === userId)
            ));
        },

        async list({ userId, before = null, limit }) {
            return rows
                .filter((row) => row.user_id === userId && (before == null || row.id < before))
                .filter((row) => !isHiddenInGroup(row))
                .sort((a, b) => b.id - a.id)
                .slice(0, limit)
                .map((row) => {
                    const actor = users.get(row.actor_id);
                    const memory = memories.get(row.memory_id);
                    const comment = comments.get(row.comment_id);
                    const second = users.get(secondActorId(row));

                    // Like the SQL join, this includes columns the
                    // presenter must not pass on, such as the email.
                    return {
                        ...row,
                        actor_name: actor.name,
                        actor_username: actor.username,
                        actor_avatar_url: actor.avatar_url ?? null,
                        actor_email: actor.email,
                        memory_song_title: memory?.song_title ?? null,
                        memory_song_artist: memory?.song_artist ?? null,
                        memory_album_art_url: memory?.song_album_art_url ?? null,
                        memory_image_url: memory?.image_url ?? null,
                        comment_content: comment?.content ?? null,
                        recipient_username: users.get(row.user_id)?.username ?? null,
                        others_count: othersCount(row),
                        second_actor_id: second?.id ?? null,
                        second_actor_name: second?.name ?? null,
                        second_actor_username: second?.username ?? null,
                        second_actor_avatar_url: second?.avatar_url ?? null,
                        second_actor_email: second?.email ?? null
                    };
                });
        },

        async countUnread(userId) {
            return rows.filter((row) =>
                row.user_id === userId && row.read_at == null && !isHiddenInGroup(row)
            ).length;
        },

        async markRead({ userId, upTo = null }) {
            let changed = 0;
            // One UPDATE: every row it marks gets the same read_at.
            const readAt = new Date();

            for (const row of rows) {
                if (row.user_id === userId && row.read_at == null && (upTo == null || row.id <= upTo)) {
                    row.read_at = readAt;
                    changed += 1;
                }
            }

            return changed;
        },

        async deleteReadBefore({ userId, cutoff }) {
            const before = rows.length;
            remove((row) => row.user_id === userId && row.read_at != null && row.created_at < cutoff);
            return before - rows.length;
        }
    };

    function remove(matches) {
        for (let index = rows.length - 1; index >= 0; index -= 1) {
            if (matches(rows[index])) {
                rows.splice(index, 1);
            }
        }
    }

    return { repository, rows };
}

/**
 * A fake transaction for services that take `transaction(work)`. Writes
 * made through `notifications` are applied only if work resolves; the
 * other repository is passed through as it is.
 */
export function createFakeTransaction({ friendships, notifications }) {
    return async (work) => {
        const pending = [];
        const staged = Object.fromEntries(
            ["add", "removeLike", "removeComment", "removeBetween", "replaceFriendsPosted"].map((name) => [
                name,
                async (...args) => {
                    pending.push(() => notifications[name](...args));
                }
            ])
        );

        const result = await work({ friendships, notifications: staged });

        for (const apply of pending) {
            await apply();
        }

        return result;
    };
}
