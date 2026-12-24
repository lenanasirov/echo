// Turns the server's yearly recap (GET /api/users/me/recap, issue #41)
// into the cards of the Sound Journey. The server chooses every value;
// this only decides which cards have something to show and how to word it.

import { getMood } from "./moods.js";
import { pluralize } from "./stats.js";
import { getAuraColors, getVibe } from "./vibes.js";

const MONTH_NAMES = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
];

const PART_OF_DAY_TEXT = {
    morning: { title: "You're a morning poster", hours: "05:00–12:00" },
    afternoon: { title: "You're an afternoon poster", hours: "12:00–17:00" },
    evening: { title: "You're an evening poster", hours: "17:00–22:00" },
    night: { title: "You're a night owl", hours: "22:00–05:00" }
};

/** "2026-10-23T10:41:41.242Z" → "October 23", in local time. */
export function formatDayMonth(isoDate) {
    const date = new Date(isoDate);

    if (Number.isNaN(date.getTime())) {
        return "";
    }

    return `${MONTH_NAMES[date.getMonth()]} ${date.getDate()}`;
}

/** "2026-03" → "M" (the month's initial) or "March". */
export function formatMonthName(month, { initial = false } = {}) {
    const name = MONTH_NAMES[Number(String(month).split("-")[1]) - 1] ?? "";

    return initial ? name.charAt(0) : name;
}

/**
 * A mood's emoji and name, from its ID or an old saved mood such as
 * "😊 Happy". Unknown moods without a leading emoji keep their whole text
 * as the name.
 */
export function splitMood(mood) {
    const { emoji, name } = getMood(mood);

    return { emoji, name };
}

/** The heading and hours of a part of the day. */
export function describePartOfDay(part) {
    return PART_OF_DAY_TEXT[part] ?? null;
}

/** A whole-number percentage, or 0 without a total. */
export function percentOf(count, total) {
    return total > 0 ? Math.round((count / total) * 100) : 0;
}

/**
 * The words for the top-vibe card: the vibe ({ emoji, label, ... }) and
 * how much of the year's vibes it was, e.g. "14 times: 40% of the vibes
 * your Echoes got". Null for an unknown vibe.
 */
export function describeTopVibe({ vibe: vibeId, count, total } = {}) {
    const vibe = getVibe(vibeId);

    if (!vibe) {
        return null;
    }

    if (count >= total) {
        return {
            vibe,
            text: total === 1
                ? "The one vibe your Echoes got"
                : `Every one of the ${total} vibes your Echoes got`
        };
    }

    return {
        vibe,
        text: `${pluralize(count, "time")}: ${percentOf(count, total)}% of the vibes your Echoes got`
    };
}

/**
 * The year whose Sound Journey the Stats tab offers: the year shown, or
 * for "All time" the latest year with memories. Null without memories.
 */
export function getRecapYear(statsYear, availableYears = []) {
    if (statsYear !== null && statsYear !== undefined) {
        return statsYear;
    }

    return availableYears.length > 0 ? Math.max(...availableYears) : null;
}

/**
 * Up to five album covers of a year's top songs, for the Sound Journey
 * banner on large screens. Only from stats that cover that year alone (that
 * year picked, or "All time" when it is the only year); otherwise none, so
 * the banner never shows another year's songs.
 */
export function getJourneyCovers(stats, recapYear, limit = 5) {
    if (!stats || recapYear === null || recapYear === undefined) {
        return [];
    }

    const years = stats.availableYears ?? [];
    const coversThatYear = stats.year === recapYear
        || ((stats.year === null || stats.year === undefined) && years.length === 1 && years[0] === recapYear);

    if (!coversThatYear) {
        return [];
    }

    const seen = new Set();

    return (stats.topSongs ?? [])
        .filter(({ albumArtUrl }) => albumArtUrl && !seen.has(albumArtUrl) && seen.add(albumArtUrl))
        .slice(0, limit);
}

/** The browser storage key for one user's Feed banner of one year. */
export function getFeedBannerKey(userId, year) {
    return `echo-sound-journey:${userId}:${year}`;
}

/**
 * For now, the Feed banner's reveal plays again after every sign-in: this
 * forgets that this user has seen it, for every year. A closed banner
 * stays closed.
 */
