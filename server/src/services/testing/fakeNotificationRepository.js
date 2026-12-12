// Test-only: an in-memory stand-in for notificationRepository.js with the
// same contract, plus a fake transaction that applies notification writes
// only when the work succeeds, like a real commit.

const USERS = new Map([
    [101, { id: 101, name: "Alice Adams", username: "alice", avatar: "🎧", email: "alice@example.com" }],
    [202, { id: 202, name: "Bob Brown", username: "bob", avatar: null, email: "bob@example.com" }],
    [303, { id: 303, name: "Carol Cole", username: "carol", avatar: null, email: "carol@example.com" }]
]);

export function createFakeNotificationRepository({
    memories = new Map(),
    comments = new Map(),
    users = USERS
} = {}) {
    const rows = [];
    let nextId = 1;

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
            remove((row) => row.type === "memory_comment" && row.comment_id === commentId);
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
                .sort((a, b) => b.id - a.id)
                .slice(0, limit)
                .map((row) => {
                    const actor = users.get(row.actor_id);
                    const memory = memories.get(row.memory_id);
                    const comment = comments.get(row.comment_id);

                    // Like the SQL join, this includes columns the
                    // presenter must not pass on, such as the email.
                    return {
                        ...row,
                        actor_name: actor.name,
                        actor_username: actor.username,
                        actor_avatar: actor.avatar,
                        actor_email: actor.email,
                        memory_song_title: memory?.song_title ?? null,
                        memory_song_artist: memory?.song_artist ?? null,
                        memory_album_art_url: memory?.song_album_art_url ?? null,
                        comment_content: comment?.content ?? null
                    };
                });
        },

        async countUnread(userId) {
            return rows.filter((row) => row.user_id === userId && row.read_at == null).length;
        },

        async markRead({ userId, upTo = null }) {
            let changed = 0;

            for (const row of rows) {
                if (row.user_id === userId && row.read_at == null && (upTo == null || row.id <= upTo)) {
                    row.read_at = new Date();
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
            ["add", "removeLike", "removeComment", "removeBetween"].map((name) => [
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
