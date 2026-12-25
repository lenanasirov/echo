import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { describeEcho, formatEchoDay, formatPrintDate, getEchoTilt, groupEchoesByMonth } from "./echoGrid.js";

// Midday, so the local date is the same in any time zone a test runs in.
const echo = (id, day) => ({ id, createdAt: day ? `${day}T12:00:00` : null });

describe("groupEchoesByMonth", () => {
    it("groups by month, newest first, and sorts within a month", () => {
        const groups = groupEchoesByMonth([
            echo(1, "2026-11-30"),
            echo(2, "2026-12-01"),
            echo(3, "2026-12-12"),
            echo(4, "2025-12-25")
        ]);

        assert.deepEqual(
            groups.map((group) => [group.label, group.echoes.map((e) => e.id)]),
            [["December 2026", [3, 2]], ["November 2026", [1]], ["December 2025", [4]]]
        );
    });

    it("puts Echoes without a date last", () => {
        const groups = groupEchoesByMonth([echo(1, null), echo(2, "2026-12-01")]);

        assert.deepEqual(groups.map((group) => group.label), ["December 2026", "Undated"]);
    });

    it("returns nothing for no Echoes", () => {
        assert.deepEqual(groupEchoesByMonth([]), []);
        assert.deepEqual(groupEchoesByMonth(), []);
    });
});

describe("tile text", () => {
    it("formats the day", () => {
        assert.equal(formatEchoDay("2026-12-12T12:00:00"), "12 Dec");
        assert.equal(formatEchoDay("not a date"), "");
    });

    it("writes the print's date, with the year only for another year", () => {
        const now = new Date("2026-12-25T12:00:00");

        assert.equal(formatPrintDate("2026-12-12T12:00:00", now), "12 Dec");
        assert.equal(formatPrintDate("2025-12-25T12:00:00", now), "25 Dec 2025");
        assert.equal(formatPrintDate("not a date", now), "");
        assert.equal(formatPrintDate(null, now), "");
    });

    it("describes an Echo for its link", () => {
        const base = echo(1, "2026-12-12");

        assert.equal(
            describeEcho({ ...base, song: { title: "Enchanted", artist: "Taylor Swift" } }),
            "Echo from 12 December 2026: Enchanted by Taylor Swift"
        );
        assert.equal(describeEcho({ ...base, song: { title: "Song" } }), "Echo from 12 December 2026: Song");
        assert.equal(describeEcho(echo(2, null)), "Echo");
    });
});

describe("getEchoTilt", () => {
    it("leans 1 to 2.5 degrees either way, never straight", () => {
        for (let id = 1; id <= 200; id++) {
            const tilt = Math.abs(getEchoTilt(id));
            assert.ok(tilt >= 1 && tilt <= 2.5, `${id}: ${tilt}`);
        }
    });

    it("is the same for the same Echo, and leans both ways", () => {
        assert.equal(getEchoTilt(1796730640155), getEchoTilt("1796730640155"));
        const tilts = [1, 2, 3, 4, 5, 6, 7, 8].map(getEchoTilt);
        assert.ok(tilts.some((tilt) => tilt > 0) && tilts.some((tilt) => tilt < 0));
    });
});
