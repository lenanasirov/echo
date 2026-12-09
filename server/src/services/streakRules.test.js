import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
    applyPostToStreak,
    getEffectiveStreak,
    withEffectiveStreak
} from "./streakRules.js";

const c1 = { id: "cycle-1", previous_cycle_id: null };
const c2 = { id: "cycle-2", previous_cycle_id: "cycle-1" };
const c3 = { id: "cycle-3", previous_cycle_id: "cycle-2" };
const c4 = { id: "cycle-4", previous_cycle_id: "cycle-3" };

describe("applyPostToStreak", () => {
    it("starts a streak at 1", () => {
        assert.deepEqual(
            applyPostToStreak({ streak: 0, last_streak_cycle_id: null }, c1),
            { streak: 1, last_streak_cycle_id: "cycle-1" }
        );
    });

    it("adds one when posting in consecutive cycles", () => {
        let user = { streak: 0, last_streak_cycle_id: null };

        for (const cycle of [c1, c2, c3]) {
            user = applyPostToStreak(user, cycle);
        }

        assert.deepEqual(user, { streak: 3, last_streak_cycle_id: "cycle-3" });
    });

    it("doesn't count a second post in the same cycle", () => {
        const once = applyPostToStreak({ streak: 4, last_streak_cycle_id: "cycle-1" }, c2);
        const twice = applyPostToStreak(once, c2);

        assert.deepEqual(twice, { streak: 5, last_streak_cycle_id: "cycle-2" });
    });

    it("restarts at 1 after a missed cycle", () => {
        assert.deepEqual(
            applyPostToStreak({ streak: 7, last_streak_cycle_id: "cycle-1" }, c3),
            { streak: 1, last_streak_cycle_id: "cycle-3" }
        );
    });

    it("restarts at 1 when the stored streak was reset", () => {
        assert.deepEqual(
            applyPostToStreak({ streak: 0, last_streak_cycle_id: "cycle-1" }, c2),
            { streak: 1, last_streak_cycle_id: "cycle-2" }
        );
    });
});

describe("getEffectiveStreak", () => {
    it("keeps the streak while the last cycle is the current or previous one", () => {
        assert.equal(getEffectiveStreak({ streak: 3, last_streak_cycle_id: "cycle-3" }, c3), 3);
        assert.equal(getEffectiveStreak({ streak: 3, last_streak_cycle_id: "cycle-3" }, c4), 3);
    });

    it("reads as 0 once a whole cycle was missed", () => {
        assert.equal(getEffectiveStreak({ streak: 3, last_streak_cycle_id: "cycle-2" }, c4), 0);
        assert.equal(getEffectiveStreak({ streak: 3, last_streak_cycle_id: null }, c4), 0);
    });

    it("handles missing data", () => {
        assert.equal(getEffectiveStreak({ streak: 0 }, c4), 0);
        assert.equal(getEffectiveStreak({ streak: 2, last_streak_cycle_id: "x" }, null), 2);
        assert.equal(getEffectiveStreak(null, c4), 0);
    });

    it("replaces only the streak of a user row", () => {
        const user = { id: 1, name: "A", streak: 3, last_streak_cycle_id: "cycle-1" };

        assert.deepEqual(withEffectiveStreak(user, c4), { ...user, streak: 0 });
        assert.equal(withEffectiveStreak(null, c4), null);
    });
});
