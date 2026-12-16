import assert from "node:assert/strict";
import { describe, it, before, beforeEach, after } from "node:test";
import express from "express";

import { createMemoryRouter } from "./memoryRoutes.js";
import { createMemoryController } from "../controllers/memoryController.js";
import { errorHandler } from "../middleware/errorHandler.js";
import { createMemoryVibeService } from "../services/memoryVibeService.js";
import { CURRENT, createFakeMemoryVibeRepository } from "../services/testing/fakeMemoryVibeRepository.js";
import pool from "../db/connection.js";

const VIEWER = 1;
const OWNER = 2;
const LATE = 3; // a friend who hasn't posted today

const ECHO = 10; // OWNER's
const OWN_ECHO = 11; // VIEWER's

function fakeAuthenticate(req, res, next) {
    if (!req.get("x-test-user")) {
        return res.status(401).json({ success: false, message: "Authentication required." });
    }

    req.user = { id: Number(req.get("x-test-user")) };
    return next();
}

// The vibe routes with the real upload checks, controller and vibe rules,
// over an in-memory store and a fake photo store.
describe("vibe endpoints and their photos", () => {
    let server;
    let baseUrl;
    let state;

    function freshState() {
        const fake = createFakeMemoryVibeRepository({
            memories: [
                { id: ECHO, user_id: OWNER, cycle_id: CURRENT },
                { id: OWN_ECHO, user_id: VIEWER, cycle_id: CURRENT }
            ],
            people: {
                [VIEWER]: { friendIds: [OWNER], hasPosted: true, name: "Viewer" },
                [OWNER]: { friendIds: [VIEWER, LATE], hasPosted: true, name: "Owner" },
                [LATE]: { friendIds: [OWNER], hasPosted: false, name: "Late" }
            }
        });

        return {
            fake,
            service: createMemoryVibeService({ repository: fake.repository }),
            uploads: [],
            removed: [],
            logged: [],
            failSave: false,
            failRemove: false,
            deleted: null
        };
    }

    before(async () => {
        // Every call goes to the current test's state.
        const memories = {
            assertCanVibe: (...args) => state.service.assertCanVibe(...args),
            setMemoryVibe: (...args) => {
                if (state.failSave) {
                    return Promise.reject(Object.assign(new Error("Database is down."), { status: 500 }));
                }

                return state.service.setMemoryVibe(...args);
            },
            removeMemoryVibe: (...args) => state.service.removeMemoryVibe(...args),
            getMemoryVibers: (...args) => state.service.getMemoryVibers(...args),
            deleteMemory: async () => state.deleted
        };
        const images = {
            async upload(file, options) {
                state.uploads.push({ type: file.mimetype, options });
                return { url: `https://img/${state.uploads.length}.jpg`, publicId: `moment-${state.uploads.length}` };
            },
            async remove(publicId) {
                if (state.failRemove) {
                    throw new Error("Cloudinary is down.");
                }

                state.removed.push(publicId);
            }
        };
        const logger = { error: (...args) => state.logged.push(args) };

        const app = express();
        app.use(express.json());
        app.use("/api/memories", createMemoryRouter({
            handlers: createMemoryController({ memories, images, logger }),
            authenticate: fakeAuthenticate
        }));
        app.use((err, req, res, next) => errorHandler(err, req, res, next));

        await new Promise((resolve) => {
            server = app.listen(0, "127.0.0.1", resolve);
        });

        baseUrl = `http://127.0.0.1:${server.address().port}/api/memories`;
    });

    beforeEach(() => {
        state = freshState();
    });

    after(async () => {
        await new Promise((resolve) => server.close(resolve));
        await pool.end();
    });

    const as = (userId) => ({ "x-test-user": String(userId) });

    const putJson = (memoryId, userId, body) => fetch(`${baseUrl}/${memoryId}/vibe`, {
        method: "PUT",
        headers: { ...as(userId), "content-type": "application/json" },
        body: JSON.stringify(body)
    });

    const snap = (memoryId, userId, vibe, type = "image/jpeg") => {
        const form = new FormData();
        form.append("vibe", vibe);
        form.append("image", new Blob([new Uint8Array([1, 2, 3])], { type }), "moment.jpg");
        return fetch(`${baseUrl}/${memoryId}/vibe`, { method: "PUT", headers: as(userId), body: form });
    };

    const remove = (memoryId, userId) => fetch(`${baseUrl}/${memoryId}/vibe`, { method: "DELETE", headers: as(userId) });

    it("require a session", async () => {
        for (const [method, path] of [["PUT", "/10/vibe"], ["DELETE", "/10/vibe"], ["GET", "/10/vibes"], ["DELETE", "/10"]]) {
            const response = await fetch(`${baseUrl}${path}`, { method });
            assert.equal(response.status, 401, `${method} ${path}`);
        }
    });

    it("set, change and remove a regular vibe", async () => {
        const set = await putJson(ECHO, VIEWER, { vibe: "dying" });
        assert.equal(set.status, 200);
        assert.equal((await set.json()).data.viewer_vibe, "dying");

        const changed = await (await putJson(ECHO, VIEWER, { vibe: "wow" })).json();
        assert.equal(changed.data.viewer_vibe, "wow");
        assert.equal(changed.data.vibe_count, 1);
        assert.equal(changed.data.last_vibe, "wow");

        const removed = await remove(ECHO, VIEWER);
        assert.equal(removed.status, 200);
        assert.equal((await removed.json()).data.vibe_count, 0);

        const again = await remove(ECHO, VIEWER);
        assert.equal(again.status, 404);
        assert.equal((await again.json()).code, "vibe_not_found");
        assert.deepEqual(state.uploads, []);
    });

    it("store a snapped reaction's photo, square on the face", async () => {
        const response = await snap(ECHO, VIEWER, "party");

        assert.equal(response.status, 200);
        assert.equal((await response.json()).data.viewer_vibe, "party");
        assert.equal(state.uploads.length, 1);
        assert.equal(state.uploads[0].options.folder, "echo/vibe-moments");
        assert.equal(state.uploads[0].options.transformation[0].gravity, "face");
        assert.equal(state.fake.vibeOf(ECHO, VIEWER).photo_public_id, "moment-1");
        assert.deepEqual(state.removed, []);
    });

    it("delete the old photo when a snapped reaction is replaced", async () => {
        await snap(ECHO, VIEWER, "party");
        await snap(ECHO, VIEWER, "omg");
        assert.deepEqual(state.removed, ["moment-1"]);

        await putJson(ECHO, VIEWER, { vibe: "love" });
        assert.deepEqual(state.removed, ["moment-1", "moment-2"]);
        assert.equal(state.fake.vibeOf(ECHO, VIEWER).photo_public_id, null);
    });

    it("delete the photo when a snapped reaction is removed", async () => {
        await snap(ECHO, VIEWER, "party");
        await remove(ECHO, VIEWER);

        assert.deepEqual(state.removed, ["moment-1"]);
    });

    it("delete nothing when a regular vibe is changed or removed", async () => {
        await putJson(ECHO, VIEWER, { vibe: "love" });
        await putJson(ECHO, VIEWER, { vibe: "wow" });
        await remove(ECHO, VIEWER);

        assert.deepEqual(state.removed, []);
    });

    it("check the vibe and the Echo before storing a photo", async () => {
        const regularWithPhoto = await snap(ECHO, VIEWER, "wow");
        const ownEcho = await snap(OWN_ECHO, VIEWER, "party");
        const locked = await snap(ECHO, LATE, "party");
        const notAnImage = await snap(ECHO, VIEWER, "party", "image/gif");

        assert.equal(regularWithPhoto.status, 400);
        assert.equal((await regularWithPhoto.json()).code, "vibe_photo_not_allowed");
        assert.equal(ownEcho.status, 403);
        assert.equal((await ownEcho.json()).code, "own_memory");
        assert.equal(locked.status, 403);
        assert.equal((await locked.json()).code, "memory_locked");
        assert.equal(notAnImage.status, 400);
        assert.equal((await notAnImage.json()).code, "invalid_image_type");
        assert.deepEqual(state.uploads, []);
    });

    it("refuse an extra vibe without its photo", async () => {
        const response = await putJson(ECHO, VIEWER, { vibe: "party" });

        assert.equal(response.status, 400);
        assert.equal((await response.json()).code, "vibe_photo_required");
        assert.equal(state.fake.vibeOf(ECHO, VIEWER), null);
    });

    it("delete a new photo that couldn't be saved", async () => {
        state.failSave = true;
        const response = await snap(ECHO, VIEWER, "party");

        assert.equal(response.status, 500);
        assert.deepEqual(state.removed, ["moment-1"]);
    });

    it("still succeed when an old photo can't be deleted, and log it", async () => {
        await snap(ECHO, VIEWER, "party");
        state.failRemove = true;
        const response = await remove(ECHO, VIEWER);

        assert.equal(response.status, 200);
        assert.equal(state.logged.length, 1);
        assert.match(state.logged[0][0], /after it was removed/);
    });

    it("list who gave vibes, by vibe, for friends and the owner", async () => {
        await putJson(ECHO, VIEWER, { vibe: "wow" });

        const all = await (await fetch(`${baseUrl}/${ECHO}/vibes`, { headers: as(OWNER) })).json();
        const wows = await (await fetch(`${baseUrl}/${ECHO}/vibes?vibe=wow`, { headers: as(VIEWER) })).json();
        const loves = await (await fetch(`${baseUrl}/${ECHO}/vibes?vibe=love`, { headers: as(VIEWER) })).json();
        const locked = await fetch(`${baseUrl}/${ECHO}/vibes`, { headers: as(LATE) });
        const badPage = await fetch(`${baseUrl}/${ECHO}/vibes?before=nope`, { headers: as(VIEWER) });

        assert.deepEqual(all.data.vibers.map((viber) => [viber.id, viber.vibe]), [[VIEWER, "wow"]]);
        assert.equal(wows.data.vibers.length, 1);
        assert.deepEqual(loves.data.vibers, []);
        assert.equal(locked.status, 403);
        assert.equal(badPage.status, 400);
    });

    it("delete an Echo's photo and every snapped reaction's photo with it", async () => {
        state.deleted = { imagePublicId: "echo-photo", vibePhotoPublicIds: ["moment-a", "moment-b"] };
        const response = await fetch(`${baseUrl}/${ECHO}`, { method: "DELETE", headers: as(OWNER) });

        assert.equal(response.status, 200);
        assert.deepEqual(state.removed, ["echo-photo", "moment-a", "moment-b"]);
    });

    it("delete only what there is when an Echo has no photo or snapped reactions", async () => {
        state.deleted = { imagePublicId: null, vibePhotoPublicIds: [] };
        const response = await fetch(`${baseUrl}/${ECHO}`, { method: "DELETE", headers: as(OWNER) });

        assert.equal(response.status, 200);
        assert.deepEqual(state.removed, []);
    });
});
