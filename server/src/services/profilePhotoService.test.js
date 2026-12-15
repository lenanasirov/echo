import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createProfilePhotoService } from "./profilePhotoService.js";

function createHarness({ stored = null, failSave = false, failRemove = false } = {}) {
    const state = { publicId: stored, url: stored ? "https://old" : null };
    const removed = [];
    const errors = [];
    let uploads = 0;

    const service = createProfilePhotoService({
        repository: {
            async replacePhoto(userId, { url, publicId }) {
                if (failSave) {
                    throw new Error("database down");
                }

                const previous = state.publicId;
                state.url = url;
                state.publicId = publicId;
                return previous;
            }
        },
        images: {
            async upload() {
                uploads += 1;
                return { url: `https://new/${uploads}`, publicId: `echo/avatars/new-${uploads}` };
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

        await service.setPhoto(1, {});

        assert.deepEqual(state, { url: "https://new/1", publicId: "echo/avatars/new-1" });
        assert.deepEqual(removed, []);
    });

    it("deletes the replaced photo after the new one is saved", async () => {
        const { service, state, removed } = createHarness({ stored: "echo/avatars/old" });

        await service.setPhoto(1, {});

        assert.equal(state.publicId, "echo/avatars/new-1");
        assert.deepEqual(removed, ["echo/avatars/old"]);
    });

    it("deletes the new upload and keeps the old photo when saving fails", async () => {
        const { service, state, removed } = createHarness({ stored: "echo/avatars/old", failSave: true });

        await assert.rejects(service.setPhoto(1, {}), /database down/);

        assert.equal(state.publicId, "echo/avatars/old");
        assert.deepEqual(removed, ["echo/avatars/new-1"]);
    });

    it("still succeeds, and logs, when the old photo can't be deleted", async () => {
        const { service, state, errors } = createHarness({ stored: "echo/avatars/old", failRemove: true });

        await service.setPhoto(1, {});

        assert.equal(state.publicId, "echo/avatars/new-1");
        assert.equal(errors.length, 1);
    });

    it("removes a photo and deletes it from storage", async () => {
        const { service, state, removed } = createHarness({ stored: "echo/avatars/old" });

        await service.removePhoto(1);

        assert.deepEqual(state, { url: null, publicId: null });
        assert.deepEqual(removed, ["echo/avatars/old"]);
    });

    it("removing when there is no photo does nothing", async () => {
        const { service, removed } = createHarness();

        await service.removePhoto(1);

        assert.deepEqual(removed, []);
    });
});
