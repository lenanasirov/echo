import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
    calculateRecap,
    getMoodByMonth,
    getBiggestAuraMemory,
    getPartOfDay,
    getPartsOfDay,
    getRecapRelease,
    getRecapSoundtrack,
    getRecapTrackIds,
    listRecaps,
    getTopVibeReceived,
    presentRecapMemory
} from "./recapRules.js";

// Dates are built in local time, so the tests pass in any time zone.
let nextId = 1;

function memory(fields = {}) {
    return {
        id: nextId++,
        cycle_id: "cycle-1",
        cycle_previous_cycle_id: null,
        cycle_started_at: new Date(2026, 0, 1, 10),
        created_at: new Date(2026, 0, 1, 12),
        spotify_track_id: null,
        song_title: null,
        song_artist: null,
        song_album_art_url: null,
        mood: null,
        image_url: null,
        vibe_count: 0,
        vibe_counts: {},
        comment_count: 0,
        ...fields
    };
}

function at(month, day, hour = 12, minute = 0) {
    return new Date(2026, month, day, hour, minute);
}

describe("getRecapRelease", () => {
    it("releases a year's recap on December 1 at midnight", () => {
        assert.equal(getRecapRelease(2026, new Date(2026, 10, 30, 23, 59, 59, 999)).released, false);
        assert.equal(getRecapRelease(2026, new Date(2026, 11, 1, 0, 0)).released, true);
        assert.equal(getRecapRelease(2026, new Date(2026, 11, 1)).releasesAt, new Date(2026, 11, 1).toISOString());
    });

    it("keeps past years released and future years locked", () => {
        assert.equal(getRecapRelease(2025, new Date(2026, 5, 1)).released, true);
        assert.equal(getRecapRelease(2027, new Date(2026, 11, 31)).released, false);
    });

    it("is 'so far' until the year has ended", () => {
        assert.equal(getRecapRelease(2026, new Date(2026, 11, 31, 23, 59)).isComplete, false);
        assert.equal(getRecapRelease(2026, new Date(2027, 0, 1)).isComplete, true);
    });

    it("shows in the Feed from December 1 to January 31", () => {
        assert.equal(getRecapRelease(2026, new Date(2026, 10, 30)).inFeed, false);
        assert.equal(getRecapRelease(2026, new Date(2026, 11, 1)).inFeed, true);
        assert.equal(getRecapRelease(2026, new Date(2027, 0, 31, 23, 59, 59, 999)).inFeed, true);
        assert.equal(getRecapRelease(2026, new Date(2027, 1, 1)).inFeed, false);
    });
});

describe("listRecaps", () => {
    it("lists each year with memories, newest first", () => {
        const recaps = listRecaps([
            memory({ created_at: new Date(2025, 3, 1) }),
            memory({ created_at: new Date(2026, 3, 1) }),
            memory({ created_at: new Date(2026, 4, 1) })
        ], new Date(2026, 11, 10));

        assert.deepEqual(recaps.map(({ year, released, isComplete, inFeed }) => ({ year, released, isComplete, inFeed })), [
            { year: 2026, released: true, isComplete: false, inFeed: true },
            { year: 2025, released: true, isComplete: true, inFeed: false }
        ]);
        assert.deepEqual(listRecaps([], new Date()), []);
    });
});

describe("getPartOfDay", () => {
    it("splits the day at 05:00, 12:00, 17:00 and 22:00", () => {
        assert.equal(getPartOfDay(4), "night");
        assert.equal(getPartOfDay(5), "morning");
        assert.equal(getPartOfDay(11), "morning");
        assert.equal(getPartOfDay(12), "afternoon");
        assert.equal(getPartOfDay(16), "afternoon");
        assert.equal(getPartOfDay(17), "evening");
        assert.equal(getPartOfDay(21), "evening");
        assert.equal(getPartOfDay(22), "night");
        assert.equal(getPartOfDay(0), "night");
    });
});

describe("getPartsOfDay", () => {
    it("counts every part and picks the one with the most memories", () => {
        const result = getPartsOfDay([
            memory({ created_at: at(0, 1, 5) }),
            memory({ created_at: at(0, 2, 17) }),
            memory({ created_at: at(0, 3, 21, 59) }),
            memory({ created_at: at(0, 4, 22) })
        ]);

        assert.deepEqual(result.parts, [
            { part: "morning", count: 1 },
            { part: "afternoon", count: 0 },
            { part: "evening", count: 2 },
            { part: "night", count: 1 }
        ]);
        assert.deepEqual(result.top, { part: "evening", count: 2 });
    });

    it("breaks ties by the most recent memory", () => {
        const result = getPartsOfDay([
            memory({ created_at: at(0, 1, 8) }),
            memory({ created_at: at(0, 2, 23) })
        ]);

        assert.deepEqual(result.top, { part: "night", count: 1 });
    });

    it("has no top part without memories", () => {
        assert.equal(getPartsOfDay([]).top, null);
    });
});

