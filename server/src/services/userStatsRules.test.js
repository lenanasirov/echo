import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
    calculateStats,
    filterByYear,
    getAvailableYears,
    getAverageMinutesToFirstPost,
    getHourlyActivity,
    getLongestStreak,
    getMonthlyActivity,
    getMoods,
    getSongKey,
    getTopArtists,
    splitArtists,
    getTopSongs,
    getTotals,
    getVibesReceived
} from "./userStatsRules.js";
import { attachVibeCounts } from "./userStatsRepository.js";

// Dates are built in local time, so the tests pass in any time zone.
let nextId = 1;

function memory(fields = {}) {
    return {
        id: nextId++,
        cycle_id: "cycle-1",
        cycle_previous_cycle_id: null,
        cycle_started_at: new Date(2026, 11, 1, 10, 0),
        created_at: new Date(2026, 11, 1, 12, 0),
        spotify_track_id: null,
        song_title: null,
        song_artist: null,
        song_album_art_url: null,
        mood: null,
        vibe_count: 0,
        vibe_counts: {},
        comment_count: 0,
        ...fields
    };
}

// A chain of cycles, one a day from Dec 1, each pointing to the one before.
function cycle(day) {
    return {
        cycle_id: `cycle-${day}`,
        cycle_previous_cycle_id: day === 1 ? null : `cycle-${day - 1}`,
        cycle_started_at: new Date(2026, 11, day, 10, 0),
        created_at: new Date(2026, 11, day, 12, 0)
    };
}

describe("getSongKey", () => {
    it("identifies Spotify songs by track ID", () => {
        assert.equal(
            getSongKey(memory({ spotify_track_id: "abc", song_title: "Song" })),
            getSongKey(memory({ spotify_track_id: "abc", song_title: "Song (Remastered)" }))
        );
    });

    it("matches typed songs ignoring case and surrounding spaces", () => {
        assert.equal(
            getSongKey(memory({ song_title: " Karma Police ", song_artist: "radiohead" })),
            getSongKey(memory({ song_title: "karma police", song_artist: "Radiohead " }))
        );
    });

    it("keeps typed songs by different artists apart", () => {
        assert.notEqual(
            getSongKey(memory({ song_title: "Hurt", song_artist: "Johnny Cash" })),
            getSongKey(memory({ song_title: "Hurt", song_artist: "Nine Inch Nails" }))
        );
    });

    it("has no key for memories without a song", () => {
        assert.equal(getSongKey(memory()), null);
        assert.equal(getSongKey(memory({ song_title: "   ", song_artist: "Someone" })), null);
    });
});

describe("getTopSongs", () => {
    it("counts the same song once per memory and ranks by count", () => {
        const memories = [
            memory({ spotify_track_id: "a", song_title: "A", song_artist: "X" }),
            memory({ spotify_track_id: "b", song_title: "B", song_artist: "Y" }),
            memory({ spotify_track_id: "a", song_title: "A", song_artist: "X" }),
            memory({ song_title: "typed", song_artist: "Z" }),
            memory({ song_title: "Typed ", song_artist: "z" })
        ];

        assert.deepEqual(
            getTopSongs(memories).map(({ title, count }) => [title, count]),
            [["Typed", 2], ["A", 2], ["B", 1]]
        );
    });

    it("breaks ties by the most recent post and shows its details", () => {
        const memories = [
            memory({ spotify_track_id: "a", song_title: "Old title", song_album_art_url: "old.jpg" }),
            memory({ spotify_track_id: "b", song_title: "B" }),
            memory({ spotify_track_id: "a", song_title: "New title", song_album_art_url: "new.jpg" }),
            memory({ spotify_track_id: "b", song_title: "B" })
        ];

        assert.deepEqual(getTopSongs(memories), [
            { title: "B", artist: null, albumArtUrl: null, spotifyTrackId: "b", count: 2 },
            { title: "New title", artist: null, albumArtUrl: "new.jpg", spotifyTrackId: "a", count: 2 }
        ]);
    });

    it("returns at most five songs and skips memories without a song", () => {
        const memories = [
            memory(),
            ...["a", "b", "c", "d", "e", "f"].map((id) => memory({ spotify_track_id: id, song_title: id }))
        ];

        assert.equal(getTopSongs(memories).length, 5);
        assert.equal(getTopSongs([memory(), memory()]).length, 0);
    });
});

