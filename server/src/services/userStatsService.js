import { calculateStats } from "./userStatsRules.js";
import { calculateRecap, getRecapRelease, listRecaps } from "./recapRules.js";
import { getEffectiveStreak } from "./streakRules.js";

function createStatusError(message, status, code) {
    const error = new Error(message);
    error.status = status;
    error.code = code;
    return error;
}

/**
 * Reads the optional `year` query value: null for all time, or a
 * four-digit year. Anything else is rejected with 400 invalid_year.
 */
export function parseYear(value) {
    if (value === undefined || value === null || value === "") {
        return null;
    }

    if (typeof value !== "string" || !/^\d{4}$/.test(value)) {
        throw createStatusError("Year must be a four-digit year.", 400, "invalid_year");
    }

    return Number(value);
}

/** Reads a `year` query value that must be given: a four-digit year. */
export function parseRequiredYear(value) {
    const year = parseYear(value);

    if (year === null) {
        throw createStatusError("Year is required.", 400, "invalid_year");
    }

    return year;
}

export function createUserStatsService({ repository, echoCycleService, now = () => new Date() }) {
    if (!repository || !echoCycleService) {
        throw new Error("A stats repository and an echo cycle service are required.");
    }

    return {
        /** The signed-in user's own statistics, for one year or all time. */
        async getStats(userId, { year: yearValue } = {}) {
            const year = parseYear(yearValue);

            const [memories, streakRow, currentCycle] = await Promise.all([
                repository.findMemories(userId),
                repository.findStreak(userId),
                echoCycleService.getCurrentCycle()
            ]);

            const { longestStreak, ...stats } = calculateStats(memories, { year });

            return {
                ...stats,
                streaks: {
                    // The streak as of now, whichever year is shown.
                    current: getEffectiveStreak(streakRow, currentCycle),
                    longest: longestStreak
                }
            };
        },

        /**
         * The signed-in user's Sound Journey for one calendar year (#41).
         * Before December 1 of that year it isn't released yet: 403.
         */
        async getRecap(userId, { year: yearValue } = {}) {
            const year = parseRequiredYear(yearValue);
            const currentTime = now();

            if (!getRecapRelease(year, currentTime).released) {
                throw createStatusError(
                    `Your ${year} Sound Journey unlocks on December 1, ${year}.`,
                    403,
                    "recap_not_ready"
                );
            }

            const memories = await repository.findMemories(userId);

            return calculateRecap(memories, { year, now: currentTime });
        },

        /** Every year with memories, and when its recap is available. */
        async listRecaps(userId) {
            const memories = await repository.findMemories(userId);

            return listRecaps(memories, now());
        }
    };
}
