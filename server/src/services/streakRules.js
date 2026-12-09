// Streak rules. The server is the only writer of users.streak and
// users.last_streak_cycle_id (issue #32).
//
// - Posting in a cycle that already counts for the streak changes nothing.
// - Posting in the cycle right after the last streak cycle adds one.
// - Any other post starts a new streak of 1.
// - A streak whose last cycle is neither the current nor the previous
//   cycle has been missed and reads as 0. Nothing is written until the
//   user posts again.

function sameId(a, b) {
    return a !== null && a !== undefined && String(a) === String(b);
}

/** The stored streak after the user posts a memory in `cycle`. */
export function applyPostToStreak(user, cycle) {
    const currentStreak = Number(user?.streak) || 0;
    const lastCycleId = user?.last_streak_cycle_id ?? null;

    if (sameId(lastCycleId, cycle.id)) {
        return {
            streak: Math.max(currentStreak, 1),
            last_streak_cycle_id: cycle.id
        };
    }

    const continues =
        currentStreak > 0 && sameId(lastCycleId, cycle.previous_cycle_id);

    return {
        streak: continues ? currentStreak + 1 : 1,
        last_streak_cycle_id: cycle.id
    };
}

/** The streak to show: 0 once a cycle has been missed. */
export function getEffectiveStreak(user, currentCycle) {
    const streak = Number(user?.streak) || 0;
    const lastCycleId = user?.last_streak_cycle_id ?? null;

    if (streak === 0 || !currentCycle) {
        return streak;
    }

    const stillActive =
        sameId(lastCycleId, currentCycle.id) ||
        sameId(lastCycleId, currentCycle.previous_cycle_id);

    return stillActive ? streak : 0;
}

/** A user row with its streak replaced by the effective streak. */
export function withEffectiveStreak(user, currentCycle) {
    if (!user) {
        return user;
    }

    return {
        ...user,
        streak: getEffectiveStreak(user, currentCycle)
    };
}
