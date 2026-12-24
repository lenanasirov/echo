import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
    buildRecapCards,
    describePartOfDay,
    describeTopVibe,
    getFeedBannerKey,
    resetFeedBannerReveal,
    getFeedBannerState,
    getRecapImageUrls,
    getJourneyCovers,
    getRecapYear,
    formatDayMonth,
    formatMonthName,
    percentOf,
    splitMood
} from "./recap.js";

function song(fields = {}) {
    return {
        id: 1,
        createdAt: new Date(2026, 9, 23, 12).toISOString(),
        title: "Song",
        artist: "Artist",
        albumArtUrl: null,
        spotifyTrackId: null,
        mood: null,
        imageUrl: null,
        vibes: 0,
        vibeCounts: {},
        ...fields
    };
}

function recap(fields = {}) {
    return {
        year: 2026,
        isComplete: false,
        totals: { memories: 3, vibesReceived: 1, commentsReceived: 0, cyclesPosted: 3 },
        longestStreak: 2,
        topSong: { title: "Top", artist: "A", albumArtUrl: null, spotifyTrackId: "t", count: 2 },
        topArtist: { artist: "A", count: 2 },
        firstMemory: song({ title: "First" }),
        lastMemory: song({ title: "Last" }),
        moodByMonth: Array.from({ length: 12 }, (_, index) => ({
            month: `2026-${String(index + 1).padStart(2, "0")}`,
            mood: index === 9 ? "😊 Happy" : null,
            count: index === 9 ? 1 : 0
        })),
        partsOfDay: [],
        topPartOfDay: { part: "evening", count: 2 },
        biggestAuraMemory: song({ vibes: 1, vibeCounts: { love: 1 } }),
        topVibe: { vibe: "love", count: 1, total: 1 },
        soundtrack: { count: 2, covers: ["https://i/a"] },
        ...fields
    };
}

describe("buildRecapCards", () => {
    it("shows every card, in order, when there is data for each", () => {
        assert.deepEqual(buildRecapCards(recap()).map(({ id }) => id), [
            "intro",
            "numbers",
            "first-song",
            "top-artist",
            "top-song",
            "moods",
            "part-of-day",
            "biggest-aura",
            "top-vibe",
            "soundtrack",
            "closing"
        ]);
    });

    it("leaves out the soundtrack without Spotify songs", () => {
        const ids = buildRecapCards(recap({ soundtrack: { count: 0, covers: [] } })).map(({ id }) => id);

        assert.equal(ids.includes("soundtrack"), false);
        assert.equal(buildRecapCards(recap({ soundtrack: undefined })).some(({ id }) => id === "soundtrack"), false);
        assert.deepEqual(buildRecapCards(recap()).find(({ id }) => id === "soundtrack"), {
            id: "soundtrack",
            year: 2026,
            isComplete: false,
            count: 2,
            covers: ["https://i/a"]
        });
    });

    it("skips the song cards for a year without songs", () => {
        const ids = buildRecapCards(recap({
            topSong: null,
            topArtist: null,
            firstMemory: song({ title: null }),
            lastMemory: song({ title: null })
        })).map(({ id }) => id);

        assert.deepEqual(ids, ["intro", "numbers", "moods", "part-of-day", "biggest-aura", "top-vibe", "soundtrack", "closing"]);
        assert.equal(buildRecapCards(recap({ lastMemory: song({ title: null }) })).at(-1).lastMemory, null);
    });

    it("skips the song of the year when no song is in more than one Echo", () => {
        const ids = buildRecapCards(recap({
            topSong: { title: "Once", artist: "A", albumArtUrl: null, spotifyTrackId: "o", count: 1 }
        })).map(({ id }) => id);

        assert.ok(!ids.includes("top-song"));
    });

    it("skips the mood and vibe cards without moods or vibes", () => {
        const ids = buildRecapCards(recap({
            moodByMonth: recap().moodByMonth.map((month) => ({ ...month, mood: null, count: 0 })),
            biggestAuraMemory: null,
            topVibe: null
        })).map(({ id }) => id);

        assert.ok(!ids.includes("moods"));
        assert.ok(!ids.includes("biggest-aura"));
        assert.ok(!ids.includes("top-vibe"));
    });

    it("skips the top-vibe card for a vibe the app doesn't know", () => {
        const ids = buildRecapCards(recap({ topVibe: { vibe: "nope", count: 2, total: 2 } })).map(({ id }) => id);

        assert.ok(!ids.includes("top-vibe"));
    });

    it("has no cards for a year without memories", () => {
        assert.deepEqual(buildRecapCards(recap({ totals: { memories: 0 } })), []);
        assert.deepEqual(buildRecapCards(null), []);
    });
});

