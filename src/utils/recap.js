// Turns the server's yearly recap (GET /api/users/me/recap, issue #41)
// into the cards of the Sound Journey. The server chooses every value;
// this only decides which cards have something to show and how to word it.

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
 * Splits a mood such as "😊 Happy" into its emoji and its name. Moods
 * without a leading emoji keep their whole text as the name.
 */
export function splitMood(mood) {
    const text = typeof mood === "string" ? mood.trim() : "";
    const match = text.match(/^(\S+)\s+(.+)$/u);

    if (match && !/[\p{L}\p{N}]/u.test(match[1])) {
        return { emoji: match[1], name: match[2] };
    }

    return { emoji: null, name: text };
}

/** The heading and hours of a part of the day. */
export function describePartOfDay(part) {
    return PART_OF_DAY_TEXT[part] ?? null;
}

/** A whole-number percentage, or 0 without a total. */
export function percentOf(count, total) {
    return total > 0 ? Math.round((count / total) * 100) : 0;
}

/** The pictures the cards show, so they can load before their card. */
export function getRecapImageUrls(cards) {
    const urls = cards.flatMap((card) => [
        card.memory?.imageUrl,
        card.memory?.albumArtUrl,
        card.song?.albumArtUrl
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

    if (recap.topArtist) {
        cards.push({ id: "top-artist", artist: recap.topArtist, memories: recap.totals.memories });
    }

    if (recap.topSong) {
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

    if (recap.mostLikedMemory) {
        cards.push({ id: "most-loved", memory: recap.mostLikedMemory });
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