describe("getTopArtists", () => {
    it("groups artists ignoring case and counts each credited artist", () => {
        const memories = [
            memory({ song_title: "1", song_artist: "Radiohead" }),
            memory({ song_title: "2", song_artist: "radiohead " }),
            memory({ song_title: "3", song_artist: "Luis Fonsi, Daddy Yankee", spotify_track_id: "t3", song_album_art_url: "art3.jpg" }),
            memory({ song_title: "4", song_artist: "Daddy Yankee, daddy yankee" }),
            memory({ song_title: "5" })
        ];

        assert.deepEqual(getTopArtists(memories), [
            // A feature counts: Daddy Yankee is in two memories.
            { artist: "Daddy Yankee", count: 2, spotifyTrackId: null, albumArtUrl: null },
            { artist: "radiohead", count: 2, spotifyTrackId: null, albumArtUrl: null },
            { artist: "Luis Fonsi", count: 1, spotifyTrackId: "t3", albumArtUrl: "art3.jpg" }
        ]);
    });

    it("splits a song's artists, each once", () => {
        assert.deepEqual(splitArtists(" KAROL G, Judeline,rusowsky , karol g "), ["KAROL G", "Judeline", "rusowsky"]);
        assert.deepEqual(splitArtists(null), []);
    });

    it("keeps well-known names with a comma whole", () => {
        assert.deepEqual(splitArtists("Tyler, The Creator, Kali Uchis"), ["Tyler, The Creator", "Kali Uchis"]);
        assert.deepEqual(splitArtists("kali uchis, tyler,the creator"), ["kali uchis", "tyler, the creator"]);
        assert.deepEqual(splitArtists("Crosby, Stills, Nash & Young"), ["Crosby, Stills, Nash & Young"]);
        assert.deepEqual(splitArtists("Crosby, Stills & Nash, Neil Young"), ["Crosby, Stills & Nash", "Neil Young"]);
        // Only the whole name counts: "Tyler" alone is just Tyler.
        assert.deepEqual(splitArtists("Tyler, Someone"), ["Tyler", "Someone"]);
    });
});

describe("getMoods", () => {
    it("counts a mood saved the old way and by ID as one mood", () => {
        assert.deepEqual(getMoods([
            memory({ mood: "💙 Calm" }),
            memory({ mood: "calm" }),
            memory({ mood: "happy" })
        ]), [
            { mood: "calm", count: 2 },
            { mood: "happy", count: 1 }
        ]);
    });

    it("counts every mood, most used first, and skips memories without one", () => {
        const memories = [
            memory({ mood: "😊 Happy" }),
            memory({ mood: "🌙 Nostalgic" }),
            memory({ mood: "🌙 Nostalgic" }),
            memory({ mood: "" }),
            memory()
        ];

        assert.deepEqual(getMoods(memories), [
            { mood: "nostalgic", count: 2 },
            { mood: "happy", count: 1 }
        ]);
    });
});

describe("getTotals", () => {
    it("counts memories, vibes, comments and distinct cycles, including memories without a song", () => {
        const memories = [
            memory({ cycle_id: "cycle-1", vibe_count: 2, comment_count: 1 }),
            memory({ cycle_id: "cycle-1", vibe_count: 1 }),
            memory({ cycle_id: "cycle-2", comment_count: "3" })
        ];

        assert.deepEqual(getTotals(memories), {
            memories: 3,
            vibesReceived: 3,
            commentsReceived: 4,
            cyclesPosted: 2
        });
    });

    it("is all zeros without memories", () => {
        assert.deepEqual(getTotals([]), {
            memories: 0,
            vibesReceived: 0,
            commentsReceived: 0,
            cyclesPosted: 0
        });
    });
});

