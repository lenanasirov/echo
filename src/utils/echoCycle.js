// Echo cycles are created by the server. These helpers only decide the
// browser's reminder and notification state for the cycle it received.

const MAX_TIMER_DELAY_MS = 2 ** 31 - 1;

// A short pause after a cycle ends before asking the server for the next
// one, so the request doesn't arrive just before the end time.
const ROTATION_GRACE_MS = 2000;

function getRandomReminderTime(startDate = new Date(), random = Math.random) {
    const reminderDate = new Date(startDate);

    // Remind the user a few hours after the cycle starts.
    const minHours = 3;
    const maxHours = 5;

    const randomHours =
        Math.floor(
            random() * (maxHours - minHours + 1)
        ) + minHours;

    reminderDate.setHours(
        reminderDate.getHours() + randomHours
    );

    return reminderDate;
}

/**
 * The browser-only notification state for a cycle from the server, for one
 * user. Keeps the stored state when it belongs to the same cycle; a new
 * cycle is announced the first time the user opens Echo in it, the user's
 * first day included.
 */
function getCycleUIState(storedState, cycle, random = Math.random) {
    if (storedState?.cycleId === cycle.id) {
        return storedState;
    }

    return {
        cycleId: cycle.id,
        notificationSent: false,
        notificationPending: true,
        reminderAt: getRandomReminderTime(
            new Date(cycle.startedAt),
            random
        ).toISOString(),
        reminderSent: false
    };
}

/** How long to wait before asking the server for the next cycle. */
function getDelayUntilCycleEnds(cycle, now = Date.now()) {
    const delay =
        new Date(cycle.endsAt).getTime() - now + ROTATION_GRACE_MS;

    return Math.min(Math.max(delay, ROTATION_GRACE_MS), MAX_TIMER_DELAY_MS);
}

function hasCycleEnded(cycle, now = Date.now()) {
    return Boolean(cycle) && now >= new Date(cycle.endsAt).getTime();
}

export {
    getRandomReminderTime,
    getCycleUIState,
    getDelayUntilCycleEnds,
    hasCycleEnded
};