describe("getFeedBannerState", () => {
    const soFar = { year: 2026, released: true, isComplete: false, inFeed: true };
    const complete = { ...soFar, isComplete: true };

    it("shows the banner with the reveal the first time", () => {
        assert.deepEqual(getFeedBannerState(soFar, null), { year: 2026, phase: "so-far", reveal: true });
    });

    it("shows a plain banner once the reveal was seen", () => {
        assert.deepEqual(getFeedBannerState(soFar, { revealSeen: true }), { year: 2026, phase: "so-far", reveal: false });
    });

    it("stays hidden after closing, until the year is complete", () => {
        assert.equal(getFeedBannerState(soFar, { revealSeen: true, dismissed: "so-far" }), null);
        assert.deepEqual(
            getFeedBannerState(complete, { revealSeen: true, dismissed: "so-far" }),
            { year: 2026, phase: "complete", reveal: false }
        );
        assert.equal(getFeedBannerState(complete, { revealSeen: true, dismissed: "complete" }), null);
    });

    it("isn't shown outside the Feed window", () => {
        assert.equal(getFeedBannerState({ ...soFar, inFeed: false }, null), null);
        assert.equal(getFeedBannerState(undefined, null), null);
    });

    it("is remembered per user and year", () => {
        assert.equal(getFeedBannerKey(7, 2026), "echo-sound-journey:7:2026");
    });
});

describe("resetFeedBannerReveal", () => {
    function memoryStorage(entries) {
        const map = new Map(Object.entries(entries));
        return {
            get length() { return map.size; },
            key: (index) => [...map.keys()][index] ?? null,
            getItem: (key) => map.get(key) ?? null,
            setItem: (key, value) => map.set(key, value),
            removeItem: (key) => map.delete(key),
            map
        };
    }

    it("forgets the reveal for every year of that user only, keeping closed banners closed", () => {
        const storage = memoryStorage({
            "echo-sound-journey:7:2025": JSON.stringify({ revealSeen: true, dismissed: "complete" }),
            "echo-sound-journey:7:2026": JSON.stringify({ revealSeen: true }),
            "echo-sound-journey:70:2026": JSON.stringify({ revealSeen: true }),
            "other": "x"
        });

        resetFeedBannerReveal(7, storage);

        assert.deepEqual(JSON.parse(storage.map.get("echo-sound-journey:7:2025")), { dismissed: "complete" });
        assert.deepEqual(JSON.parse(storage.map.get("echo-sound-journey:7:2026")), {});
        assert.deepEqual(JSON.parse(storage.map.get("echo-sound-journey:70:2026")), { revealSeen: true });
        assert.equal(storage.map.get("other"), "x");
    });

    it("removes an unreadable entry and does nothing without storage", () => {
        const storage = memoryStorage({ "echo-sound-journey:7:2026": "{broken" });

        resetFeedBannerReveal(7, storage);
        resetFeedBannerReveal(7, undefined);

        assert.equal(storage.map.size, 0);
    });
});

describe("getJourneyCovers", () => {
    const topSongs = [
        { title: "A", albumArtUrl: "a.jpg" },
        { title: "B", albumArtUrl: null },
        { title: "C", albumArtUrl: "a.jpg" },
        { title: "D", albumArtUrl: "d.jpg" }
    ];

    it("takes the covers of that year's top songs, each once, skipping missing art", () => {
        const covers = getJourneyCovers({ year: 2026, availableYears: [2025, 2026], topSongs }, 2026);
        assert.deepEqual(covers.map(({ title }) => title), ["A", "D"]);
        assert.equal(getJourneyCovers({ year: 2026, topSongs }, 2026, 1).length, 1);
    });

    it("uses All time only when it is that year alone", () => {
        assert.equal(getJourneyCovers({ year: null, availableYears: [2026], topSongs }, 2026).length, 2);
        assert.deepEqual(getJourneyCovers({ year: null, availableYears: [2025, 2026], topSongs }, 2026), []);
        assert.deepEqual(getJourneyCovers({ year: 2025, availableYears: [2025, 2026], topSongs }, 2026), []);
        assert.deepEqual(getJourneyCovers(null, 2026), []);
    });
});

describe("getRecapYear", () => {
    it("uses the year shown, or the latest year with memories for all time", () => {
        assert.equal(getRecapYear(2025, [2026, 2025]), 2025);
        assert.equal(getRecapYear(null, [2025, 2026]), 2026);
        assert.equal(getRecapYear(null, []), null);
        assert.equal(getRecapYear(undefined), null);
    });
});

