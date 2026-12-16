import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createVibeSelfieService } from "./vibeSelfieService.js";

function createHarness({ stored = {}, failSave = false, failRemove = false } = {}) {
    // vibe -> publicId
    const state = new Map(Object.entries(stored));
    const removed = [];
    const errors = [];
    let uploads = 0;

    const service = createVibeSelfieService({
        repository: {
            async listSelfies() {
                return [...state].map(([vibe, publicId]) => ({ vibe, photo_url: `url:${publicId}`, updated_at: "t" }));
            },
            async replaceSelfie(userId, vibe, { url, publicId }) {
                if (failSave) {
                    throw new Error("database down");
                }

                const previousPublicId = state.get(vibe) ?? null;
                state.set(vibe, publicId);
                return { row: { vibe, photo_url: url, updated_at: "t" }, previousPublicId };
            },
            async removeSelfie(userId, vibe) {
                if (!state.has(vibe)) {
                    return null;
                }

                const previous = state.get(vibe);
                state.delete(vibe);
                return previous;
            }
        },
        images: {
            async upload() {
                uploads += 1;
                return { url: `url:new${uploads}`, publicId: `new${uploads}` };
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

    return { service, state, removed, errors, uploads: () => uploads };
}

const rejects = (promise, status, code) => assert.rejects(promise, (error) => {
    assert.equal(error.status, status);
    assert.equal(error.code, code);
    return true;
});

describe("vibe selfies", () => {
    it("lists the saved selfies without storage IDs", async () => {
        const { service } = createHarness({ stored: { wow: "a" } });

        assert.deepEqual(await service.listSelfies(1), [{ vibe: "wow", photo_url: "url:a", updated_at: "t" }]);
    });

    it("saves a first selfie and deletes nothing", async () => {
        const { service, state, removed } = createHarness();
        const selfie = await service.setSelfie(1, "dying", { buffer: "x" });

        assert.deepEqual(selfie, { vibe: "dying", photo_url: "url:new1", updated_at: "t" });
        assert.equal(state.get("dying"), "new1");
        assert.deepEqual(removed, []);
    });

    it("replaces a selfie and deletes the old photo", async () => {
        const { service, state, removed } = createHarness({ stored: { dying: "old" } });

        await service.setSelfie(1, "dying", { buffer: "x" });

        assert.equal(state.get("dying"), "new1");
        assert.deepEqual(removed, ["old"]);
    });

    it("refuses extra and unknown vibes before uploading", async () => {
        const harness = createHarness();

        await rejects(harness.service.setSelfie(1, "party", {}), 400, "invalid_vibe");
        await rejects(harness.service.setSelfie(1, "like", {}), 400, "invalid_vibe");
        assert.equal(harness.uploads(), 0);
    });

    it("deletes the new photo and keeps the old one when saving fails", async () => {
        const { service, removed } = createHarness({ stored: { wow: "old" }, failSave: true });

        await assert.rejects(service.setSelfie(1, "wow", {}), /database down/);
        assert.deepEqual(removed, ["new1"]);
    });

    it("still saves when deleting the old photo fails, and logs it", async () => {
        const { service, state, errors } = createHarness({ stored: { wow: "old" }, failRemove: true });

        await service.setSelfie(1, "wow", {});

        assert.equal(state.get("wow"), "new1");
        assert.equal(errors.length, 1);
    });

    it("removes a selfie and its photo", async () => {
        const { service, state, removed } = createHarness({ stored: { aww: "a" } });

        await service.removeSelfie(1, "aww");

        assert.ok(!state.has("aww"));
        assert.deepEqual(removed, ["a"]);
    });

    it("404s when there is no selfie to remove", async () => {
        const { service } = createHarness();

        await rejects(service.removeSelfie(1, "aww"), 404, "vibe_selfie_not_found");
        await rejects(service.removeSelfie(1, "party"), 400, "invalid_vibe");
    });
});
