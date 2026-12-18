import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { LEGACY_MOODS, MOOD_COLORS, MOOD_GROUPS, MOODS, formatMood, getMood, getMoodColor, toMoodId } from "./moods.js";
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

    it("gives every mood a colour that reads on the card", () => {
        // WCAG relative luminance and contrast against the card's #15151D.
        const luminance = (hex) => {
            const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
                .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
            return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        };
        const card = luminance("#15151D");

        assert.deepEqual(Object.keys(MOOD_COLORS).sort(), MOODS.map((mood) => mood.id).sort());

        for (const [id, color] of Object.entries(MOOD_COLORS)) {
            const contrast = (luminance(color) + 0.05) / (card + 0.05);
            assert.ok(contrast >= 4.5, `${id} ${color} contrast ${contrast.toFixed(2)}`);
        }
    });

    it("finds a saved mood's colour", () => {
        assert.equal(getMoodColor("celebrating"), "#FACC15");
        assert.equal(getMoodColor("💙 Calm"), MOOD_COLORS.calm);
        assert.equal(getMoodColor("🦄 Magical"), null);
        assert.equal(getMoodColor(null), null);
    });
});
