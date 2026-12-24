import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createUserStatsService, parseRequiredYear, parseYear } from "./userStatsService.js";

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
            spotify_track_id: "4uLU6hMCjMI75M1A2tKUQC",
            vibe_count: 1,
            vibe_counts: { dying: 1 },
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
            vibe_count: 9,
            vibe_counts: { love: 9 },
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
        },
        now: () => new Date(2026, 11, 10)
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

describe("parseRequiredYear", () => {
    it("requires a four-digit year", () => {
        assert.equal(parseRequiredYear("2026"), 2026);

        for (const value of [undefined, "", "26", "abc"]) {
            assert.throws(() => parseRequiredYear(value), { status: 400, code: "invalid_year" }, String(value));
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
        assert.equal(stats.totals.vibesReceived, 1);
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

describe("getRecap", () => {
    it("returns only the signed-in user's recap for the year", async () => {
        const { service, requestedUsers } = createService();

        const recap = await service.getRecap(1, { year: "2026" });

        assert.deepEqual(requestedUsers, [1]);
        assert.equal(recap.year, 2026);
        assert.equal(recap.totals.memories, 1);
        assert.equal(recap.firstMemory.title, "Mine");
        // The service's clock says December 2026, so 2026 isn't over.
        assert.equal(recap.isComplete, false);
    });

    it("isn't released before December 1, and reads nothing", async () => {
        const { service, requestedUsers } = createService();

        // The service's clock says December 10, 2026.
        await assert.rejects(service.getRecap(1, { year: "2027" }), { status: 403, code: "recap_not_ready" });
        assert.deepEqual(requestedUsers, []);
    });

    it("lists the user's recap years with their release", async () => {
        const { service, requestedUsers } = createService();

        const recaps = await service.listRecaps(1);

        assert.deepEqual(requestedUsers, [1]);
        assert.equal(recaps.length, 1);
        assert.equal(recaps[0].year, 2026);
        assert.equal(recaps[0].released, true);
        assert.equal(recaps[0].inFeed, true);
    });

    it("gives the year's Spotify songs for a playlist, released like the recap", async () => {
        const { service, requestedUsers } = createService();

        assert.deepEqual(await service.getRecapSongs(1, { year: "2026" }), {
            year: 2026,
            isComplete: false,
            trackIds: ["4uLU6hMCjMI75M1A2tKUQC"]
        });
        assert.deepEqual(requestedUsers, [1]);
        await assert.rejects(service.getRecapSongs(1, { year: "2027" }), { status: 403, code: "recap_not_ready" });
        await assert.rejects(service.getRecapSongs(1, {}), { status: 400, code: "invalid_year" });
        assert.deepEqual(requestedUsers, [1]);
    });

    it("rejects a missing or invalid year before reading anything", async () => {
        const { service, requestedUsers } = createService();

        await assert.rejects(service.getRecap(1, {}), { status: 400, code: "invalid_year" });
        await assert.rejects(service.getRecap(1, { year: "last" }), { status: 400, code: "invalid_year" });
        assert.deepEqual(requestedUsers, []);
    });
});

describe("the top artist's photo", () => {
    function serviceWith(findTrackArtist) {
        return createUserStatsService({
            repository: {
                findMemories: async () => [{
                    id: 1,
                    cycle_id: "c",
                    created_at: new Date(2026, 11, 3, 12),
                    song_title: "Song",
                    song_artist: "Artist",
                    spotify_track_id: "4uLU6hMCjMI75M1A2tKUQC",
                    vibe_counts: {}
                }],
                findStreak: async () => ({ streak: 0, last_streak_cycle_id: null })
            },
            echoCycleService: { getCurrentCycle: async () => currentCycle },
            findTrackArtist,
            now: () => new Date(2026, 11, 10)
        });
    }

    it("adds the photo and link Spotify gives", async () => {
        const calls = [];
        const recap = await serviceWith(async (trackId, name) => {
            calls.push([trackId, name]);
            return { imageUrl: "https://i.scdn.co/x", spotifyUrl: "https://open.spotify.com/artist/a" };
        }).getRecap(1, { year: "2026" });

        assert.deepEqual(calls, [["4uLU6hMCjMI75M1A2tKUQC", "Artist"]]);
        assert.equal(recap.topArtist.imageUrl, "https://i.scdn.co/x");
        assert.equal(recap.topArtist.spotifyUrl, "https://open.spotify.com/artist/a");
    });

    it("still gives the recap when Spotify fails", async () => {
        const recap = await serviceWith(async () => { throw new Error("down"); }).getRecap(1, { year: "2026" });

        assert.equal(recap.topArtist.artist, "Artist");
        assert.equal(recap.topArtist.imageUrl, undefined);
    });
});

describe("getOnThisDay", () => {
    it("brings back the signed-in user's own Echo only", async () => {
        const { service, requestedUsers } = createService();

        // User 1's Echo is from December 3, 2026: a month later it comes back.
        const result = await service.getOnThisDay(1, { date: "2027-01-03" });

        assert.deepEqual(requestedUsers, [1]);
        assert.equal(result.memory.id, 1);
        assert.equal(result.memory.title, "Mine");
        assert.equal(result.monthsAgo, 1);
        assert.equal(result.yearsAgo, null);
    });

    it("gives null without a match", async () => {
        const { service } = createService();

        assert.equal(await service.getOnThisDay(1, { date: "2027-01-04" }), null);
    });

    it("rejects a bad date or time zone", async () => {
        const { service, requestedUsers } = createService();

        await assert.rejects(service.getOnThisDay(1, {}), { status: 400, code: "invalid_date" });
        await assert.rejects(service.getOnThisDay(1, { date: "2027-02-30" }), { status: 400, code: "invalid_date" });
        await assert.rejects(service.getOnThisDay(1, { date: "2027-01-03", timeZone: "Nowhere/Here" }), { status: 400, code: "invalid_time_zone" });
        assert.deepEqual(requestedUsers, []);
    });
});