describe("getMoodByMonth", () => {
    it("lists all twelve months with each month's most common mood", () => {
        const months = getMoodByMonth([
            memory({ created_at: at(0, 3), mood: "😊 Happy" }),
            memory({ created_at: at(0, 9), mood: "🌙 Nostalgic" }),
            memory({ created_at: at(0, 20), mood: "😊 Happy" }),
            memory({ created_at: at(2, 1), mood: "💙 Calm" }),
            memory({ created_at: at(3, 1) })
        ], 2026);

        assert.equal(months.length, 12);
        assert.deepEqual(months[0], { month: "2026-01", mood: "happy", count: 2 });
        assert.deepEqual(months[1], { month: "2026-02", mood: null, count: 0 });
        assert.deepEqual(months[2], { month: "2026-03", mood: "calm", count: 1 });
        // A month whose memories have no mood.
        assert.deepEqual(months[3], { month: "2026-04", mood: null, count: 0 });
    });

    it("breaks ties by the mood used most recently", () => {
        const [january] = getMoodByMonth([
            memory({ created_at: at(0, 1), mood: "😊 Happy" }),
            memory({ created_at: at(0, 2), mood: "🔥 Energetic" })
        ], 2026);

        assert.equal(january.mood, "energetic");
    });
});

describe("getBiggestAuraMemory", () => {
    it("picks the memory with the most vibes, ties going to the most recent", () => {
        const memories = [
            memory({ id: 10, vibe_count: 3, vibe_counts: { love: 3 } }),
            memory({ id: 11, vibe_count: 5, vibe_counts: { dying: 5 }, image_url: "a.jpg" }),
            memory({ id: 12, vibe_count: 5, vibe_counts: { wow: 2, dying: 3 }, image_url: null, song_title: "Tied" })
        ];

        const best = getBiggestAuraMemory(memories);

        assert.equal(best.id, 12);
        assert.equal(best.vibes, 5);
        assert.deepEqual(best.vibeCounts, { dying: 3, wow: 2 });
        assert.equal(best.imageUrl, null);
        assert.equal(best.title, "Tied");
    });

    it("is null when no memory has a vibe", () => {
        assert.equal(getBiggestAuraMemory([memory(), memory({ vibe_count: "0" })]), null);
        assert.equal(getBiggestAuraMemory([]), null);
    });
});

describe("getTopVibeReceived", () => {
    it("is the vibe given most across all memories, with the total", () => {
        const top = getTopVibeReceived([
            memory({ vibe_counts: { dying: 2, wow: 1 } }),
            memory({ vibe_counts: { wow: 2, omg: 1 } })
        ]);

        assert.deepEqual(top, { vibe: "wow", count: 3, total: 6 });
    });

    it("breaks ties in tray order", () => {
        assert.equal(getTopVibeReceived([memory({ vibe_counts: { "spill-it": 2, love: 2 } })]).vibe, "love");
    });

    it("is null without vibes", () => {
        assert.equal(getTopVibeReceived([memory()]), null);
        assert.equal(getTopVibeReceived([]), null);
    });
});

describe("presentRecapMemory", () => {
    it("returns only the fields the recap shows", () => {
        const presented = presentRecapMemory(memory({
            id: 7,
            created_at: at(4, 5, 18),
            spotify_track_id: " abc ",
            song_title: " Song ",
            song_artist: "Artist",
            song_album_art_url: "art.jpg",
            mood: "💙 Calm",
            caption: " Best day ",
            image_url: "photo.jpg",
            selfie_url: "selfie.jpg",
            vibe_count: "2",
            vibe_counts: { love: 1, dying: 1, unknown: 4 },
            comment_count: 4
        }));

        assert.deepEqual(presented, {
            id: 7,
            createdAt: at(4, 5, 18).toISOString(),
            title: "Song",
            artist: "Artist",
            albumArtUrl: "art.jpg",
            spotifyTrackId: "abc",
            mood: "calm",
            caption: "Best day",
            imageUrl: "photo.jpg",
            selfieUrl: "selfie.jpg",
            vibes: 2,
            vibeCounts: { love: 1, dying: 1 }
        });
    });

    it("drops a selfie without a photo", () => {
        assert.equal(presentRecapMemory(memory({ image_url: null, selfie_url: "selfie.jpg" })).selfieUrl, null);
        assert.equal(presentRecapMemory(memory({ image_url: "photo.jpg" })).selfieUrl, null);
    });

    it("is null without a memory", () => {
        assert.equal(presentRecapMemory(undefined), null);
    });
});

