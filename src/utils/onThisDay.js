// On This Day on the Feed: which day it is for the user, how to say how
// long ago an Echo was, and hiding the card until tomorrow.

const pad = (value) => String(value).padStart(2, "0");

/** The user's calendar day, as "YYYY-MM-DD" in their own time zone. */
export function getLocalDateKey(now = new Date()) {
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** The browser's IANA time zone, such as "Asia/Jerusalem", or null. */
export function getTimeZone() {
    try {
        return Intl.DateTimeFormat().resolvedOptions().timeZone || null;
    } catch {
        return null;
    }
}

/** "1 year ago today", "3 months ago today", or "" for neither. */
export function describeOnThisDay({ yearsAgo, monthsAgo } = {}) {
    if (yearsAgo > 0) {
        return yearsAgo === 1 ? "1 year ago today" : `${yearsAgo} years ago today`;
    }

    if (monthsAgo > 0) {
        return monthsAgo === 1 ? "1 month ago today" : `${monthsAgo} months ago today`;
    }

    return "";
}

/** Where the day the user hid the card is kept, per user. */
export function getOnThisDayKey(userId) {
    return `echo.onThisDay.hidden.${userId}`;
}

/** Whether the user hid the card on `dateKey` (it shows again tomorrow). */
export function isOnThisDayHidden(userId, dateKey, storage = globalThis.localStorage) {
    try {
        return storage?.getItem(getOnThisDayKey(userId)) === dateKey;
    } catch {
        return false;
    }
}

/** Hides the card for the rest of `dateKey`. */
export function hideOnThisDay(userId, dateKey, storage = globalThis.localStorage) {
    try {
        storage?.setItem(getOnThisDayKey(userId), dateKey);
    } catch {
        // Private mode or full storage: it stays hidden until the page reloads.
    }
}

const FULL_DATE = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

/** "Friday, 23 October 2026", or "" for a missing or invalid date. */
export function formatOnThisDayDate(value) {
    const date = value ? new Date(value) : null;

    return date && !Number.isNaN(date.getTime()) ? FULL_DATE.format(date) : "";
}
