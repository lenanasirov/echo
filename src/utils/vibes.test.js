import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
    DEFAULT_VIBE,
    EXTRA_VIBES,
    VIBES,
    describeVibeLead,
    describeVibeSummary,
    describeVibers,
    describeVibersShort,
    getAuraBackdrop,
    getAuraColors,
    getAuraStops,
    getAuraStrength,
    hasVibeAura,
    getOneTapVibe,
    getVibe,
    getVibeTabs,
    mapVibeSelfiesFromApi,
    mapVibeSummaryFromApi,
    mapViberFromApi,
    withVibeSelfie
} from "./vibes.js";
import * as serverVibes from "../../server/src/services/vibeRules.js";

const person = (id, name = `User ${id}`) => ({ id, name });
const text = (parts) => parts.map((part) => part.text).join("");

describe("vibes", () => {
    it("match the server's lists exactly", () => {
        assert.deepEqual(VIBES, serverVibes.VIBES);
        assert.deepEqual(EXTRA_VIBES, serverVibes.EXTRA_VIBES);
        assert.equal(DEFAULT_VIBE, serverVibes.DEFAULT_VIBE);
    });

    it("finds a vibe by its ID, marking extra ones", () => {
        assert.equal(getVibe("dying").emoji, "😂");
        assert.equal(getVibe("dying").extra, false);
        assert.equal(getVibe("party").extra, true);
        assert.equal(getVibe("nope"), null);
    });

    it("gives the last regular vibe on one tap, else Love it", () => {
        assert.equal(getOneTapVibe("wow"), "wow");
        assert.equal(getOneTapVibe(null), "love");
        assert.equal(getOneTapVibe("party"), "love");
        assert.equal(getOneTapVibe("heartfelt"), "love");
    });

    it("reads an Echo's vibe details from the API", () => {
        assert.deepEqual(mapVibeSummaryFromApi({
            vibe_count: "2",
            viewer_vibe: "aww",
            vibe_counts: { aww: 2 },
            recent_vibers: [{ id: 1, name: "Ana", username: "ana", avatar_url: null, vibe: "aww", vibed_at: "t" }]
        }), {
            vibeCount: 2,
            viewerVibe: "aww",
            vibeCounts: { aww: 2 },
            recentVibers: [{ id: 1, name: "Ana", username: "ana", avatarUrl: null, profileAvatarUrl: null, inTheMoment: false, vibe: "aww", vibedAt: "t" }]
        });
        assert.deepEqual(mapVibeSummaryFromApi(undefined), { vibeCount: 0, viewerVibe: null, vibeCounts: {}, recentVibers: [] });
    });
});

describe("faces", () => {
    const apiViber = (fields) => ({ id: 1, name: "Ana", username: "ana", avatar_url: "profile.jpg", vibe: "wow", vibed_at: "t", ...fields });

    it("shows the in-the-moment selfie, else the vibe selfie, else the profile photo", () => {
        const moment = mapViberFromApi(apiViber({ vibe: "party", face_url: "moment.jpg", in_the_moment: true }));
        const selfie = mapViberFromApi(apiViber({ face_url: "selfie.jpg", in_the_moment: false }));
        const profile = mapViberFromApi(apiViber({ face_url: null }));

        assert.equal(moment.avatarUrl, "moment.jpg");
        assert.equal(moment.inTheMoment, true);
        assert.equal(selfie.avatarUrl, "selfie.jpg");
        assert.equal(selfie.inTheMoment, false);
        assert.equal(profile.avatarUrl, "profile.jpg");
        assert.equal(profile.profileAvatarUrl, "profile.jpg");
    });

    it("reads your vibe selfies, keeping regular vibes only", () => {
        assert.deepEqual(mapVibeSelfiesFromApi([
            { vibe: "wow", photo_url: "wow.jpg" },
            { vibe: "party", photo_url: "party.jpg" },
            { vibe: "nope", photo_url: "x.jpg" },
            { vibe: "aww", photo_url: null }
        ]), { wow: "wow.jpg" });
        assert.deepEqual(mapVibeSelfiesFromApi(undefined), {});
    });

    it("updates your face after a selfie changes, only for that vibe", () => {
        const viber = mapViberFromApi(apiViber({ face_url: null }));

        assert.equal(withVibeSelfie(viber, 1, "wow", "new.jpg").avatarUrl, "new.jpg");
        assert.equal(withVibeSelfie({ ...viber, avatarUrl: "old.jpg" }, "1", "wow", null).avatarUrl, "profile.jpg");
        assert.equal(withVibeSelfie(viber, 2, "wow", "new.jpg"), viber);
        assert.equal(withVibeSelfie(viber, 1, "aww", "new.jpg"), viber);

        const moment = mapViberFromApi(apiViber({ vibe: "party", face_url: "moment.jpg", in_the_moment: true }));
        assert.equal(withVibeSelfie(moment, 1, "party", "new.jpg"), moment);
    });
});

