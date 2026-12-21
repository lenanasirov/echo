// The Today panel beside the Feed on a computer, and the Today strip
// above it on smaller screens: who has posted in the
// current Echo cycle. It never shows when the cycle ends, since that is
// when the next Echo arrives and users shouldn't know it in advance.

/**
 * The user's friends, each with whether they've posted in this cycle and
 * the mood and id of their latest Echo. Friends who posted come first; within
 * each group, by name. memories are this cycle's, newest first.
 */
export function getFriendsToday(friends, memories) {
    const latestByUser = new Map();

    memories.forEach((memory) => {
        const userId = memory.user?.id;

        if (userId !== undefined && !latestByUser.has(userId)) {
            latestByUser.set(userId, memory);
        }
    });

    return friends
        .map((friend) => {
            const memory = latestByUser.get(friend.id);
            return { friend, posted: Boolean(memory), mood: memory?.mood ?? null, memoryId: memory?.id ?? null };
        })
        .sort((a, b) => (
            Number(b.posted) - Number(a.posted)
            || (a.friend.name ?? "").localeCompare(b.friend.name ?? "")
        ));
}

/** Whether the user has posted in this cycle. */
export function hasPostedToday(user, cycle, memories) {
    if (!user || !cycle) {
        return false;
    }

    return user.lastStreakCycleId === cycle.id
        || memories.some((memory) => memory.user?.id === user.id);
}

// Below this many friends, the panel also suggests people to add.
export const FEW_FRIENDS = 5;
export const WEEK = 7;

/** The streak line under the week bar. */
export function getStreakHint(streak, posted) {
    if (streak <= 0) {
        return "Post today to start a streak.";
    }

    if (!posted) {
        return "Post today to keep it going.";
    }

    if (streak >= WEEK) {
        return "A full week or more. Keep going!";
    }

    const left = WEEK - streak;
    return `${left} more ${left === 1 ? "day" : "days"} to a full week.`;
}
