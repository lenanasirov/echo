import { calculateStats } from "./userStatsRules.js";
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

export function createUserStatsService({ repository, echoCycleService }) {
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
        }
    };
}
