// Test-only: an in-memory stand-in for the vibe repository in
// memoryService.js (createMemoryVibeRepository), with the same contract.
// One vibe per person per Echo, like the table's unique key, and a
// transaction that is undone when its work throws, like a rollback.

export const CURRENT = "cycle-200";
export const PAST = "cycle-100";

/**
 * memories: [{ id, user_id, cycle_id }]
 * people: { [userId]: { friendIds, hasPosted, name } }
 */
export function createFakeMemoryVibeRepository({ memories, people }) {
    const memoryById = new Map(memories.map((memory) => [String(memory.id), memory]));
    let vibes = new Map();
    let lastVibes = new Map();
    let notifications = [];
    let clock = 1_000;

    const key = (memoryId, userId) => `${memoryId}:${userId}`;

    function vibesOn(memoryId) {
        return [...vibes.values()]
            .filter((row) => String(row.memory_id) === String(memoryId))
            .sort((a, b) => b.vibed_at_ms - a.vibed_at_ms || Number(b.user_id) - Number(a.user_id));
    }

    const repository = {
        async findMemory(memoryId) {
            return memoryById.get(String(memoryId));
        },

        async getVisibilityContext(viewerId) {
            const person = people[viewerId] ?? { friendIds: [], hasPosted: false };

            return {
                viewerId,
                friendIds: person.friendIds,
                currentCycleId: CURRENT,
                viewerHasPosted: person.hasPosted
            };
        },

        async inTransaction(work) {
            const saved = { vibes: new Map(vibes), lastVibes: new Map(lastVibes), notifications: [...notifications] };

            try {
                return await work({
                    notifications: {
                        async add(notification) {
                            notifications.push({ ...notification });
                        },
                        async removeLike({ memoryId, actorId }) {
                            notifications = notifications.filter((n) =>
                                !(n.type === "memory_like" && String(n.memoryId) === String(memoryId) && String(n.actorId) === String(actorId))
                            );
                        }
                    },

                    async findVibeForUpdate(memoryId, userId) {
                        return vibes.get(key(memoryId, userId)) ?? null;
                    },

                    async upsertVibe(memoryId, userId, vibe, photo) {
                        const existed = vibes.has(key(memoryId, userId));

                        clock += 1;
                        vibes.set(key(memoryId, userId), {
                            memory_id: memoryId,
                            user_id: userId,
                            user_name: people[userId]?.name ?? `User ${userId}`,
                            user_username: `user${userId}`,
                            vibe,
                            photo_url: photo?.url ?? null,
                            photo_public_id: photo?.publicId ?? null,
                            vibed_at_ms: clock
                        });

                        return existed ? "changed" : "created";
                    },

                    async deleteVibe(memoryId, userId) {
                        vibes.delete(key(memoryId, userId));
                    },

                    async setLastVibe(userId, vibe) {
                        lastVibes.set(String(userId), vibe);
                    }
                });
            } catch (error) {
                ({ vibes, lastVibes, notifications } = saved);
                throw error;
            }
        },

        async getLastVibe(userId) {
            return lastVibes.get(String(userId)) ?? null;
        },

        async getVibeSummary(memoryId, viewerId) {
            const rows = vibesOn(memoryId);
            const counts = {};

            rows.forEach((row) => {
                counts[row.vibe] = (counts[row.vibe] ?? 0) + 1;
            });

            return {
                vibe_count: rows.length,
                viewer_vibe: rows.find((row) => String(row.user_id) === String(viewerId))?.vibe ?? null,
                vibe_counts: counts,
                recent_vibers: rows.slice(0, 5).map((row) => ({ id: row.user_id, vibe: row.vibe }))
            };
        },

        async findVibers(memoryId, { vibe, cursor, limit }) {
            return vibesOn(memoryId)
                .filter((row) => !vibe || row.vibe === vibe)
                .filter((row) => !cursor
                    || row.vibed_at_ms < cursor.vibedAtMs
                    || (row.vibed_at_ms === cursor.vibedAtMs && Number(row.user_id) < Number(cursor.userId)))
                .slice(0, limit);
        }
    };

    return {
        repository,
        /** What's stored, for assertions. */
        vibeOf: (memoryId, userId) => vibes.get(key(memoryId, userId)) ?? null,
        vibeCount: (memoryId) => vibesOn(memoryId).length,
        lastVibeOf: (userId) => lastVibes.get(String(userId)) ?? null,
        notifications: () => notifications.map((n) => ({ ...n }))
    };
}
