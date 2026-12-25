import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { peekInstaxImage, sizedPhotoUrl } from "./processImage.js";

describe("sizedPhotoUrl", () => {
    const original = "https://res.cloudinary.com/demo/image/upload/v1798116347/echo/memories/abc.jpg";

    it("asks Cloudinary for a copy no bigger than the size, keeping the upload's address", () => {
        assert.equal(
            sizedPhotoUrl(original, 1400),
            "https://res.cloudinary.com/demo/image/upload/c_limit,w_1400,h_1400/v1798116347/echo/memories/abc.jpg"
        );
    });

    it("works for an address without a version", () => {
        assert.equal(
            sizedPhotoUrl("https://res.cloudinary.com/demo/image/upload/echo/a.png", 500),
            "https://res.cloudinary.com/demo/image/upload/c_limit,w_500,h_500/echo/a.png"
        );
    });

    it("leaves an already transformed address alone", () => {
        const transformed = "https://res.cloudinary.com/demo/image/upload/w_300/v1/echo/a.jpg";
        assert.equal(sizedPhotoUrl(transformed, 1400), transformed);
    });

    it("leaves other addresses alone", () => {
        assert.equal(sizedPhotoUrl("blob:http://127.0.0.1:5173/123", 1400), "blob:http://127.0.0.1:5173/123");
        assert.equal(sizedPhotoUrl("https://example.com/image/upload/a.jpg", 1400), "https://example.com/image/upload/a.jpg");
    });
});

describe("peekInstaxImage", () => {
    it("has nothing for a photo not processed yet", () => {
        assert.equal(peekInstaxImage("https://res.cloudinary.com/demo/image/upload/x.jpg"), null);
    });
});
