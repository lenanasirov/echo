import assert from "node:assert/strict";
import { describe, it } from "node:test";
import multer from "multer";

import { imageFileFilter, toUploadError } from "./uploadMiddleware.js";

describe("toUploadError", () => {
    it("turns a file over the limit into a 400", () => {
        const error = toUploadError(new multer.MulterError("LIMIT_FILE_SIZE", "image"));

        assert.equal(error.status, 400);
        assert.equal(error.code, "image_too_large");
    });

    it("turns other multer errors into a 400", () => {
        const error = toUploadError(new multer.MulterError("LIMIT_UNEXPECTED_FILE", "photo"));

        assert.equal(error.status, 400);
        assert.equal(error.code, "invalid_upload");
    });

    it("passes on other errors and no error unchanged", () => {
        const other = new Error("x");

        assert.equal(toUploadError(other), other);
        assert.equal(toUploadError(undefined), undefined);
    });
});

describe("imageFileFilter", () => {
    const check = (mimetype) => new Promise((resolve) => {
        imageFileFilter({}, { mimetype }, (error, accepted) => resolve({ error, accepted }));
    });

    it("accepts JPEG, PNG and WebP images", async () => {
        for (const type of ["image/jpeg", "image/png", "image/webp"]) {
            const { error, accepted } = await check(type);

            assert.equal(error, null, type);
            assert.equal(accepted, true, type);
        }
    });

    it("refuses any other type with a 400", async () => {
        for (const type of ["image/gif", "image/svg+xml", "image/heic", "application/pdf", "text/plain", ""]) {
            const { error, accepted } = await check(type);

            assert.equal(accepted, undefined, type);
            assert.equal(error.status, 400, type);
            assert.equal(error.code, "invalid_image_type", type);
        }
    });
});
