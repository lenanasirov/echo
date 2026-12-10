import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
    buildRecapCards,
    describePartOfDay,
    getRecapImageUrls,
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
        likes: 0,
        ...fields
    };
}

function recap(fields = {}) {
    return {
        year: 2026,
        isComplete: false,
        totals: { memories: 3, likesReceived: 1, commentsReceived: 0, cyclesPosted: 3 },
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
        mostLikedMemory: song({ likes: 1 }),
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
            "most-loved",
            "closing"
        ]);
    });

    it("skips the song cards for a year without songs", () => {
        const ids = buildRecapCards(recap({
            topSong: null,
            topArtist: null,
            firstMemory: song({ title: null }),
            lastMemory: song({ title: null })
        })).map(({ id }) => id);

        assert.deepEqual(ids, ["intro", "numbers", "moods", "part-of-day", "most-loved", "closing"]);
        assert.equal(buildRecapCards(recap({ lastMemory: song({ title: null }) })).at(-1).lastMemory, null);
    });

    it("skips the mood and most-loved cards without moods or likes", () => {
        const ids = buildRecapCards(recap({
            moodByMonth: recap().moodByMonth.map((month) => ({ ...month, mood: null, count: 0 })),
            mostLikedMemory: null
        })).map(({ id }) => id);

        assert.ok(!ids.includes("moods"));
        assert.ok(!ids.includes("most-loved"));
    });

    it("has no cards for a year without memories", () => {
        assert.deepEqual(buildRecapCards(recap({ totals: { memories: 0 } })), []);
        assert.deepEqual(buildRecapCards(null), []);
    });
});

describe("getRecapImageUrls", () => {
    it("lists each picture the cards show once", () => {
        const cards = buildRecapCards(recap({
            firstMemory: song({ title: "First", albumArtUrl: "a.jpg" }),
            topSong: { title: "Top", artist: "A", albumArtUrl: "a.jpg", spotifyTrackId: "t", count: 2 },
            mostLikedMemory: song({ likes: 1, imageUrl: "photo.jpg", albumArtUrl: "b.jpg" })
        }));

        assert.deepEqual(getRecapImageUrls(cards), ["a.jpg", "photo.jpg", "b.jpg"]);
    });
});

describe("splitMood", () => {
    it("separates a leading emoji from the mood's name", () => {
        assert.deepEqual(splitMood("😊 Happy"), { emoji: "😊", name: "Happy" });
        assert.deepEqual(splitMood("🌙 Nostalgic"), { emoji: "🌙", name: "Nostalgic" });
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