describe("calculateRecap", () => {
    const memories = [
        memory({ created_at: new Date(2025, 11, 31, 23), song_title: "Last year", vibe_count: 9, vibe_counts: { wow: 9 } }),
        memory({ created_at: at(0, 1, 9), song_title: "First", spotify_track_id: "a", song_artist: "A", mood: "😊 Happy" }),
        memory({ created_at: at(5, 1, 19), song_title: "First", spotify_track_id: "a", song_artist: "A", vibe_count: 2, vibe_counts: { dying: 2 } }),
        memory({ created_at: at(11, 31, 23, 30), song_title: "Last", song_artist: "B" }),
        memory({ created_at: new Date(2027, 0, 1, 0, 30), song_title: "Next year" })
    ];

    it("covers only the chosen year", () => {
        const recap = calculateRecap(memories, { year: 2026, now: new Date(2027, 5, 1) });

        assert.equal(recap.year, 2026);
        assert.equal(recap.totals.memories, 3);
        assert.equal(recap.firstMemory.title, "First");
        assert.equal(recap.lastMemory.title, "Last");
        assert.deepEqual(recap.topSong, { title: "First", artist: "A", albumArtUrl: null, spotifyTrackId: "a", count: 2 });
        assert.equal(recap.topArtist.artist, "A");
        assert.equal(recap.topArtist.count, 2);
        assert.equal(recap.biggestAuraMemory.vibes, 2);
        assert.deepEqual(recap.topVibe, { vibe: "dying", count: 2, total: 2 });
        assert.equal(recap.moodByMonth[0].mood, "happy");
        assert.equal(recap.partsOfDay.length, 4);
        assert.deepEqual(recap.topPartOfDay, { part: "night", count: 1 });
    });

    it("is complete only once the year has ended", () => {
        assert.equal(calculateRecap(memories, { year: 2026, now: new Date(2026, 11, 31, 23, 59) }).isComplete, false);
        assert.equal(calculateRecap(memories, { year: 2026, now: new Date(2027, 0, 1) }).isComplete, true);
        assert.equal(calculateRecap(memories, { year: 2025, now: new Date(2026, 6, 1) }).isComplete, true);
    });

    it("returns an empty recap for a year without memories", () => {
        const recap = calculateRecap(memories, { year: 2020, now: new Date(2026, 6, 1) });

        assert.equal(recap.totals.memories, 0);
        assert.equal(recap.longestStreak, 0);
        assert.equal(recap.topSong, null);
        assert.equal(recap.topArtist, null);
        assert.equal(recap.firstMemory, null);
        assert.equal(recap.lastMemory, null);
        assert.equal(recap.biggestAuraMemory, null);
        assert.equal(recap.topVibe, null);
        assert.equal(recap.topPartOfDay, null);
        assert.ok(recap.moodByMonth.every(({ mood }) => mood === null));
    });
});

describe("getRecapTrackIds", () => {
    const A = "4uLU6hMCjMI75M1A2tKUQC";
    const B = "7GhIk7Il098yCjg4BQjzvb";
    const at = (month, day, spotify_track_id) => ({ created_at: new Date(2026, month, day), spotify_track_id });

    it("lists the year's Spotify songs in the order shared, each once", () => {
        const memories = [
            at(0, 1, B),
            at(0, 2, A),
            at(0, 3, B),
            at(0, 4, null)
        ];

        assert.deepEqual(getRecapTrackIds(memories, 2026), [B, A]);
    });

    it("leaves out other years, typed songs and malformed IDs", () => {
        const memories = [
            { created_at: new Date(2025, 11, 31), spotify_track_id: A },
            at(1, 1, ""),
            at(1, 2, "not-a-track"),
            at(1, 3, `${B}x`),
            at(1, 4, ` ${B} `)
        ];

        assert.deepEqual(getRecapTrackIds(memories, 2026), [B]);
    });
});

describe("getRecapSoundtrack", () => {
    const id = (n) => String(n).padStart(22, "x");
    const at = (day, n, cover) => ({
        created_at: new Date(2026, 0, day),
        spotify_track_id: n === null ? null : id(n),
        song_album_art_url: cover
    });

    it("counts each song once and keeps up to four different covers", () => {
        const memories = [
            at(1, 1, "https://i/a"),
            at(2, 1, "https://i/a"),
            at(3, 2, "https://i/a"),
            at(4, 3, null),
            at(5, 4, "http://i/insecure"),
            at(6, 5, "https://i/b"),
            at(7, 6, "https://i/c"),
            at(8, 7, "https://i/d"),
            at(9, 8, "https://i/e"),
            at(10, null, "https://i/typed")
        ];

        assert.deepEqual(getRecapSoundtrack(memories, 2026), {
            count: 8,
            covers: ["https://i/a", "https://i/b", "https://i/c", "https://i/d"]
        });
    });

    it("is empty for a year without Spotify songs", () => {
        assert.deepEqual(getRecapSoundtrack([at(1, null, null)], 2026), { count: 0, covers: [] });
        assert.deepEqual(getRecapSoundtrack([at(1, 1, null)], 2025), { count: 0, covers: [] });
    });
});
