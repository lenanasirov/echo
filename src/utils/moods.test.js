import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { LEGACY_MOODS, MOOD_GROUPS, MOODS, formatMood, getMood, toMoodId } from "./moods.js";
import * as serverMoods from "../../server/src/services/moodRules.js";

describe("moods", () => {
    it("match the server's list exactly", () => {
        assert.deepEqual(MOODS, serverMoods.MOODS);
        assert.deepEqual(MOOD_GROUPS, serverMoods.MOOD_GROUPS);
        assert.deepEqual(LEGACY_MOODS, serverMoods.LEGACY_MOODS);
    });

    it("shows a mood by its ID", () => {
        assert.deepEqual(getMood("calm"), { id: "calm", emoji: "🧘", name: "Calm", known: true });
        assert.equal(formatMood("in-love"), "🥰 In love");
    });

    it("shows old saved moods with the new emoji", () => {
        assert.deepEqual(getMood("🌙 Nostalgic"), { id: "nostalgic", emoji: "📼", name: "Nostalgic", known: true });
        assert.equal(formatMood("💙 Calm"), "🧘 Calm");
        assert.equal(formatMood("🔥 Energetic"), "⚡ Energetic");
        assert.equal(toMoodId("😊 Happy"), "happy");
    });

    it("shows unknown moods as they were", () => {
        assert.deepEqual(getMood("🦄 Magical"), { id: "🦄 Magical", emoji: "🦄", name: "Magical", known: false });
        assert.deepEqual(getMood("Very calm"), { id: "Very calm", emoji: null, name: "Very calm", known: false });
        assert.equal(formatMood("🦄 Magical"), "🦄 Magical");
    });

    it("is empty without a mood", () => {
        assert.deepEqual(getMood(null), { id: null, emoji: null, name: "", known: false });
        assert.equal(formatMood("  "), "");
    });
});
