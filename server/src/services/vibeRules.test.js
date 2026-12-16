import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
    DEFAULT_VIBE,
    EXTRA_VIBES,
    VIBERS_PAGE_SIZE,
    VIBES,
    assertNotOwnMemory,
    encodeVibesCursor,
    groupRecentVibers,
    groupVibeCounts,
    isRegularVibeId,
    isVibeId,
    normalizeSelfieVibe,
    normalizeVibeInput,
    parseVibeFilter,
    parseVibesCursor,
    presentVibeSelfie,
    presentViber,
    toVibersPage,
    withVibes
} from "./vibeRules.js";

const vibeRow = (memoryId, userId, vibedAtMs, vibe = "hyped") => ({
    memory_id: memoryId,
    user_id: userId,
    vibe,
    user_name: `User ${userId}`,
    user_username: `user${userId}`,
    user_avatar_url: null,
    vibed_at: new Date(vibedAtMs).toISOString(),
    vibed_at_ms: vibedAtMs
});

const rejects = (run, status, code) => assert.throws(run, (error) => {
    assert.equal(error.status, status);
    assert.equal(error.code, code);
    return true;
});

describe("the vibe lists", () => {
    it("has 8 regular vibes and 16 extra ones, none shared", () => {
        assert.equal(VIBES.length, 8);
        assert.equal(EXTRA_VIBES.length, 16);

        const all = [...VIBES, ...EXTRA_VIBES];
        assert.equal(new Set(all.map((vibe) => vibe.id)).size, 24);
        assert.equal(new Set(all.map((vibe) => vibe.emoji)).size, 24);
    });

    it("gives every vibe an emoji, a label and a hex colour", () => {
        for (const vibe of [...VIBES, ...EXTRA_VIBES]) {
            assert.match(vibe.id, /^[a-z]+(-[a-z]+)*$/);
            assert.ok(vibe.emoji && vibe.label, vibe.id);
            assert.match(vibe.color, /^#[0-9A-F]{6}$/, vibe.id);
        }
    });

    it("makes Love it the default, as old likes became", () => {
        assert.equal(DEFAULT_VIBE, "love");
        assert.ok(VIBES.some((vibe) => vibe.id === DEFAULT_VIBE));
    });

    it("knows every vibe's ID and nothing else", () => {
        assert.ok(isVibeId("hyped"));
        assert.ok(isVibeId("mind-blown"));
        assert.ok(!isVibeId("like"));
        assert.ok(!isVibeId(""));
    });
});

describe("normalizeVibeInput", () => {
    it("accepts a regular vibe, trimmed", () => {
        assert.equal(normalizeVibeInput("spill-it"), "spill-it");
        assert.equal(normalizeVibeInput(" wow "), "wow");
    });

    it("refuses an extra vibe without its photo", () => {
        rejects(() => normalizeVibeInput("party"), 400, "vibe_photo_required");
    });

    it("accepts an extra vibe with an in-the-moment photo", () => {
        assert.equal(normalizeVibeInput("party", { hasPhoto: true }), "party");
        assert.equal(normalizeVibeInput(" miss-you ", { hasPhoto: true }), "miss-you");
    });

    it("refuses a photo with a regular vibe", () => {
        rejects(() => normalizeVibeInput("love", { hasPhoto: true }), 400, "vibe_photo_not_allowed");
    });

    it("refuses anything that isn't a vibe", () => {
        for (const value of [undefined, null, "", "like", "heartfelt", "🤩 Hyped", 3, ["hyped"]]) {
            rejects(() => normalizeVibeInput(value), 400, "invalid_vibe");
            rejects(() => normalizeVibeInput(value, { hasPhoto: true }), 400, "invalid_vibe");
        }
    });
});

describe("normalizeSelfieVibe", () => {
    it("accepts the regular vibes only", () => {
        assert.equal(normalizeSelfieVibe("dying"), "dying");
        assert.ok(VIBES.every((vibe) => isRegularVibeId(vibe.id)));
        assert.ok(EXTRA_VIBES.every((vibe) => !isRegularVibeId(vibe.id)));
    });

    it("refuses extra vibes and anything else", () => {
        for (const value of ["party", "like", "", undefined, 4]) {
            rejects(() => normalizeSelfieVibe(value), 400, "invalid_vibe");
        }
    });
});

describe("presentVibeSelfie", () => {
    it("returns the vibe, photo and when it was saved", () => {
        assert.deepEqual(
            presentVibeSelfie({ user_id: 4, vibe: "wow", photo_url: "https://x/wow.jpg", photo_public_id: "secret", updated_at: "t" }),
            { vibe: "wow", photo_url: "https://x/wow.jpg", updated_at: "t" }
        );
    });
});

describe("presentViber faces", () => {
    it("shows the in-the-moment selfie first", () => {
        const viber = presentViber({ ...vibeRow(1, 2, 1000, "party"), photo_url: "moment.jpg", selfie_url: null });

        assert.equal(viber.face_url, "moment.jpg");
        assert.equal(viber.in_the_moment, true);
    });

    it("else the vibe selfie, else nothing (the profile photo)", () => {
        const withSelfie = presentViber({ ...vibeRow(1, 2, 1000, "wow"), photo_url: null, selfie_url: "selfie.jpg" });
        const without = presentViber(vibeRow(1, 2, 1000, "wow"));

        assert.equal(withSelfie.face_url, "selfie.jpg");
        assert.equal(withSelfie.in_the_moment, false);
        assert.equal(without.face_url, null);
        assert.equal(without.in_the_moment, false);
        assert.ok(!("photo_public_id" in without));
    });
});

describe("parseVibeFilter", () => {
    it("is null without a filter", () => {
        assert.equal(parseVibeFilter(undefined), null);
        assert.equal(parseVibeFilter(""), null);
    });

    it("accepts regular and extra vibes", () => {
        assert.equal(parseVibeFilter("aww"), "aww");
        assert.equal(parseVibeFilter("miss-you"), "miss-you");
    });

    it("refuses an unknown vibe", () => {
        rejects(() => parseVibeFilter("nope"), 400, "invalid_vibe");
    });
});

describe("assertNotOwnMemory", () => {
    it("refuses a vibe on your own Echo", () => {
        rejects(() => assertNotOwnMemory({ user_id: 7 }, "7"), 403, "own_memory");
    });

    it("allows a friend's Echo", () => {
        assert.doesNotThrow(() => assertNotOwnMemory({ user_id: 7 }, 8));
    });
});

describe("vibes cursor", () => {
    it("round-trips the time and user", () => {
        const cursor = encodeVibesCursor(vibeRow(1, 42, 1765800000123));

        assert.equal(cursor, "1765800000123_42");
        assert.deepEqual(parseVibesCursor(cursor), { vibedAtMs: 1765800000123, userId: "42" });
    });

    it("is null for the first page", () => {
        assert.equal(parseVibesCursor(undefined), null);
        assert.equal(parseVibesCursor(""), null);
    });

    it("refuses anything else with 400 invalid_cursor", () => {
        for (const value of ["abc", "12", "12_", "_3", "1_2_3", "-1_2"]) {
            rejects(() => parseVibesCursor(value), 400, "invalid_cursor");
        }
    });
});

describe("toVibersPage", () => {
    it("returns the page with each person's vibe, and a cursor when there's more", () => {
        const rows = [vibeRow(1, 3, 3000, "wow"), vibeRow(1, 2, 2000), vibeRow(1, 1, 1000)];
        const page = toVibersPage(rows, 2);

        assert.deepEqual(page.vibers.map((viber) => [viber.id, viber.vibe]), [[3, "wow"], [2, "hyped"]]);
        assert.deepEqual(Object.keys(page.vibers[0]), ["id", "name", "username", "avatar_url", "vibe", "face_url", "in_the_moment", "vibed_at"]);
        assert.equal(page.next_cursor, "2000_2");
    });

    it("has no cursor on the last page", () => {
        assert.equal(toVibersPage([vibeRow(1, 1, 1000)]).next_cursor, null);
        assert.equal(VIBERS_PAGE_SIZE, 30);
    });
});

describe("groupRecentVibers", () => {
    it("keeps each Echo's newest 5, newest first, ties by user", () => {
        const rows = [
            ...[1, 2, 3, 4, 5, 6].map((userId) => vibeRow(10, userId, userId * 1000)),
            vibeRow(11, 7, 500),
            vibeRow(11, 9, 500)
        ];
        const grouped = groupRecentVibers(rows);

        assert.deepEqual(grouped.get("10").map((viber) => viber.id), [6, 5, 4, 3, 2]);
        assert.deepEqual(grouped.get("11").map((viber) => viber.id), [9, 7]);
    });
});

describe("groupVibeCounts", () => {
    it("counts each vibe per Echo", () => {
        const counts = groupVibeCounts([
            { memory_id: 1, vibe: "hyped", count: "2" },
            { memory_id: 1, vibe: "wow", count: 1 },
            { memory_id: 2, vibe: "aww", count: 4 }
        ]);

        assert.deepEqual(counts.get("1"), { hyped: 2, wow: 1 });
        assert.deepEqual(counts.get("2"), { aww: 4 });
    });
});

describe("withVibes", () => {
    it("adds the vibe details to Echoes the viewer can see", () => {
        const [memory] = withVibes(
            [{ id: 1, locked: false, vibe_count: "3", viewer_vibe: "hyped" }],
            {
                counts: new Map([["1", { hyped: 2, wow: 1 }]]),
                recent: new Map([["1", [{ id: 5 }]]])
            }
        );

        assert.equal(memory.vibe_count, 3);
        assert.equal(memory.viewer_vibe, "hyped");
        assert.deepEqual(memory.vibe_counts, { hyped: 2, wow: 1 });
        assert.deepEqual(memory.recent_vibers, [{ id: 5 }]);
    });

    it("gives empty details to an Echo without vibes", () => {
        const [memory] = withVibes([{ id: 2, locked: false, vibe_count: 0, viewer_vibe: null }]);

        assert.equal(memory.vibe_count, 0);
        assert.equal(memory.viewer_vibe, null);
        assert.deepEqual(memory.vibe_counts, {});
        assert.deepEqual(memory.recent_vibers, []);
    });

    it("leaves locked previews without any", () => {
        const locked = { id: 3, locked: true };

        assert.deepEqual(withVibes([locked]), [locked]);
    });
});
