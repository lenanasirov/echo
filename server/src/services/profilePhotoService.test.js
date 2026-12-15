import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createProfilePhotoService } from "./profilePhotoService.js";

const CROP = { x: 0.1, y: 0.2, size: 0.5 };

function createHarness({ stored = null, storedOriginal = null, failSave = false, failRemove = false, failOriginal = false } = {}) {
    const state = {
        publicId: stored,
        originalPublicId: storedOriginal,
        crop: storedOriginal ? CROP : null
    };
    const removed = [];
    const errors = [];
    let uploads = 0;

    const service = createProfilePhotoService({
        repository: {
            // Mirrors the MySQL repository: undefined keeps the original.
            async replacePhoto(userId, { publicId, original, crop }) {
                if (failSave) {
                    throw new Error("database down");
                }

                const previous = { publicId: state.publicId, originalPublicId: state.originalPublicId };
                const nextOriginal = original === undefined ? state.originalPublicId : original?.publicId ?? null;

                state.publicId = publicId;
                state.originalPublicId = nextOriginal;
                state.crop = nextOriginal && crop ? crop : null;
                return previous;
            }
        },
        images: {
            async upload() {
                uploads += 1;
                return { url: `https://new/${uploads}`, publicId: `echo/avatars/new-${uploads}` };
            },
            async uploadOriginal() {
                if (failOriginal) {
                    throw new Error("original too big");
                }

                uploads += 1;
                return { url: `https://new/${uploads}`, publicId: `echo/avatars/originals/new-${uploads}` };
            },
            async remove(publicId) {
                if (failRemove) {
                    throw new Error("cloudinary down");
                }

                removed.push(publicId);
            }
        },
        logger: { error: (...args) => errors.push(args) }
    });

    return { service, state, removed, errors };
}

describe("profile photos", () => {
    it("saves a first photo without deleting anything", async () => {
        const { service, state, removed } = createHarness();

        await service.setPhoto(1, { photo: {} });

        assert.deepEqual(state, { publicId: "echo/avatars/new-1", originalPublicId: null, crop: null });
        assert.deepEqual(removed, []);
    });

    it("saves a photo with its original and framing", async () => {
        const { service, state } = createHarness();

        await service.setPhoto(1, { photo: {}, original: {}, crop: CROP });

        assert.deepEqual(state, {
            publicId: "echo/avatars/new-1",
            originalPublicId: "echo/avatars/originals/new-2",
            crop: CROP
        });
    });

    it("deletes the replaced photo and original after the new ones are saved", async () => {
        const { service, state, removed } = createHarness({ stored: "old", storedOriginal: "old-original" });

        await service.setPhoto(1, { photo: {}, original: {}, crop: CROP });

        assert.equal(state.originalPublicId, "echo/avatars/originals/new-2");
        assert.deepEqual(removed, ["old", "old-original"]);
    });

    it("keeps the original when reframing, and only replaces the crop", async () => {
        const { service, state, removed } = createHarness({ stored: "old", storedOriginal: "old-original" });
        const crop = { x: 0, y: 0, size: 1 };

        await service.setPhoto(1, { photo: {}, crop, keepOriginal: true });

        assert.deepEqual(state, { publicId: "echo/avatars/new-1", originalPublicId: "old-original", crop });
        assert.deepEqual(removed, ["old"]);
    });

    it("replaces the original when one is sent, even with keepOriginal", async () => {
        const { service, state, removed } = createHarness({ stored: "old", storedOriginal: "old-original" });

        await service.setPhoto(1, { photo: {}, original: {}, keepOriginal: true });

        assert.equal(state.originalPublicId, "echo/avatars/originals/new-2");
        assert.deepEqual(removed, ["old", "old-original"]);
    });

    it("drops the stored original when a photo is saved without one", async () => {
        const { service, state, removed } = createHarness({ stored: "old", storedOriginal: "old-original" });

        await service.setPhoto(1, { photo: {}, crop: CROP });

        assert.deepEqual(state, { publicId: "echo/avatars/new-1", originalPublicId: null, crop: null });
        assert.deepEqual(removed, ["old", "old-original"]);
    });

    it("deletes the new uploads and keeps the old photo when saving fails", async () => {
        const { service, state, removed } = createHarness({ stored: "old", storedOriginal: "old-original", failSave: true });

        await assert.rejects(service.setPhoto(1, { photo: {}, original: {} }), /database down/);

        assert.deepEqual(state, { publicId: "old", originalPublicId: "old-original", crop: CROP });
        assert.deepEqual(removed, ["echo/avatars/new-1", "echo/avatars/originals/new-2"]);
    });

    it("deletes the new photo when storing its original fails", async () => {
        const { service, state, removed } = createHarness({ stored: "old", failOriginal: true });

        await assert.rejects(service.setPhoto(1, { photo: {}, original: {} }), /original too big/);

        assert.equal(state.publicId, "old");
        assert.deepEqual(removed, ["echo/avatars/new-1"]);
    });

    it("still succeeds, and logs, when the old photo can't be deleted", async () => {
        const { service, state, errors } = createHarness({ stored: "old", failRemove: true });

        await service.setPhoto(1, { photo: {} });

        assert.equal(state.publicId, "echo/avatars/new-1");
        assert.equal(errors.length, 1);
    });

    it("removes a photo and its original from storage", async () => {
        const { service, state, removed } = createHarness({ stored: "old", storedOriginal: "old-original" });

        await service.removePhoto(1);

        assert.deepEqual(state, { publicId: null, originalPublicId: null, crop: null });
        assert.deepEqual(removed, ["old", "old-original"]);
    });

    it("removing when there is no photo does nothing", async () => {
        const { service, removed } = createHarness();

        await service.removePhoto(1);

        assert.deepEqual(removed, []);
    });
});
