import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { CAPTION_MAX, getPrintCaption } from "./printCaption.js";

describe("getPrintCaption", () => {
    it("writes a short caption on the print", () => {
        assert.equal(getPrintCaption("  Rain walk home.  "), "Rain walk home.");
        assert.equal(getPrintCaption("x".repeat(CAPTION_MAX)), "x".repeat(CAPTION_MAX));
    });

    it("writes nothing without a caption", () => {
        assert.equal(getPrintCaption("   "), null);
        assert.equal(getPrintCaption(null), null);
        assert.equal(getPrintCaption(undefined), null);
    });

    it("leaves older, longer captions under the print", () => {
        assert.equal(getPrintCaption("x".repeat(CAPTION_MAX + 1)), null);
        assert.equal(getPrintCaption("Two\nlines"), null);
    });
});