describe("getLongestStreak", () => {
    it("counts consecutive cycles", () => {
        assert.equal(getLongestStreak([1, 2, 3].map((day) => memory(cycle(day)))), 3);
    });

    it("restarts after a missed cycle and keeps the longest run", () => {
        const memories = [1, 2, 4, 5, 6, 8].map((day) => memory(cycle(day)));

        assert.equal(getLongestStreak(memories), 3);
    });

    it("doesn't count a second post in the same cycle", () => {
        const memories = [memory(cycle(1)), memory(cycle(1)), memory(cycle(2))];

        assert.equal(getLongestStreak(memories), 2);
    });

    it("follows the cycle chain rather than the order of posts", () => {
        const memories = [memory(cycle(2)), memory(cycle(1))];

        assert.equal(getLongestStreak(memories), 2);
    });

    it("is 0 without posts", () => {
        assert.equal(getLongestStreak([]), 0);
    });
});

describe("getMonthlyActivity", () => {
    it("lists every month of a year, including empty ones", () => {
        const months = getMonthlyActivity([
            memory({ created_at: new Date(2026, 1, 3) }),
            memory({ created_at: new Date(2026, 1, 20) }),
            memory({ created_at: new Date(2026, 11, 31, 23, 59) })
        ], 2026);

        assert.equal(months.length, 12);
        assert.deepEqual(months[0], { month: "2026-01", count: 0 });
        assert.deepEqual(months[1], { month: "2026-02", count: 2 });
        assert.deepEqual(months[11], { month: "2026-12", count: 1 });
    });

    it("spans the first to the last memory for all time, across years", () => {
        const months = getMonthlyActivity([
            memory({ created_at: new Date(2025, 10, 5) }),
            memory({ created_at: new Date(2026, 1, 5) })
        ]);

        assert.deepEqual(months.map(({ month }) => month), ["2025-11", "2025-12", "2026-01", "2026-02"]);
        assert.deepEqual(months.map(({ count }) => count), [1, 0, 0, 1]);
    });

    it("is empty for all time without memories", () => {
        assert.deepEqual(getMonthlyActivity([]), []);
    });
});

describe("getHourlyActivity", () => {
    it("counts memories in each of the 24 hours", () => {
        const hours = getHourlyActivity([
            memory({ created_at: new Date(2026, 0, 1, 0, 5) }),
            memory({ created_at: new Date(2026, 0, 2, 23, 59) }),
            memory({ created_at: new Date(2026, 0, 3, 23, 0) })
        ]);

        assert.equal(hours.length, 24);
        assert.deepEqual(hours[0], { hour: 0, count: 1 });
        assert.deepEqual(hours[23], { hour: 23, count: 2 });
        assert.equal(hours.reduce((sum, { count }) => sum + count, 0), 3);
    });
});

describe("getAverageMinutesToFirstPost", () => {
    it("averages the first post of each cycle only", () => {
        const memories = [
            // Cycle 1 opened at 10:00; first post at 11:00, then one at 15:00.
            memory({ ...cycle(1), created_at: new Date(2026, 11, 1, 11, 0) }),
            memory({ ...cycle(1), created_at: new Date(2026, 11, 1, 15, 0) }),
            // Cycle 2 opened at 10:00; first post at 13:00.
            memory({ ...cycle(2), created_at: new Date(2026, 11, 2, 13, 0) })
        ];

        assert.equal(getAverageMinutesToFirstPost(memories), 120);
    });

    it("ignores posts before the cycle's saved start", () => {
        const memories = [
            memory({ ...cycle(1), created_at: new Date(2026, 11, 1, 9, 0) }),
            memory({ ...cycle(2), created_at: new Date(2026, 11, 2, 10, 30) })
        ];

        assert.equal(getAverageMinutesToFirstPost(memories), 30);
    });

    it("is null without posts", () => {
        assert.equal(getAverageMinutesToFirstPost([]), null);
    });
});