describe("getRecapImageUrls", () => {
    it("lists each picture the cards show once", () => {
        const cards = buildRecapCards(recap({
            firstMemory: song({ title: "First", albumArtUrl: "a.jpg" }),
            topSong: { title: "Top", artist: "A", albumArtUrl: "a.jpg", spotifyTrackId: "t", count: 2 },
            biggestAuraMemory: song({ vibes: 1, imageUrl: "photo.jpg", albumArtUrl: "b.jpg" }),
            soundtrack: { count: 3, covers: ["a.jpg", "c.jpg"] }
        }));

        assert.deepEqual(getRecapImageUrls(cards), ["a.jpg", "photo.jpg", "b.jpg", "c.jpg"]);
    });
});

describe("splitMood", () => {
    it("gives a mood's emoji and name, from its ID or an old saved mood", () => {
        assert.deepEqual(splitMood("happy"), { emoji: "😄", name: "Happy" });
        assert.deepEqual(splitMood("🌙 Nostalgic"), { emoji: "📼", name: "Nostalgic" });
        assert.deepEqual(splitMood("🦄 Magical"), { emoji: "🦄", name: "Magical" });
    });

    it("keeps moods without an emoji whole", () => {
        assert.deepEqual(splitMood("Calm"), { emoji: null, name: "Calm" });
        assert.deepEqual(splitMood("Very calm"), { emoji: null, name: "Very calm" });
        assert.deepEqual(splitMood(null), { emoji: null, name: "" });
    });
});

describe("formatting", () => {
    it("formats dates and months", () => {
        assert.equal(formatDayMonth(new Date(2026, 9, 23, 12).toISOString()), "October 23");
        assert.equal(formatDayMonth("not a date"), "");
        assert.equal(formatMonthName("2026-03"), "March");
        assert.equal(formatMonthName("2026-03", { initial: true }), "M");
    });

    it("describes each part of the day", () => {
        assert.equal(describePartOfDay("evening").title, "You're an evening poster");
        assert.equal(describePartOfDay("night").hours, "22:00–05:00");
        assert.equal(describePartOfDay("lunch"), null);
    });

    it("rounds percentages and handles no total", () => {
        assert.equal(percentOf(9, 14), 64);
        assert.equal(percentOf(1, 0), 0);
    });
});

describe("describeTopVibe", () => {
    it("says how much of the year's vibes it was", () => {
        const described = describeTopVibe({ vibe: "dying", count: 14, total: 35 });

        assert.equal(described.vibe.emoji, "😂");
        assert.equal(described.text, "14 times: 40% of the vibes your Echoes got");
    });

    it("words it when it was every vibe, or the only one", () => {
        assert.equal(describeTopVibe({ vibe: "wow", count: 3, total: 3 }).text, "Every one of the 3 vibes your Echoes got");
        assert.equal(describeTopVibe({ vibe: "wow", count: 1, total: 1 }).text, "The one vibe your Echoes got");
    });

    it("is null for an unknown vibe", () => {
        assert.equal(describeTopVibe({ vibe: "nope", count: 1, total: 1 }), null);
        assert.equal(describeTopVibe(), null);
    });
});

describe("biggest aura backdrop", () => {
    it("carries the photo, or the album art, and the aura's colours", () => {
        const withPhoto = buildRecapCards(recap({
            biggestAuraMemory: song({ vibes: 2, imageUrl: "photo.jpg", albumArtUrl: "art.jpg", vibeCounts: { love: 2 } })
        })).find(({ id }) => id === "biggest-aura");

        assert.equal(withPhoto.backdrop.url, "photo.jpg");
        assert.equal(withPhoto.backdrop.colors.length, 1);

        const withArt = buildRecapCards(recap({
            biggestAuraMemory: song({ vibes: 1, albumArtUrl: "art.jpg", vibeCounts: { love: 1 } })
        })).find(({ id }) => id === "biggest-aura");

        // Album art is never blurred into a backdrop.
        assert.equal(withArt.backdrop.url, null);
    });
});

describe("top artist card", () => {
    it("shows only when an artist is in more than one Echo", () => {
        const ids = (topArtist) => buildRecapCards(recap({ topArtist })).map(({ id }) => id);

        assert.equal(ids({ artist: "A", count: 1 }).includes("top-artist"), false);
        assert.equal(ids({ artist: "A", count: 2 }).includes("top-artist"), true);
    });
});
