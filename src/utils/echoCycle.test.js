import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
    getCycleUIState,
    getDelayUntilCycleEnds,
    hasCycleEnded
} from "./echoCycle.js";

const cycle = {
    id: "cycle-2",
    startedAt: "2026-12-09T10:00:00.000Z",
    endsAt: "2026-12-10T12:00:00.000Z",
    previousCycleId: "cycle-1"
};

describe("getCycleUIState", () => {
    it("keeps the stored state for the same cycle", () => {
        const stored = {
            cycleId: "cycle-2",
            notificationSent: true,
            notificationPending: false,
            reminderAt: "x",
            reminderSent: true
        };

        assert.equal(getCycleUIState(stored, cycle), stored);
    });

    it("announces a new cycle when the browser knew an older one", () => {
        const state = getCycleUIState({ cycleId: "cycle-1" }, cycle, () => 0);

        assert.equal(state.cycleId, "cycle-2");
        assert.equal(state.notificationPending, true);
        assert.equal(state.notificationSent, false);
        assert.equal(state.reminderSent, false);
        // 3 to 5 hours after the start.
        assert.equal(state.reminderAt, "2026-12-09T13:00:00.000Z");
    });

    it("doesn't announce the first cycle this browser sees", () => {
        assert.equal(getCycleUIState(null, cycle).notificationPending, false);
    });
});

describe("cycle end timing", () => {
    const end = new Date(cycle.endsAt).getTime();

    it("waits until just after the end", () => {
        assert.equal(getDelayUntilCycleEnds(cycle, end - 60_000), 62_000);
    });

    it("asks again shortly when the end has passed", () => {
        assert.equal(getDelayUntilCycleEnds(cycle, end + 60_000), 2000);
    });

    it("never exceeds the browser's timer limit", () => {
        assert.equal(getDelayUntilCycleEnds(cycle, end - 40 * 24 * 3600_000), 2 ** 31 - 1);
    });

    it("knows when a cycle has ended", () => {
        assert.equal(hasCycleEnded(cycle, end - 1), false);
        assert.equal(hasCycleEnded(cycle, end), true);
        assert.equal(hasCycleEnded(null, end), false);
    });
});
