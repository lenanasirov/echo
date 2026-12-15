import assert from "node:assert/strict";
import { describe, it } from "node:test";
import multer from "multer";

import { toUploadError } from "./uploadMiddleware.js";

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
