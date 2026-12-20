import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { clearDraft, loadDraft, MAX_AGE_MS, saveDraft, saveDraftPhotos } from "./echoDraft.js";

function memoryStorage() {
    const items = new Map();
    return {
        getItem: (key) => (items.has(key) ? items.get(key) : null),
        setItem: (key, value) => items.set(key, String(value)),
        removeItem: (key) => items.delete(key),
        size: () => items.size
    };
}

const song = { id: "t1", title: "Space Song", artist: "Beach House" };

describe("echo drafts", () => {
    it("brings back the step, choices and both photos", () => {
        const storage = memoryStorage();
        saveDraftPhotos(storage, { image: "data:image/jpeg;base64,AAA", selfie: "data:image/jpeg;base64,BBB" });
        saveDraft(storage, { step: 2, mood: "nostalgic", song, caption: "Late night", clientRequestId: "req-1" }, 1000);

        assert.deepEqual(loadDraft(storage, 2000), {
            step: 2,
            mood: "nostalgic",
            song,
            caption: "Late night",
            clientRequestId: "req-1",
            image: "data:image/jpeg;base64,AAA",
            selfie: "data:image/jpeg;base64,BBB"
        });
    });

    it("keeps a draft without a selfie", () => {
        const storage = memoryStorage();
        saveDraftPhotos(storage, { image: "data:a", selfie: null });
        saveDraft(storage, { step: 1, mood: "", song: null, caption: "" }, 0);

        assert.equal(loadDraft(storage, 1).selfie, null);
    });

    it("drops a draft that is too old", () => {
        const storage = memoryStorage();
        saveDraftPhotos(storage, { image: "data:a", selfie: null });
        saveDraft(storage, { step: 3, mood: "calm", song, caption: "" }, 0);

        assert.equal(loadDraft(storage, MAX_AGE_MS), null);
        assert.notEqual(loadDraft(storage, MAX_AGE_MS - 1), null);
    });

    it("has nothing without a photo, or after clearing", () => {
        const storage = memoryStorage();
        saveDraft(storage, { step: 2, mood: "calm", song, caption: "" }, 0);
        assert.equal(loadDraft(storage, 1), null);

        saveDraftPhotos(storage, { image: "data:a", selfie: null });
        clearDraft(storage);
        assert.equal(storage.size(), 0);
        assert.equal(loadDraft(storage, 1), null);
    });

    it("starts at the mood step when the saved step is not usable", () => {
        const storage = memoryStorage();
        saveDraftPhotos(storage, { image: "data:a", selfie: null });
        saveDraft(storage, { step: 0, mood: "calm", song: null, caption: "" }, 0);
        assert.equal(loadDraft(storage, 1).step, 1);
    });

    it("copes with broken or full storage", () => {
        const broken = { getItem: () => "{not json", setItem: () => { throw new Error("QuotaExceededError"); }, removeItem: () => {} };

        assert.equal(saveDraftPhotos(broken, { image: "data:a", selfie: null }), false);
        assert.equal(loadDraft(broken, 1), null);
    });
});
