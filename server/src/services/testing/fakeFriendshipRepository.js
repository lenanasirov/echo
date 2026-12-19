import assert from "node:assert/strict";

import { toPair } from "../friendshipService.js";

// Test-only: an in-memory stand-in for friendshipRepository.js.

export const ALICE = 101;
export const BOB = 202;
export const CAROL = 303;
export const MISSING = 999;

function duplicateEntryError() {
    const error = new Error("Duplicate entry");
    error.code = "ER_DUP_ENTRY";
    return error;
}

/**
 * In-memory stand-in for friendshipRepository.js with the same contract,
 * including the primary key on (user_low_id, user_high_id).
 */
export function createFakeRepository({ hooks = {}, topMoods = {}, echoCounts = {}, streaks = {}, lastEchoAt = {} } = {}) {
    const users = new Map([
        [ALICE, { id: ALICE, name: "Alice Adams", username: "alice", avatar: "🎧", avatar_url: "https://res.cloudinary.com/demo/alice.jpg", bio: "Hi", profile_song_spotify_track_id: "4uLU6hMCjMI75M1A2tKUQC", profile_song_title: "Song", profile_song_artist: "Artist", profile_song_album_art_url: null, favorite_genres: "pop,jazz", email: "alice@example.com", password_hash: "x" }],
        [BOB, { id: BOB, name: "Bob Brown", username: "bob", avatar: null, bio: null, email: "bob@example.com", password_hash: "x" }],
        [CAROL, { id: CAROL, name: "Carol 100%_done", username: "carol", avatar: null, bio: null, email: "carol@example.com", password_hash: "x" }]
    ]);
    const pairs = new Map();
    const key = (lowId, highId) => `${lowId}:${highId}`;

    function otherOf(row, userId) {
        return row.user_low_id === userId ? row.user_high_id : row.user_low_id;
    }

    function rowsOf(userId, status) {
        return [...pairs.values()].filter((row) =>
            (row.user_low_id === userId || row.user_high_id === userId) &&
            row.status === status
        );
    }

    function publicUser(id) {
        const { name, username, avatar_url = null } = users.get(id);
        return { id, name, username, avatar_url };
    }

    const repository = {
        async userExists(userId) {
            return users.has(userId);
        },

        async findUserByUsername(username) {
            for (const user of users.values()) {
                if (user.username.toLowerCase() === username.toLowerCase()) {
                    return {
                        ...publicUser(user.id),
                        bio: user.bio,
                        profile_song_spotify_track_id: user.profile_song_spotify_track_id ?? null,
                        profile_song_title: user.profile_song_title ?? null,
                        profile_song_artist: user.profile_song_artist ?? null,
                        profile_song_album_art_url: user.profile_song_album_art_url ?? null,
                        favorite_genres: user.favorite_genres ?? null,
                        created_at: user.created_at ?? null,
                        streak: streaks[user.id]?.streak ?? 0,
                        last_streak_cycle_id: streaks[user.id]?.last_streak_cycle_id ?? null
                    };
                }
            }
            return null;
        },

        async findPair(lowId, highId) {
            const row = pairs.get(key(lowId, highId));
            return row ? { ...row } : null;
        },

        async insertPendingRequest({ lowId, highId, requesterId }) {
            assert.ok(lowId < highId, "the service must order the pair");
            await hooks.beforeInsert?.({ lowId, highId, requesterId });

            if (pairs.has(key(lowId, highId))) {
                throw duplicateEntryError();
            }

            pairs.set(key(lowId, highId), {
                user_low_id: lowId,
                user_high_id: highId,
                requester_id: requesterId,
                status: "pending",
                created_at: new Date(),
                accepted_at: null
            });
        },

        async acceptPendingRequest({ lowId, highId, requesterId }) {
            await hooks.beforeAccept?.({ lowId, highId, requesterId });
            const row = pairs.get(key(lowId, highId));

            if (!row || row.status !== "pending" || row.requester_id !== requesterId) {
                return 0;
            }

            row.status = "accepted";
            row.accepted_at = new Date();
            return 1;
        },

        async deletePair({ lowId, highId, status }) {
            const row = pairs.get(key(lowId, highId));

            if (!row || row.status !== status) {
                return 0;
            }

            pairs.delete(key(lowId, highId));
            return 1;
        },

        async getFriendIds(userId) {
            return rowsOf(userId, "accepted").map((row) => otherOf(row, userId));
        },

        async findTopMood(userId) {
            return topMoods[userId] ?? null;
        },

        async countEchoes(userId) {
            return echoCounts[userId] ?? 0;
        },

        async countFriends(userId) {
            return rowsOf(userId, "accepted").length;
        },

        async listFriends(userId) {
            return rowsOf(userId, "accepted").map((row) => ({
                ...publicUser(otherOf(row, userId)),
                accepted_at: row.accepted_at
            }));
        },

        async listPendingRequests(userId) {
            return rowsOf(userId, "pending").map((row) => ({
                ...publicUser(otherOf(row, userId)),
                requester_id: row.requester_id,
                created_at: row.created_at
            }));
        },

        // Same order as the SQL: mutual friends, then latest Echo
        // (lastEchoAt, by user ID), then newest user.
        async listSuggestions({ viewerId, limit }) {
            const viewerFriends = new Set(rowsOf(viewerId, "accepted").map((row) => otherOf(row, viewerId)));

            return [...users.values()]
                .filter((user) => user.id !== viewerId)
                .filter((user) => {
                    const { lowId, highId } = toPair(viewerId, user.id);
                    return !pairs.has(key(lowId, highId));
                })
                .map((user) => ({
                    ...publicUser(user.id),
                    mutual_count: rowsOf(user.id, "accepted")
                        .filter((row) => viewerFriends.has(otherOf(row, user.id))).length,
                    last_echo_at: lastEchoAt[user.id] ?? null
                }))
                .sort((a, b) =>
                    b.mutual_count - a.mutual_count
                    || (a.last_echo_at === null) - (b.last_echo_at === null)
                    || (b.last_echo_at ?? 0) - (a.last_echo_at ?? 0)
                    || b.id - a.id
                )
                .slice(0, limit);
        },

        async searchUsers({ viewerId, pattern, limit }) {
            const term = pattern
                .slice(1, -1)
                .replace(/!([!%_])/g, "$1")
                .toLowerCase();

            return [...users.values()]
                .filter((user) => user.id !== viewerId)
                .filter((user) =>
                    user.username.toLowerCase().includes(term) ||
                    user.name.toLowerCase().includes(term)
                )
                .slice(0, limit)
                .map((user) => {
                    const { lowId, highId } = toPair(viewerId, user.id);
                    const row = pairs.get(key(lowId, highId));
                    return {
                        ...publicUser(user.id),
                        requester_id: row?.requester_id ?? null,
                        status: row?.status ?? null
                    };
                });
        }
    };

    return { repository, pairs, users };
}
