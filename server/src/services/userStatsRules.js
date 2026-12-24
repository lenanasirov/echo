// Statistics over one user's own memories (issue #37).
//
// Every function takes memory rows as returned by userStatsRepository,
// oldest first. Dates, months and hours use the server's time zone, the
// same as cycle end times.

import { toMoodId } from "./moodRules.js";
import { EXTRA_VIBES, VIBES } from "./vibeRules.js";

export const TOP_LIMIT = 5;

function clean(value) {
    return typeof value === "string" ? value.trim() : "";
}

function toTime(value) {
    return value instanceof Date ? value.getTime() : new Date(value).getTime();
}

function monthKey(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

/** The memories created in `year`, or all of them when year is null. */
export function filterByYear(memories, year) {
    if (year === null || year === undefined) {
        return memories;
    }

    return memories.filter((memory) => new Date(memory.created_at).getFullYear() === year);
}

/** The years that have memories, newest first. */
export function getAvailableYears(memories) {
    const years = new Set(memories.map((memory) => new Date(memory.created_at).getFullYear()));

    return [...years].sort((a, b) => b - a);
}

/**
 * Identifies a song: the Spotify track when there is one, otherwise the
 * typed title and artist, ignoring case and surrounding spaces. Memories
 * without a song have no key.
 */
export function getSongKey(memory) {
    const trackId = clean(memory.spotify_track_id);

    if (trackId) {
        return `spotify:${trackId}`;
    }

    const title = clean(memory.song_title).toLowerCase();

    if (!title) {
        return null;
    }

    return `text:${title}\n${clean(memory.song_artist).toLowerCase()}`;
}

// Counts memories by key. Ties go to the one posted most recently, and each
// entry shows the most recent memory's spelling.
function rankBy(memories, getKey, present, limit) {
    const groups = new Map();

    memories.forEach((memory, index) => {
        const key = getKey(memory);

        if (!key) {
            return;
        }

        const group = groups.get(key) ?? { count: 0 };

        group.count += 1;
        group.latest = memory;
        group.latestIndex = index;
        groups.set(key, group);
    });

    return [...groups.values()]
        .sort((a, b) => b.count - a.count || b.latestIndex - a.latestIndex)
        .slice(0, limit)
        .map((group) => ({ ...present(group.latest), count: group.count }));
}

export function getTopSongs(memories, limit = TOP_LIMIT) {
    return rankBy(memories, getSongKey, (memory) => ({
        title: clean(memory.song_title),
        artist: clean(memory.song_artist) || null,
        albumArtUrl: memory.song_album_art_url || null,
        spotifyTrackId: clean(memory.spotify_track_id) || null
    }), limit);
}

/** Artists as saved, ignoring case; "A, B" counts as one artist entry. */
/**
 * Well-known artists with a comma in their name, kept whole when a song's
 * artists are split. It can't list everyone: saving each artist on their
 * own when a song is chosen would make it unneeded.
 */
export const ARTISTS_WITH_COMMAS = [
    "Tyler, The Creator",
    "Earth, Wind & Fire",
    "Crosby, Stills & Nash",
    "Crosby, Stills, Nash & Young",
    "Emerson, Lake & Palmer",
    "Peter, Paul and Mary",
    "Blood, Sweat & Tears",
    "Lambert, Hendricks & Ross",
    "Now, Now"
];

// Each as its lowercase parts, the ones with the most parts first, so
// "Crosby, Stills, Nash & Young" wins over "Crosby, Stills & Nash".
const KNOWN_PARTS = ARTISTS_WITH_COMMAS
    .map((name) => name.toLowerCase().split(/\s*,\s*/))
    .sort((a, b) => b.length - a.length);

/**
 * A song's artists, each once: Echo saves them as one text joined with
 * ", " (as Spotify search gives them), so "KAROL G, Judeline" is two.
 * Names in ARTISTS_WITH_COMMAS stay whole.
 */
export function splitArtists(value) {
    const parts = clean(value).split(/\s*,\s*/).filter(Boolean);
    const names = [];

    for (let index = 0; index < parts.length;) {
        const known = KNOWN_PARTS.find((known) =>
            known.every((part, offset) => parts[index + offset]?.toLowerCase() === part));
        const length = known ? known.length : 1;

        names.push(parts.slice(index, index + length).join(", "));
        index += length;
    }

    const seen = new Set();

    return names.filter((name) => {
        const key = name.toLowerCase();

        if (seen.has(key)) {
            return false;
        }

        seen.add(key);
        return true;
    });
}

/**
 * The artists in the most memories, each credited artist counted on
 * their own, so a feature counts too. Ties go to the most recent. Each
 * comes with the latest memory's Spotify track and album art, so their
 * photo and a cover can be found.
 */
export function getTopArtists(memories, limit = TOP_LIMIT) {
    const groups = new Map();

    memories.forEach((memory, index) => {
        splitArtists(memory.song_artist).forEach((name) => {
            const key = name.toLowerCase();
            const group = groups.get(key) ?? { count: 0 };

            group.count += 1;
            group.name = name;
            group.latest = memory;
            group.latestIndex = index;
            groups.set(key, group);
        });
    });

    return [...groups.values()]
        .sort((a, b) => b.count - a.count || b.latestIndex - a.latestIndex)
        .slice(0, limit)
        .map((group) => ({
            artist: group.name,
            count: group.count,
            spotifyTrackId: clean(group.latest.spotify_track_id) || null,
            albumArtUrl: group.latest.song_album_art_url || null
        }));
}

/** Every mood used, most used first. */
export function getMoods(memories) {
    return rankBy(
        memories,
        (memory) => toMoodId(memory.mood),
        (memory) => ({ mood: toMoodId(memory.mood) }),
        Infinity
    );
}

export function getTotals(memories) {
    return {
        memories: memories.length,
        vibesReceived: memories.reduce((sum, memory) => sum + (Number(memory.vibe_count) || 0), 0),
        commentsReceived: memories.reduce((sum, memory) => sum + (Number(memory.comment_count) || 0), 0),
        cyclesPosted: new Set(memories.map((memory) => String(memory.cycle_id))).size
    };
}

// Vibes in tray order: regular first, then extra. Ties are listed in it.
const VIBE_ORDER = new Map([...VIBES, ...EXTRA_VIBES].map((vibe, index) => [vibe.id, index]));

/**
 * Every vibe friends gave the memories, most given first (ties in tray
 * order), as [{ vibe, count }]. Unknown vibe IDs are left out.
 */
export function getVibesReceived(memories) {
    const totals = new Map();

    memories.forEach((memory) => {
        Object.entries(memory.vibe_counts ?? {}).forEach(([vibe, count]) => {
            if (VIBE_ORDER.has(vibe) && Number(count) > 0) {
                totals.set(vibe, (totals.get(vibe) ?? 0) + Number(count));
            }
        });
    });

    return [...totals.entries()]
        .map(([vibe, count]) => ({ vibe, count }))
        .sort((a, b) => b.count - a.count || VIBE_ORDER.get(a.vibe) - VIBE_ORDER.get(b.vibe));
}

/**
 * The longest run of consecutive cycles with a post, following the cycle
 * chain (previous_cycle_id): the same rule as the current streak.
 */
export function getLongestStreak(memories) {
    const cycles = new Map();

    memories.forEach((memory) => {
        if (memory.cycle_id === null || memory.cycle_id === undefined) {
            return;
        }

        const id = String(memory.cycle_id);

        if (!cycles.has(id)) {
            cycles.set(id, {
                previousId: memory.cycle_previous_cycle_id == null
                    ? null
                    : String(memory.cycle_previous_cycle_id),
                startedAt: toTime(memory.cycle_started_at)
            });
        }
    });

    const runs = new Map();
    let longest = 0;

    [...cycles.entries()]
        .sort(([, a], [, b]) => a.startedAt - b.startedAt)
        .forEach(([id, cycle]) => {
            const run = (runs.get(cycle.previousId) ?? 0) + 1;

            runs.set(id, run);
            longest = Math.max(longest, run);
        });

    return longest;
}

/**
 * Memories per month, with empty months included: every month of `year`,
 * or from the first to the last memory for all time.
 */
export function getMonthlyActivity(memories, year = null) {
    const counts = new Map();

    memories.forEach((memory) => {
        const key = monthKey(new Date(memory.created_at));
        counts.set(key, (counts.get(key) ?? 0) + 1);
    });

    let start;
    let end;

    if (year !== null && year !== undefined) {
        start = new Date(year, 0, 1);
        end = new Date(year, 11, 1);
    } else if (memories.length > 0) {
        const times = memories.map((memory) => toTime(memory.created_at));
        const first = new Date(Math.min(...times));
        const last = new Date(Math.max(...times));

        start = new Date(first.getFullYear(), first.getMonth(), 1);
        end = new Date(last.getFullYear(), last.getMonth(), 1);
    } else {
        return [];
    }

    const months = [];

    for (let date = start; date <= end; date = new Date(date.getFullYear(), date.getMonth() + 1, 1)) {
        const key = monthKey(date);
        months.push({ month: key, count: counts.get(key) ?? 0 });
    }

    return months;
}

/** Memories per hour of the day, 0 to 23. */
export function getHourlyActivity(memories) {
    const hours = Array.from({ length: 24 }, (_, hour) => ({ hour, count: 0 }));

    memories.forEach((memory) => {
        hours[new Date(memory.created_at).getHours()].count += 1;
    });

    return hours;
}

/**
 * The average time from a cycle opening to the user's first post in it,
 * in whole minutes, or null without posts.
 */
export function getAverageMinutesToFirstPost(memories) {
    const firstPosts = new Map();

    memories.forEach((memory) => {
        if (memory.cycle_started_at === null || memory.cycle_started_at === undefined) {
            return;
        }

        const id = String(memory.cycle_id);
        const delay = toTime(memory.created_at) - toTime(memory.cycle_started_at);

        if (!Number.isFinite(delay) || delay < 0) {
            return;
        }

        firstPosts.set(id, Math.min(firstPosts.get(id) ?? Infinity, delay));
    });

    if (firstPosts.size === 0) {
        return null;
    }

    const total = [...firstPosts.values()].reduce((sum, delay) => sum + delay, 0);

    return Math.round(total / firstPosts.size / 60000);
}

/** All statistics for the memories of one year, or all time. */
export function calculateStats(allMemories, { year = null } = {}) {
    const memories = filterByYear(allMemories, year);

    return {
        year,
        availableYears: getAvailableYears(allMemories),
        totals: getTotals(memories),
        longestStreak: getLongestStreak(memories),
        topSongs: getTopSongs(memories),
        topArtists: getTopArtists(memories),
        moods: getMoods(memories),
        vibesReceived: getVibesReceived(memories),
        activity: {
            byMonth: getMonthlyActivity(memories, year),
            byHour: getHourlyActivity(memories)
        },
        averageMinutesToFirstPost: getAverageMinutesToFirstPost(memories)
    };
}