describe("getVibeTabs", () => {
    it("orders by count, ties in tray order, without unknown or empty vibes", () => {
        const tabs = getVibeTabs({ "spill-it": 2, wow: 2, hyped: 5, ghost: 9, aww: 0, party: 1 });

        assert.deepEqual(tabs.map((tab) => [tab.vibe.id, tab.count]), [["hyped", 5], ["wow", 2], ["spill-it", 2], ["party", 1]]);
    });
});

describe("describeVibeLead", () => {
    it("is null without vibes", () => {
        assert.equal(describeVibeLead({}), null);
        assert.equal(describeVibeLead(undefined), null);
    });

    it("names a single vibe", () => {
        assert.deepEqual(describeVibeLead({ love: 3 }), { emoji: "🥰", text: "Love it" });
    });

    it("says Mostly for a clear favourite", () => {
        assert.deepEqual(describeVibeLead({ dying: 5, wow: 4, aww: 3 }), { emoji: "😂", text: "Mostly Dying" });
    });

    it("shows a tie at the top as mixed vibes", () => {
        assert.deepEqual(describeVibeLead({ hyped: 2, wow: 2, aww: 1 }), { emoji: "😮🤩", text: "Mixed vibes" });
        assert.deepEqual(
            describeVibeLead({ hyped: 1, wow: 1, aww: 1, crying: 1 }),
            { emoji: "😮🥹😭", text: "Mixed vibes" }
        );
    });
});

describe("describeVibersShort", () => {
    it("is null without vibes", () => {
        assert.equal(describeVibersShort([], 0), null);
    });

    it("names the newest person and counts the rest", () => {
        assert.deepEqual(describeVibersShort([person(1, "Ana")], 1), { name: "Ana", more: 0 });
        assert.deepEqual(describeVibersShort([person(1, "Ana"), person(2, "Ben")], 4), { name: "Ana", more: 3 });
    });

    it("calls the viewer you", () => {
        assert.deepEqual(describeVibersShort([person(7, "Me"), person(2, "Ben")], 2, 7), { name: "you", more: 1 });
    });
});

describe("describeVibers", () => {
    it("is empty without vibes", () => {
        assert.deepEqual(describeVibers([], 0), []);
    });

    it("names up to three people", () => {
        assert.equal(text(describeVibers([person(1, "Ana")], 1)), "Ana");
        assert.equal(text(describeVibers([person(1, "Ana"), person(2, "Ben")], 2)), "Ana and Ben");
        assert.equal(text(describeVibers([person(1, "Ana"), person(2, "Ben"), person(3, "Cy")], 3)), "Ana, Ben and Cy");
    });

    it("counts the rest after two names", () => {
        const recent = [1, 2, 3, 4, 5].map((id) => person(id, ["Ana", "Ben", "Cy", "Dan", "Eve"][id - 1]));

        assert.equal(text(describeVibers(recent, 5)), "Ana, Ben and 3 others");
        assert.equal(text(describeVibers(recent.slice(0, 3), 4)), "Ana, Ben and 2 others");
    });

    it("calls the viewer you, and emphasises names", () => {
        const parts = describeVibers([person(9, "Lena"), person(2, "Ben")], 2, "9");

        assert.equal(text(parts), "you and Ben");
        assert.deepEqual(parts.map((part) => part.strong), [true, false, true]);
    });
});

describe("describeVibeSummary", () => {
    it("joins the lead and the people", () => {
        const summary = describeVibeSummary({
            vibeCounts: { dying: 3, wow: 2 },
            recentVibers: [1, 2, 3, 4, 5].map((id) => person(id, ["Ana", "Ben", "Cy", "Dan", "Eve"][id - 1])),
            vibeCount: 5
        });

        assert.equal(summary.text, "😂 Mostly Dying · Ana, Ben and 3 others");
    });

    it("is null without vibes", () => {
        assert.equal(describeVibeSummary({ vibeCounts: {}, recentVibers: [], vibeCount: 0 }), null);
    });
});

