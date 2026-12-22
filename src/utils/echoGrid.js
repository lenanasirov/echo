// The Echoes grid on a profile (issue #50): Echoes grouped by the month
// they were posted, newest first, in the viewer's time zone.

const MONTH_FORMAT = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" });
const DAY_FORMAT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });
const LONG_DAY_FORMAT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" });

function toDate(value) {
    // new Date(null) is 1970, so a missing date must be checked first.
    if (value === null || value === undefined || value === "") {
        return null;
    }

    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * [{ key: "2026-12", label: "December 2026", echoes }], newest month
 * first and newest Echo first within each. Echoes without a valid date
 * go last, under "Undated".
 */
export function groupEchoesByMonth(echoes = []) {
    const groups = new Map();

    const sorted = [...echoes].sort((a, b) =>
        (toDate(b.createdAt)?.getTime() ?? -Infinity) - (toDate(a.createdAt)?.getTime() ?? -Infinity)
    );

    for (const echo of sorted) {
        const date = toDate(echo.createdAt);
        const key = date
            ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`
            : "undated";

        if (!groups.has(key)) {
            groups.set(key, {
                key,
                label: date ? MONTH_FORMAT.format(date) : "Undated",
                echoes: []
            });
        }

        groups.get(key).echoes.push(echo);
    }

    return [...groups.values()];
}

/** "12 Dec" for a tile, or "" without a date. */
export function formatEchoDay(value) {
    const date = toDate(value);
    return date ? DAY_FORMAT.format(date) : "";
}

/** "Echo from 12 December 2026: Enchanted by Taylor Swift", for links. */
export function describeEcho(echo) {
    const date = toDate(echo.createdAt);
    const when = date ? `Echo from ${LONG_DAY_FORMAT.format(date)}` : "Echo";
    const song = echo.song?.title
        ? `${echo.song.title}${echo.song.artist ? ` by ${echo.song.artist}` : ""}`
        : null;

    return song ? `${when}: ${song}` : when;
}

/**
 * How far an Echo's Polaroid leans in the album, in degrees: between 1
 * and 2.5 either way, never straight, and always the same for the same
 * Echo.
 */
export function getEchoTilt(id) {
    const text = String(id ?? "");
    let hash = 0;

    for (const char of text) {
        hash = (hash * 31 + char.charCodeAt(0)) % 1000003;
    }

    const size = 1 + (hash % 16) / 10;
    return hash % 2 === 0 ? size : -size;
}