describe("years", () => {
    const memories = [
        memory({ created_at: new Date(2025, 11, 31, 23, 30) }),
        memory({ created_at: new Date(2026, 0, 1, 0, 30) }),
        memory({ created_at: new Date(2026, 5, 1) })
    ];

    it("filters by the local calendar year", () => {
        assert.equal(filterByYear(memories, 2025).length, 1);
        assert.equal(filterByYear(memories, 2026).length, 2);
        assert.equal(filterByYear(memories, null).length, 3);
    });

    it("lists the years that have memories, newest first", () => {
        assert.deepEqual(getAvailableYears(memories), [2026, 2025]);
    });
});

describe("calculateStats", () => {
    it("limits every statistic to the chosen year but lists all years", () => {
        const memories = [
            memory({ created_at: new Date(2025, 5, 1, 12), cycle_id: "old", song_title: "Old", mood: "💙 Calm", vibe_count: 5, vibe_counts: { wow: 5 } }),
            memory({ created_at: new Date(2026, 5, 1, 12), cycle_id: "new", song_title: "New", mood: "😊 Happy", vibe_count: 1, vibe_counts: { love: 1 } })
        ];

        const stats = calculateStats(memories, { year: 2026 });

        assert.equal(stats.year, 2026);
        assert.deepEqual(stats.availableYears, [2026, 2025]);
        assert.equal(stats.totals.memories, 1);
        assert.equal(stats.totals.vibesReceived, 1);
        assert.deepEqual(stats.vibesReceived, [{ vibe: "love", count: 1 }]);
        assert.deepEqual(stats.topSongs.map(({ title }) => title), ["New"]);
        assert.deepEqual(stats.moods, [{ mood: "happy", count: 1 }]);
        assert.equal(stats.activity.byMonth.length, 12);
        assert.equal(stats.longestStreak, 1);
    });

    it("returns empty statistics for a new user", () => {
        assert.deepEqual(calculateStats([]), {
            year: null,
            availableYears: [],
            totals: { memories: 0, vibesReceived: 0, commentsReceived: 0, cyclesPosted: 0 },
            longestStreak: 0,
            topSongs: [],
            topArtists: [],
            moods: [],
            vibesReceived: [],
            activity: {
                byMonth: [],
                byHour: Array.from({ length: 24 }, (_, hour) => ({ hour, count: 0 }))
            },
            averageMinutesToFirstPost: null
        });
    });
});

describe("getVibesReceived", () => {
    it("adds up each vibe across memories, most given first, ties in tray order", () => {
        const received = getVibesReceived([
            memory({ vibe_counts: { wow: 1, love: 2 } }),
            memory({ vibe_counts: { wow: 1, omg: "3" } }),
            memory({ vibe_counts: { nope: 9, dying: 0 } })
        ]);

        assert.deepEqual(received, [
            { vibe: "omg", count: 3 },
            { vibe: "love", count: 2 },
            { vibe: "wow", count: 2 }
        ]);
    });

    it("is empty without vibes", () => {
        assert.deepEqual(getVibesReceived([memory(), memory({ vibe_counts: undefined })]), []);
    });
});

describe("attachVibeCounts", () => {
    it("gives each memory its vibe counts, and {} without vibes", () => {
        const memories = attachVibeCounts(
            [{ id: 1 }, { id: "2" }],
            [
                { memory_id: "1", vibe: "love", count: "2" },
                { memory_id: 1, vibe: "wow", count: 1 }
            ]
        );

        assert.deepEqual(memories, [
            { id: 1, vibe_counts: { love: 2, wow: 1 } },
            { id: "2", vibe_counts: {} }
        ]);
    });
});
