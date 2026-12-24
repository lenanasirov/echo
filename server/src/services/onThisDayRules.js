// On This Day: one of the user's own Echoes from today's date in an
// earlier year, or, until there is one, from today's day of the month in
// an earlier month. Dates are calendar days in the user's time zone.

import { presentRecapMemory } from "./recapRules.js";

const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * A "YYYY-MM-DD" string as { year, month, day }, or null when it isn't
 * a real calendar date (2026-02-30, 2026-13-01, ...).
 */
export function parseDate(value) {
    const match = typeof value === "string" ? DATE.exec(value) : null;

    if (!match) {
        return null;
    }

    const [year, month, day] = match.slice(1).map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));

    if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
        return null;
    }

    return { year, month, day };
}

/** True for an IANA time zone name the server knows, such as "Asia/Jerusalem". */
export function isTimeZone(value) {
    if (typeof value !== "string" || value.length === 0 || value.length > 64) {
        return false;
    }

    try {
        new Intl.DateTimeFormat("en-US", { timeZone: value });
        return true;
    } catch {
        return false;
    }
}

/** The calendar day of `time` in `timeZone`, as { year, month, day }. */
export function getLocalDate(time, timeZone) {
    const parts = new Intl.DateTimeFormat("en-US", {
        timeZone,
        year: "numeric",
        month: "numeric",
        day: "numeric"
    }).formatToParts(new Date(time));
    const part = (type) => Number(parts.find((item) => item.type === type).value);

    return { year: part("year"), month: part("month"), day: part("day") };
}

const isLeapYear = (year) => (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;

/**
 * Whether an Echo from `day` belongs to `today`'s date in an earlier year.
 * An Echo from February 29 comes back on February 28 in other years.
 */
function isSameDayOfYear(day, today) {
    if (day.month === today.month && day.day === today.day) {
        return true;
    }

    return day.month === 2 && day.day === 29
        && today.month === 2 && today.day === 28 && !isLeapYear(today.year);
}

/**
 * The Echo to bring back on `date` (a { year, month, day } in `timeZone`):
 * { memory, yearsAgo, monthsAgo }, with one of yearsAgo and monthsAgo set,
 * or null when there is none. An earlier year wins over an earlier month;
 * among those, the longest ago, then the first one posted that day.
 * `memories` are rows as the stats repository reads them.
 */
export function findOnThisDay(memories, { date, timeZone }) {
    const today = date;
    let best = null;

    for (const memory of memories) {
        const day = getLocalDate(memory.created_at, timeZone);
        const monthsAgo = (today.year - day.year) * 12 + (today.month - day.month);
        let match = null;

        if (day.year < today.year && isSameDayOfYear(day, today)) {
            match = { yearsAgo: today.year - day.year, monthsAgo: null, rank: 1000 + (today.year - day.year) };
        } else if (monthsAgo > 0 && monthsAgo < 12 && day.day === today.day) {
            match = { yearsAgo: null, monthsAgo, rank: monthsAgo };
        }

        if (!match) {
            continue;
        }

        const time = new Date(memory.created_at).getTime();

        if (!best || match.rank > best.rank || (match.rank === best.rank && time < best.time)) {
            best = { ...match, time, memory };
        }
    }

    if (!best) {
        return null;
    }

    return {
        memory: presentRecapMemory(best.memory),
        yearsAgo: best.yearsAgo,
        monthsAgo: best.monthsAgo
    };
}