describe("the aura", () => {
    const colorOf = (id) => getVibe(id).color;

    it("weights each vibe's colour by its count, most chosen first", () => {
        assert.deepEqual(getAuraColors({ wow: 1, dying: 3 }), [
            { color: colorOf("dying"), share: 0.75 },
            { color: colorOf("wow"), share: 0.25 }
        ]);
    });

    it("breaks ties in tray order and skips unknown or empty vibes", () => {
        assert.deepEqual(
            getAuraColors({ wow: 2, love: 2, nope: 9, dying: 0 }).map((entry) => entry.color),
            [colorOf("love"), colorOf("wow")]
        );
    });

    it("keeps the top 5 colours, with shares adding up to 1", () => {
        const colors = getAuraColors({ love: 6, dying: 5, wow: 4, obsessed: 3, aww: 2, crying: 1, omg: 1 });

        assert.equal(colors.length, 5);
        assert.equal(colors[0].color, colorOf("love"));
        assert.ok(Math.abs(colors.reduce((sum, entry) => sum + entry.share, 0) - 1) < 1e-9);
    });

    it("has no colours without vibes", () => {
        assert.deepEqual(getAuraColors({}), []);
        assert.deepEqual(getAuraColors(), []);
    });

    it("blends the colours side by side, ending where it starts so it can repeat", () => {
        const stops = getAuraStops([
            { color: "#111111", share: 0.5 },
            { color: "#222222", share: 0.25 },
            { color: "#333333", share: 0.25 }
        ]);

        assert.equal(stops, "#111111 0%, #222222 37.5%, #333333 62.5%, #111111 100%");
    });

    it("uses a single colour all the way across", () => {
        assert.equal(getAuraStops([{ color: "#111111", share: 1 }]), "#111111, #111111");
    });

    it("has no stops without colours", () => {
        assert.equal(getAuraStops([]), null);
        assert.equal(getAuraStops(), null);
    });

    it("glows stronger and higher with more vibes, up to 10", () => {
        assert.equal(getAuraStrength(0), null);
        assert.equal(getAuraStrength("nope"), null);
        assert.deepEqual(getAuraStrength(1), { opacity: 0.4, reach: 0.25 });
        assert.deepEqual(getAuraStrength(10), { opacity: 0.9, reach: 0.65 });
        assert.deepEqual(getAuraStrength(250), getAuraStrength(10));

        const few = getAuraStrength(2);
        const more = getAuraStrength(5);
        assert.ok(more.opacity > few.opacity && more.reach > few.reach);
    });

    it("glows only on unlocked Echoes with vibes", () => {
        assert.equal(hasVibeAura({ vibeCount: 2, vibeCounts: { love: 2 } }), true);
        assert.equal(hasVibeAura({ vibeCount: 2, vibeCounts: { love: 2 }, locked: true }), false);
        assert.equal(hasVibeAura({ vibeCount: 0, vibeCounts: {} }), false);
        assert.equal(hasVibeAura(null), false);
    });
});

describe("getAuraBackdrop", () => {
    it("glows in the vibe colours, most chosen first", () => {
        const backdrop = getAuraBackdrop({ love: 1, wow: 3 }, 4, "#FDE047");

        assert.ok(backdrop.indexOf("#38BDF8") < backdrop.indexOf("#FB7185"));
        assert.ok(!backdrop.includes("#FDE047"));
        assert.equal(backdrop.match(/radial-gradient/g).length, 2);
    });

    it("falls back to the mood colour, faintly, without vibes", () => {
        const backdrop = getAuraBackdrop({}, 0, "#FDE047");

        assert.equal(backdrop.match(/#FDE047/g).length, 2);
        assert.ok(backdrop.includes("#FDE0471f"));
    });

    it("glows brighter with more vibes", () => {
        const alphaOf = (backdrop) => backdrop.match(/#FB7185([0-9a-f]{2})/)[1];

        assert.ok(alphaOf(getAuraBackdrop({ love: 10 }, 10)) > alphaOf(getAuraBackdrop({ love: 1 }, 1)));
    });

    it("is null with no vibes and no fallback", () => {
        assert.equal(getAuraBackdrop({}, 0), null);
        assert.equal(getAuraBackdrop(), null);
    });
});
