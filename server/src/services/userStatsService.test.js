import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createUserStatsService, parseYear } from "./userStatsService.js";

const currentCycle = { id: "cycle-3", previous_cycle_id: "cycle-2" };

// Memories of two users; the repository is asked only for the signed-in one.
const memoriesByUser = {
    1: [
        {
            id: 1,
            cycle_id: "cycle-3",
            cycle_previous_cycle_id: "cycle-2",
            cycle_started_at: new Date(2026, 11, 3, 10),
            created_at: new Date(2026, 11, 3, 12),
            song_title: "Mine",
            like_count: 1,
            comment_count: 0
        }
    ],
    2: [
        {
            id: 2,
            cycle_id: "cycle-3",
            cycle_previous_cycle_id: "cycle-2",
            cycle_started_at: new Date(2026, 11, 3, 10),
            created_at: new Date(2026, 11, 3, 13),
            song_title: "Someone else's",
            like_count: 9,
            comment_count: 9
        }
    ]
};

function createService({ streaks = {} } = {}) {
    const requestedUsers = [];

    const service = createUserStatsService({
        repository: {
            async findMemories(userId) {
                requestedUsers.push(userId);
                return memoriesByUser[userId] ?? [];
            },
            async findStreak(userId) {
                return streaks[userId] ?? { streak: 0, last_streak_cycle_id: null };
            }
        },
        echoCycleService: {
            getCurrentCycle: async () => currentCycle
        }
    });

    return { service, requestedUsers };
}

describe("parseYear", () => {
    it("reads no year as all time", () => {
        assert.equal(parseYear(undefined), null);
        assert.equal(parseYear(""), null);
    });

    it("accepts four-digit years", () => {
        assert.equal(parseYear("2026"), 2026);
    });

    it("rejects anything else with 400 invalid_year", () => {
        for (const value of ["26", "20266", "2026.5", "abc", " 2026", ["2026", "2025"]]) {
            assert.throws(() => parseYear(value), { status: 400, code: "invalid_year" }, String(value));
        }
    });
});

describe("createUserStatsService", () => {
    it("requires a repository and an echo cycle service", () => {
        assert.throws(() => createUserStatsService({}));
    });

    it("returns only the signed-in user's statistics", async () => {
        const { service, requestedUsers } = createService();

        const stats = await service.getStats(1);

        assert.deepEqual(requestedUsers, [1]);
        assert.equal(stats.totals.memories, 1);
        assert.equal(stats.totals.likesReceived, 1);
        assert.deepEqual(stats.topSongs.map(({ title }) => title), ["Mine"]);
    });

    it("returns the effective current streak and the longest streak", async () => {
        const { service } = createService({
            streaks: {
                1: { streak: 4, last_streak_cycle_id: "cycle-2" },
                2: { streak: 4, last_streak_cycle_id: "cycle-1" }
            }
        });

        assert.deepEqual((await service.getStats(1)).streaks, { current: 4, longest: 1 });
        // cycle-1 is neither the current nor the previous cycle: missed.
        assert.equal((await service.getStats(2)).streaks.current, 0);
    });

    it("limits the statistics to the chosen year", async () => {
        const { service } = createService();

        const stats = await service.getStats(1, { year: "2025" });

        assert.equal(stats.year, 2025);
        assert.equal(stats.totals.memories, 0);
        assert.deepEqual(stats.availableYears, [2026]);
    });

    it("rejects an invalid year before reading anything", async () => {
        const { service, requestedUsers } = createService();

        await assert.rejects(service.getStats(1, { year: "last" }), { status: 400, code: "invalid_year" });
        assert.deepEqual(requestedUsers, []);
    });
});
