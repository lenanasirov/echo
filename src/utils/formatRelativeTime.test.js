import assert from "node:assert/strict";
import { describe, it } from "node:test";

import formatRelativeTime, { formatFullDate } from "./formatRelativeTime.js";

describe("formatFullDate", () => {
    it("writes the day, short month and year", () => {
        assert.equal(formatFullDate(new Date(2026, 9, 23, 12)), "23 Oct 2026");
        assert.equal(formatFullDate(new Date(2025, 8, 4, 12)), "4 Sep 2025");
    });

    it("gives nothing for an invalid date", () => {
        assert.equal(formatFullDate("not a date"), "");
    });
});

describe("formatRelativeTime", () => {
    const now = new Date(2026, 11, 24, 12);
    const ago = (ms) => new Date(now.getTime() - ms);
    const minute = 60 * 1000;
    const day = 24 * 60 * minute;

    it("counts minutes, hours, days and weeks", () => {
        assert.equal(formatRelativeTime(ago(10 * 1000), now), "just now");
        assert.equal(formatRelativeTime(ago(5 * minute), now), "5m ago");
        assert.equal(formatRelativeTime(ago(3 * 60 * minute), now), "3h ago");
        assert.equal(formatRelativeTime(ago(2 * day), now), "2d ago");
        assert.equal(formatRelativeTime(ago(15 * day), now), "2w ago");
    });

    it("shows the day itself from four weeks back", () => {
        assert.equal(formatRelativeTime(new Date(2025, 11, 24, 9), now), "24 Dec 2025");
        assert.equal(formatRelativeTime(new Date(2026, 9, 23, 9), now), "23 Oct 2026");
    });
});
