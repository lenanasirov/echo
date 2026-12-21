import { test } from "node:test";
import assert from "node:assert/strict";

import { getFriendsToday, getStreakHint, hasPostedToday } from "./todayPanel.js";

const friends = [
    { id: 2, name: "Noa" },
    { id: 3, name: "Avi" },
    { id: 4, name: "Maya" },
    { id: 5, name: "Dana" }
];

test("friends who posted come first, then by name, with their latest mood", () => {
    const memories = [
        { id: 10, user: { id: 4 }, mood: "grateful" },
        { id: 9, user: { id: 2 }, mood: "calm", locked: true },
        { id: 8, user: { id: 4 }, mood: "sad" },
        { id: 7, user: { id: 1 }, mood: "happy" }
    ];

    assert.deepEqual(
        getFriendsToday(friends, memories).map(({ friend, posted, mood }) => [friend.name, posted, mood]),
        [["Maya", true, "grateful"], ["Noa", true, "calm"], ["Avi", false, null], ["Dana", false, null]]
    );
});

test("each friend who posted points to their latest Echo", () => {
    const memories = [
        { id: 10, user: { id: 4 }, mood: "grateful" },
        { id: 8, user: { id: 4 }, mood: "sad" }
    ];

    assert.deepEqual(
        getFriendsToday(friends, memories).map(({ friend, memoryId }) => [friend.name, memoryId]),
        [["Maya", 10], ["Avi", null], ["Dana", null], ["Noa", null]]
    );
});

test("no friends gives an empty list", () => {
    assert.deepEqual(getFriendsToday([], [{ id: 1, user: { id: 2 } }]), []);
});

test("posted today: from the streak or from the user's own Echo in the cycle", () => {
    const cycle = { id: 7 };

    assert.equal(hasPostedToday({ id: 1, lastStreakCycleId: 7 }, cycle, []), true);
    assert.equal(hasPostedToday({ id: 1, lastStreakCycleId: 6 }, cycle, [{ user: { id: 1 } }]), true);
    assert.equal(hasPostedToday({ id: 1, lastStreakCycleId: 6 }, cycle, [{ user: { id: 2 } }]), false);
    assert.equal(hasPostedToday({ id: 1 }, null, []), false);
    assert.equal(hasPostedToday(null, cycle, []), false);
});

test("the streak hint", () => {
    assert.equal(getStreakHint(0, false), "Post today to start a streak.");
    assert.equal(getStreakHint(0, true), "Post today to start a streak.");
    assert.equal(getStreakHint(3, false), "Post today to keep it going.");
    assert.equal(getStreakHint(6, true), "1 more day to a full week.");
    assert.equal(getStreakHint(2, true), "5 more days to a full week.");
    assert.equal(getStreakHint(9, true), "A full week or more. Keep going!");
});
