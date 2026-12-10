import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
    formatDuration,
    formatHour,
    formatHourRange,
    formatMonth,
    getCountScale,
    pluralize,
    spansSeveralYears
} from "./stats.js";

describe("formatMonth", () => {
    it("shows the short month name, with the year when asked", () => {
        assert.equal(formatMonth("2026-01"), "Jan");
        assert.equal(formatMonth("2026-12", { withYear: true }), "Dec 2026");
    });
});

describe("spansSeveralYears", () => {
    it("tells whether months cover more than one year", () => {
        assert.equal(spansSeveralYears([{ month: "2026-01" }, { month: "2026-12" }]), false);
        assert.equal(spansSeveralYears([{ month: "2025-12" }, { month: "2026-01" }]), true);
        assert.equal(spansSeveralYears([]), false);
    });
});

describe("formatHour", () => {
    it("uses 24-hour times and wraps at midnight", () => {
        assert.equal(formatHour(9), "09:00");
        assert.equal(formatHourRange(13), "13:00–14:00");
        assert.equal(formatHourRange(23), "23:00–00:00");
    });
});

describe("formatDuration", () => {
    it("formats minutes, hours and days", () => {
        assert.equal(formatDuration(0), "0m");
        assert.equal(formatDuration(45), "45m");
        assert.equal(formatDuration(60), "1h");
        assert.equal(formatDuration(194), "3h 14m");
        assert.equal(formatDuration(1440), "1d");
        assert.equal(formatDuration(3125), "2d 4h");
    });

    it("shows a dash without a value", () => {
        assert.equal(formatDuration(null), "–");
        assert.equal(formatDuration(undefined), "–");
    });
});

describe("pluralize", () => {
    it("uses the singular only for one", () => {
        assert.equal(pluralize(1, "memory", "memories"), "1 memory");
        assert.equal(pluralize(0, "memory", "memories"), "0 memories");
        assert.equal(pluralize(3, "like"), "3 likes");
    });
});

describe("getCountScale", () => {
    it("uses whole-number ticks for small counts", () => {
        assert.deepEqual(getCountScale([0, 0]), { max: 1, ticks: [0, 1] });
        assert.deepEqual(getCountScale([1, 3]), { max: 3, ticks: [0, 2, 3] });
        assert.deepEqual(getCountScale([4]), { max: 4, ticks: [0, 2, 4] });
    });

    it("rounds larger counts up to clean steps", () => {
        assert.deepEqual(getCountScale([7]), { max: 10, ticks: [0, 5, 10] });
        assert.deepEqual(getCountScale([13]), { max: 15, ticks: [0, 5, 10, 15] });
        assert.deepEqual(getCountScale([42]), { max: 60, ticks: [0, 20, 40, 60] });
    });

    it("always reaches the largest value", () => {
        for (const largest of [1, 2, 5, 9, 11, 19, 23, 99, 101, 365]) {
            const { max, ticks } = getCountScale([largest]);

            assert.ok(max >= largest, `max for ${largest}`);
            assert.equal(ticks.at(-1), max);
            assert.ok(ticks.every(Number.isInteger));
        }
    });
});
