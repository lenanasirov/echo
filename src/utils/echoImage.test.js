import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { getEchoImageError, MAX_ECHO_IMAGE_BYTES } from "./echoImage.js";

describe("getEchoImageError", () => {
    it("accepts a JPG, PNG or WebP photo up to 5 MB", () => {
        assert.equal(getEchoImageError({ type: "image/jpeg", size: 1000 }), "");
        assert.equal(getEchoImageError({ type: "image/png", size: MAX_ECHO_IMAGE_BYTES }), "");
        assert.equal(getEchoImageError({ type: "image/webp", size: 1 }), "");
    });

    it("refuses other kinds of file", () => {
        assert.match(getEchoImageError({ type: "image/gif", size: 1000 }), /JPG, PNG or WebP/);
        assert.match(getEchoImageError({ type: "application/pdf", size: 1000 }), /JPG, PNG or WebP/);
    });

    it("refuses a photo over 5 MB", () => {
        assert.match(getEchoImageError({ type: "image/jpeg", size: MAX_ECHO_IMAGE_BYTES + 1 }), /5 MB/);
    });

    it("has nothing to say without a file", () => {
        assert.equal(getEchoImageError(null), "");
    });
});
