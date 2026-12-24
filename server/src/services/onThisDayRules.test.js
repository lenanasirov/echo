import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { findOnThisDay, getLocalDate, isTimeZone, parseDate } from "./onThisDayRules.js";

const memory = (id, createdAt, extra = {}) => ({
    id,
    created_at: createdAt,
    song_title: `Song ${id}`,
    song_artist: "Artist",
    vibe_count: 0,
    vibe_counts: {},
    ...extra
});

const find = (memories, date, timeZone = "UTC") => findOnThisDay(memories, { date: parseDate(date), timeZone });

describe("parseDate", () => {
    it("reads a calendar date", () => {
        assert.deepEqual(parseDate("2026-12-24"), { year: 2026, month: 12, day: 24 });
        assert.deepEqual(parseDate("2028-02-29"), { year: 2028, month: 2, day: 29 });
    });

    it("rejects anything that isn't a real date", () => {
        for (const value of ["2026-02-30", "2027-02-29", "2026-13-01", "2026-1-5", "24/12/2026", "", null, 20261224]) {
            assert.equal(parseDate(value), null, String(value));
        }
    });
});

describe("isTimeZone", () => {
    it("accepts IANA names and rejects others", () => {
        assert.equal(isTimeZone("Asia/Jerusalem"), true);
        assert.equal(isTimeZone("UTC"), true);
        assert.equal(isTimeZone("Mars/Olympus"), false);
        assert.equal(isTimeZone(""), false);
        assert.equal(isTimeZone(undefined), false);
    });
});

describe("getLocalDate", () => {
    it("gives the calendar day in the time zone", () => {
        assert.deepEqual(getLocalDate("2026-12-23T23:30:00Z", "UTC"), { year: 2026, month: 12, day: 23 });
        assert.deepEqual(getLocalDate("2026-12-23T23:30:00Z", "Asia/Jerusalem"), { year: 2026, month: 12, day: 24 });
    });
});

describe("findOnThisDay", () => {
    it("brings back an Echo from the same date in an earlier year", () => {
        const result = find([memory(1, "2025-12-24T10:00:00Z"), memory(2, "2025-12-23T10:00:00Z")], "2026-12-24");

        assert.equal(result.memory.id, 1);
        assert.equal(result.memory.title, "Song 1");
        assert.equal(result.yearsAgo, 1);
        assert.equal(result.monthsAgo, null);
    });

    it("prefers the longest ago, then the first posted that day", () => {
        const memories = [
            memory(1, "2025-12-24T08:00:00Z"),
            memory(2, "2024-12-24T18:00:00Z"),
            memory(3, "2024-12-24T09:00:00Z")
        ];

        const result = find(memories, "2026-12-24");

        assert.equal(result.memory.id, 3);
        assert.equal(result.yearsAgo, 2);
    });

    it("falls back to the same day in an earlier month", () => {
        const memories = [memory(1, "2026-11-24T10:00:00Z"), memory(2, "2026-10-24T10:00:00Z"), memory(3, "2026-12-01T10:00:00Z")];

        const result = find(memories, "2026-12-24");

        assert.equal(result.memory.id, 2);
        assert.equal(result.monthsAgo, 2);
        assert.equal(result.yearsAgo, null);
    });

    it("lets an earlier year win over an earlier month", () => {
        const result = find([memory(1, "2026-11-24T10:00:00Z"), memory(2, "2025-12-24T10:00:00Z")], "2026-12-24");

        assert.equal(result.memory.id, 2);
        assert.equal(result.yearsAgo, 1);
    });

    it("counts months across a new year and stops before twelve", () => {
        assert.equal(find([memory(1, "2026-12-05T10:00:00Z")], "2027-01-05").monthsAgo, 1);
        // Twelve months back is a year ago, matched as such.
        assert.equal(find([memory(1, "2026-01-05T10:00:00Z")], "2027-01-05").yearsAgo, 1);
        assert.equal(find([memory(1, "2026-02-05T10:00:00Z")], "2027-01-05").monthsAgo, 11);
    });

    it("never brings back today's or a later Echo", () => {
        assert.equal(find([memory(1, "2026-12-24T08:00:00Z"), memory(2, "2027-12-24T08:00:00Z")], "2026-12-24"), null);
    });

    it("gives null without a match", () => {
        assert.equal(find([], "2026-12-24"), null);
        assert.equal(find([memory(1, "2026-12-20T10:00:00Z")], "2026-12-24"), null);
    });

    it("uses the user's time zone for the Echo's day", () => {
        // 23:30 UTC on the 23rd is already the 24th in Jerusalem.
        const memories = [memory(1, "2025-12-23T23:30:00Z")];

        assert.equal(find(memories, "2026-12-24", "UTC"), null);
        assert.equal(find(memories, "2026-12-24", "Asia/Jerusalem").memory.id, 1);
    });

    it("brings a February 29 Echo back on February 28 in other years", () => {
        const memories = [memory(1, "2028-02-29T10:00:00Z")];

        assert.equal(find(memories, "2029-02-28").yearsAgo, 1);
        assert.equal(find(memories, "2032-02-29").yearsAgo, 4);
        assert.equal(find(memories, "2032-02-28"), null);
    });
});
