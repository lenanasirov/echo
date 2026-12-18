import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { LEGACY_MOODS, MOOD_GROUPS, MOODS, normalizeMoodInput, pickTopMood, toMoodId } from "./moodRules.js";

describe("moods", () => {
    it("has 36 moods with unique IDs, an emoji and a label", () => {
        assert.equal(MOODS.length, 36);
        assert.equal(new Set(MOODS.map((mood) => mood.id)).size, 36);
        assert.equal(new Set(MOODS.map((mood) => mood.emoji)).size, 36);

        for (const mood of MOODS) {
            assert.match(mood.id, /^[a-z-]+$/);
            assert.ok(mood.emoji && mood.label, mood.id);
        }
    });

    it("puts 9 moods in each group, in group order", () => {
        const groups = MOOD_GROUPS.map((group) => group.id);

        for (const group of groups) {
            assert.equal(MOODS.filter((mood) => mood.group === group).length, 9, group);
        }

        assert.deepEqual([...new Set(MOODS.map((mood) => mood.group))], groups);
    });

    it("maps every old saved mood to a mood ID", () => {
        const ids = new Set(MOODS.map((mood) => mood.id));

        for (const id of Object.values(LEGACY_MOODS)) {
            assert.ok(ids.has(id), id);
        }
    });
});

describe("toMoodId", () => {
    it("keeps IDs, converts old saved moods and keeps unknown values", () => {
        assert.equal(toMoodId("calm"), "calm");
        assert.equal(toMoodId(" 🌙 Nostalgic "), "nostalgic");
        assert.equal(toMoodId("🦄 Magical"), "🦄 Magical");
    });

    it("is null when empty", () => {
        assert.equal(toMoodId(""), null);
        assert.equal(toMoodId("   "), null);
        assert.equal(toMoodId(undefined), null);
    });
});

describe("normalizeMoodInput", () => {
    it("accepts every mood ID and old saved moods", () => {
        for (const mood of MOODS) {
            assert.equal(normalizeMoodInput(mood.id), mood.id);
        }

        assert.equal(normalizeMoodInput("😊 Happy"), "happy");
        assert.equal(normalizeMoodInput(""), null);
    });

    it("rejects anything else with a 400", () => {
        for (const value of ["Happy", "🦄 Magical", "HAPPY", "happy!"]) {
            assert.throws(() => normalizeMoodInput(value), (error) => error.status === 400 && error.code === "invalid_mood", value);
        }
    });
});

describe("pickTopMood", () => {
    it("counts old saved moods as their IDs", () => {
        assert.equal(pickTopMood([
            { mood: "calm", count: 2, last_used_at: "2026-12-01" },
            { mood: "happy", count: 2, last_used_at: "2026-12-02" },
            { mood: "💙 Calm", count: 1, last_used_at: "2026-11-01" }
        ]), "calm");
    });

    it("gives a tie to the mood used most recently", () => {
        assert.equal(pickTopMood([
            { mood: "calm", count: 2, last_used_at: "2026-12-01" },
            { mood: "happy", count: 2, last_used_at: "2026-12-05" }
        ]), "happy");
    });

    it("is null without moods", () => {
        assert.equal(pickTopMood([]), null);
        assert.equal(pickTopMood([{ mood: "  ", count: 3, last_used_at: "2026-12-01" }]), null);
    });
});