export function resetFeedBannerReveal(userId, storage = globalThis.localStorage) {
    if (!storage) {
        return;
    }

    const prefix = getFeedBannerKey(userId, "");
    const keys = Array.from({ length: storage.length }, (_, index) => storage.key(index))
        .filter((key) => key?.startsWith(prefix));

    keys.forEach((key) => {
        try {
            const { revealSeen, ...rest } = JSON.parse(storage.getItem(key)) ?? {};

            if (revealSeen) {
                storage.setItem(key, JSON.stringify(rest));
            }
        } catch {
            storage.removeItem(key);
        }
    });
}

/**
 * Whether the Feed shows a year's Sound Journey banner, and how. `recap`
 * is an entry of GET /api/users/me/recaps; `stored` is what this browser
 * remembers: { revealSeen, dismissed }, where dismissed is "so-far" or
 * "complete".
 *
 * - Only while the server says it is in the Feed (December 1–January 31).
 * - Closing it hides it for that phase. A banner closed while the recap
 *   was "so far" returns once when the year is complete.
 * - The reveal animation plays the first time only.
 */
export function getFeedBannerState(recap, stored) {
    if (!recap?.inFeed) {
        return null;
    }

    const phase = recap.isComplete ? "complete" : "so-far";

    if (stored?.dismissed === phase || stored?.dismissed === "complete") {
        return null;
    }

    return {
        year: recap.year,
        phase,
        reveal: !stored?.revealSeen
    };
}

/** The pictures the cards show, so they can load before their card. */
export function getRecapImageUrls(cards) {
    const urls = cards.flatMap((card) => [
        card.memory?.imageUrl,
        card.memory?.albumArtUrl,
        card.song?.albumArtUrl,
        card.lastMemory?.albumArtUrl,
        card.artist?.imageUrl || card.artist?.albumArtUrl,
        ...(card.covers ?? [])
    ]);

    return [...new Set(urls.filter(Boolean))];
}

/**
 * The cards to show, in order. Cards without data are left out, and a
 * year without memories has no cards at all.
 */
export function buildRecapCards(recap) {
    if (!recap || !recap.totals || recap.totals.memories === 0) {
        return [];
    }

    const cards = [
        { id: "intro", year: recap.year, isComplete: recap.isComplete },
        {
            id: "numbers",
            memories: recap.totals.memories,
            cyclesPosted: recap.totals.cyclesPosted,
            longestStreak: recap.longestStreak
        }
    ];

    if (recap.firstMemory?.title) {
        cards.push({ id: "first-song", memory: recap.firstMemory });
    }

    // Only when an artist is in more than one Echo: one each isn't a
    // highlight.
    if (recap.topArtist?.count >= 2) {
        cards.push({ id: "top-artist", artist: recap.topArtist, memories: recap.totals.memories });
    }

    // Likewise a song in only one Echo isn't the song of the year.
    if (recap.topSong?.count >= 2) {
        cards.push({ id: "top-song", song: recap.topSong });
    }

    if (recap.moodByMonth?.some(({ mood }) => mood)) {
        cards.push({ id: "moods", months: recap.moodByMonth });
    }

    if (recap.topPartOfDay && describePartOfDay(recap.topPartOfDay.part)) {
        cards.push({
            id: "part-of-day",
            part: recap.topPartOfDay.part,
            count: recap.topPartOfDay.count,
            memories: recap.totals.memories
        });
    }

    if (recap.biggestAuraMemory) {
        const memory = recap.biggestAuraMemory;

        cards.push({
            id: "biggest-aura",
            memory,
            // The whole screen behind it: the user's own photo, tinted
            // with the aura's colours. Never the album art: Spotify's
            // artwork may not be blurred or covered.
            backdrop: {
                url: memory.imageUrl || null,
                colors: getAuraColors(memory.vibeCounts).map(({ color }) => color)
            }
        });
    }

    if (recap.topVibe && getVibe(recap.topVibe.vibe)) {
        cards.push({ id: "top-vibe", ...recap.topVibe });
    }

    if (recap.soundtrack?.count > 0) {
        cards.push({
            id: "soundtrack",
            year: recap.year,
            isComplete: recap.isComplete,
            count: recap.soundtrack.count,
            covers: recap.soundtrack.covers ?? []
        });
    }

    cards.push({
        id: "closing",
        year: recap.year,
        isComplete: recap.isComplete,
        lastMemory: recap.lastMemory?.title ? recap.lastMemory : null,
        totals: recap.totals,
        longestStreak: recap.longestStreak
    });

    return cards;
}
