import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { describeOnThisDay, formatOnThisDayDate, getLocalDateKey, getOnThisDayKey, hideOnThisDay, isOnThisDayHidden } from "./onThisDay.js";

function memoryStorage() {
    const values = new Map();

    return {
        getItem: (key) => (values.has(key) ? values.get(key) : null),
        setItem: (key, value) => values.set(key, String(value))
    };
}

describe("getLocalDateKey", () => {
    it("gives the local calendar day", () => {
        assert.equal(getLocalDateKey(new Date(2026, 11, 24, 23, 59)), "2026-12-24");
        assert.equal(getLocalDateKey(new Date(2027, 0, 5, 0, 1)), "2027-01-05");
    });
});

describe("describeOnThisDay", () => {
    it("says how long ago", () => {
        assert.equal(describeOnThisDay({ yearsAgo: 1, monthsAgo: null }), "1 year ago today");
        assert.equal(describeOnThisDay({ yearsAgo: 3, monthsAgo: null }), "3 years ago today");
        assert.equal(describeOnThisDay({ yearsAgo: null, monthsAgo: 1 }), "1 month ago today");
        assert.equal(describeOnThisDay({ yearsAgo: null, monthsAgo: 11 }), "11 months ago today");
        assert.equal(describeOnThisDay({}), "");
        assert.equal(describeOnThisDay(), "");
    });
});

describe("hiding until tomorrow", () => {
    it("hides for that day only, per user", () => {
        const storage = memoryStorage();

        assert.equal(isOnThisDayHidden(7, "2026-12-24", storage), false);
        hideOnThisDay(7, "2026-12-24", storage);
        assert.equal(isOnThisDayHidden(7, "2026-12-24", storage), true);
        assert.equal(isOnThisDayHidden(7, "2026-12-25", storage), false);
        assert.equal(isOnThisDayHidden(8, "2026-12-24", storage), false);
        assert.equal(getOnThisDayKey(7), "echo.onThisDay.hidden.7");
    });

    it("copes without storage", () => {
        const broken = { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); } };

        assert.equal(isOnThisDayHidden(7, "2026-12-24", broken), false);
        assert.doesNotThrow(() => hideOnThisDay(7, "2026-12-24", broken));
    });
});

describe("formatOnThisDayDate", () => {
    it("gives the full date", () => {
        assert.equal(formatOnThisDayDate(new Date(2026, 9, 23, 12).toISOString()), "Friday, 23 October 2026");
        assert.equal(formatOnThisDayDate(null), "");
        assert.equal(formatOnThisDayDate("not a date"), "");
    });
});
