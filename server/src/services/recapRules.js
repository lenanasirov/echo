// The yearly Sound Journey recap (issue #41).
//
// Built on the statistics rules from #37, so "same song", artists, streaks
// and the time zone mean the same thing in both. Takes memory rows as
// returned by userStatsRepository, oldest first.

import {
    filterByYear,
    getAvailableYears,
    getLongestStreak,
    getMoods,
    getTopArtists,
    getTopSongs,
    getTotals,
    getVibesReceived
} from "./userStatsRules.js";
import { toMoodId } from "./moodRules.js";

/**
 * When a year's recap is available, in the server's time zone:
 * - released from December 1 of that year, and available from then on;
 * - complete once the year has ended (until then it is "so far");
 * - shown in the Feed from December 1 to January 31 of the next year.
 */
export function getRecapRelease(year, now = new Date()) {
    const releasesAt = new Date(year, 11, 1);
    const leavesFeedAt = new Date(year + 1, 1, 1);
    const released = now >= releasesAt;

    return {
        year,
        releasesAt: releasesAt.toISOString(),
        released,
        isComplete: year < now.getFullYear(),
        inFeed: released && now < leavesFeedAt
    };
}

/** The release of every year that has memories, newest first. */
export function listRecaps(memories, now = new Date()) {
    return getAvailableYears(memories).map((year) => getRecapRelease(year, now));
}

/** Parts of the day, by starting hour, in the server's time zone. */
export const PARTS_OF_DAY = [
    { part: "morning", from: 5, to: 12 },
    { part: "afternoon", from: 12, to: 17 },
    { part: "evening", from: 17, to: 22 },
    { part: "night", from: 22, to: 5 }
];

function clean(value) {
    return typeof value === "string" ? value.trim() : "";
}

/** The part of the day an hour (0–23) belongs to. */
export function getPartOfDay(hour) {
    if (hour >= 5 && hour < 12) {
        return "morning";
    }

    if (hour >= 12 && hour < 17) {
        return "afternoon";
    }

    if (hour >= 17 && hour < 22) {
        return "evening";
    }

    return "night";
}

/**
 * Memories in each part of the day, in PARTS_OF_DAY order, and the part
 * with the most. Ties go to the part of the most recent memory among them.
 */
export function getPartsOfDay(memories) {
    const counts = new Map(PARTS_OF_DAY.map(({ part }) => [part, { count: 0, latestIndex: -1 }]));

    memories.forEach((memory, index) => {
        const entry = counts.get(getPartOfDay(new Date(memory.created_at).getHours()));

        entry.count += 1;
        entry.latestIndex = index;
    });

    const parts = PARTS_OF_DAY.map(({ part }) => ({ part, count: counts.get(part).count }));
    const top = [...counts.entries()]
        .filter(([, entry]) => entry.count > 0)
        .sort(([, a], [, b]) => b.count - a.count || b.latestIndex - a.latestIndex)[0];

    return {
        parts,
        top: top ? { part: top[0], count: top[1].count } : null
    };
}

/**
 * Each month of `year` with its most common mood. Ties go to the mood
 * used most recently; months without a mood have mood null.
 */
export function getMoodByMonth(memories, year) {
    return Array.from({ length: 12 }, (_, monthIndex) => {
        const inMonth = memories.filter((memory) => {
            const date = new Date(memory.created_at);
            return date.getFullYear() === year && date.getMonth() === monthIndex;
        });
        const [top] = getMoods(inMonth);

        return {
            month: `${year}-${String(monthIndex + 1).padStart(2, "0")}`,
            mood: top?.mood ?? null,
            count: top?.count ?? 0
        };
    });
}

/** The fields of one memory that the recap shows. */
export function presentRecapMemory(memory) {
    if (!memory) {
        return null;
    }

    return {
        id: memory.id,
        createdAt: new Date(memory.created_at).toISOString(),
        title: clean(memory.song_title) || null,
        artist: clean(memory.song_artist) || null,
        albumArtUrl: memory.song_album_art_url || null,
        spotifyTrackId: clean(memory.spotify_track_id) || null,
        mood: toMoodId(memory.mood),
        // Handwritten on its print, as in the profile album.
        caption: clean(memory.caption) || null,
        imageUrl: memory.image_url || null,
        // The selfie taken with the photo; never without a photo.
        selfieUrl: (memory.image_url && memory.selfie_url) || null,
        vibes: Number(memory.vibe_count) || 0,
        // For its aura: how many of each vibe, most given first.
        vibeCounts: Object.fromEntries(getVibesReceived([memory]).map(({ vibe, count }) => [vibe, count]))
    };
}

/**
 * The memory with the biggest aura: the most vibes, ties going to the
 * most recent. Null when no memory has a vibe.
 */
export function getBiggestAuraMemory(memories) {
    let best = null;

    memories.forEach((memory) => {
        const vibes = Number(memory.vibe_count) || 0;

        if (vibes > 0 && (!best || vibes >= (Number(best.vibe_count) || 0))) {
            best = memory;
        }
    });

    return presentRecapMemory(best);
}

/**
 * The vibe friends gave most across the memories: { vibe, count, total },
 * where total is all vibes received. Ties go in tray order. Null without
 * vibes.
 */
export function getTopVibeReceived(memories) {
    const received = getVibesReceived(memories);

    if (received.length === 0) {
        return null;
    }

    return {
        ...received[0],
        total: received.reduce((sum, entry) => sum + entry.count, 0)
    };
}

// A Spotify track ID: 22 letters and digits. Anything else is left out,
// so a playlist only ever gets well-formed spotify:track: URIs.
const SPOTIFY_TRACK_ID = /^[A-Za-z0-9]{22}$/;

/**
 * The Spotify track IDs of `year`'s memories, in the order they were
 * shared, each once (a song shared again keeps its first place). Songs
 * typed by hand have no track, so they are left out.
 */
export function getRecapTrackIds(allMemories, year) {
    const ids = filterByYear(allMemories, year)
        .map((memory) => (typeof memory.spotify_track_id === "string" ? memory.spotify_track_id.trim() : ""))
        .filter((id) => SPOTIFY_TRACK_ID.test(id));

    return [...new Set(ids)];
}

/**
 * What a playlist of `year` would hold, for the soundtrack card:
 * { count, covers }, where covers are up to four different album covers
 * of its songs, in the order the songs were first shared.
 */
export function getRecapSoundtrack(allMemories, year) {
    const seen = new Set();
    const covers = [];

    filterByYear(allMemories, year).forEach((memory) => {
        const id = typeof memory.spotify_track_id === "string" ? memory.spotify_track_id.trim() : "";

        if (!SPOTIFY_TRACK_ID.test(id) || seen.has(id)) {
            return;
        }

        seen.add(id);

        const cover = memory.song_album_art_url;

        if (covers.length < 4 && typeof cover === "string" && cover.startsWith("https://") && !covers.includes(cover)) {
            covers.push(cover);
        }
    });

    return { count: seen.size, covers };
}

/** The recap of one calendar year. `now` decides whether the year has ended. */
export function calculateRecap(allMemories, { year, now = new Date() }) {
    const memories = filterByYear(allMemories, year);
    const [topSong = null] = getTopSongs(memories, 1);
    const [topArtist = null] = getTopArtists(memories, 1);
    const partsOfDay = getPartsOfDay(memories);

    return {
        year,
        isComplete: year < now.getFullYear(),
        totals: getTotals(memories),
        longestStreak: getLongestStreak(memories),
        topSong,
        topArtist,
        firstMemory: presentRecapMemory(memories[0]),
        lastMemory: presentRecapMemory(memories.at(-1)),
        moodByMonth: getMoodByMonth(memories, year),
        partsOfDay: partsOfDay.parts,
        topPartOfDay: partsOfDay.top,
        biggestAuraMemory: getBiggestAuraMemory(memories),
        topVibe: getTopVibeReceived(memories),
        // What a playlist of the year would hold.
        soundtrack: getRecapSoundtrack(memories, year)
    };
}
