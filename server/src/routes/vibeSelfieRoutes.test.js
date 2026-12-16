import assert from "node:assert/strict";
import { describe, it, before, after } from "node:test";
import express from "express";

import { createUserRouter } from "./userRoutes.js";
import { errorHandler } from "../middleware/errorHandler.js";
import { createVibeSelfieService } from "../services/vibeSelfieService.js";

function fakeAuthenticate(req, res, next) {
    if (!req.get("x-test-user")) {
        return res.status(401).json({ success: false, message: "Authentication required." });
    }

    req.user = { id: Number(req.get("x-test-user")) };
    return next();
}

// The routes with the real service rules, over an in-memory store.
describe("/api/users/me/vibe-selfies", () => {
    let server;
    let baseUrl;
    const store = new Map();
    const uploads = [];

    before(async () => {
        const vibeSelfieService = createVibeSelfieService({
            repository: {
                async listSelfies(userId) {
                    return [...store]
                        .filter(([key]) => key.startsWith(`${userId}:`))
                        .map(([key, row]) => ({ vibe: key.split(":")[1], photo_url: row.url, updated_at: "t" }));
                },
                async replaceSelfie(userId, vibe, uploaded) {
                    const previous = store.get(`${userId}:${vibe}`);
                    store.set(`${userId}:${vibe}`, uploaded);
                    return { row: { vibe, photo_url: uploaded.url, updated_at: "t" }, previousPublicId: previous?.publicId ?? null };
                },
                async removeSelfie(userId, vibe) {
                    const previous = store.get(`${userId}:${vibe}`);
                    store.delete(`${userId}:${vibe}`);
                    return previous ? previous.publicId : null;
                }
            },
            images: {
                async upload(file) {
                    uploads.push(file.mimetype);
                    return { url: `https://img/${uploads.length}.jpg`, publicId: `p${uploads.length}` };
                },
                async remove() {}
            }
        });

        const app = express();
        app.use(express.json());
        app.use("/api/users", createUserRouter({
            friendshipService: {},
            userStatsService: {},
            profilePhotoService: {},
            vibeSelfieService,
            authenticate: fakeAuthenticate
        }));
        app.use((err, req, res, next) => errorHandler(err, req, res, next));

        await new Promise((resolve) => {
            server = app.listen(0, "127.0.0.1", resolve);
        });

        baseUrl = `http://127.0.0.1:${server.address().port}/api/users/me/vibe-selfies`;
    });

    after(async () => {
        await new Promise((resolve) => server.close(resolve));
    });

    const as = (userId) => ({ "x-test-user": String(userId) });

    const photoForm = (type = "image/jpeg") => {
        const form = new FormData();
        form.append("image", new Blob([new Uint8Array([1, 2, 3])], { type }), "selfie.jpg");
        return form;
    };

    it("requires a session", async () => {
        for (const [method, path] of [["GET", ""], ["PUT", "/wow"], ["DELETE", "/wow"]]) {
            const response = await fetch(`${baseUrl}${path}`, { method });
            assert.equal(response.status, 401, `${method} ${path}`);
        }
    });

    it("saves, lists and removes a selfie", async () => {
        const saved = await fetch(`${baseUrl}/dying`, { method: "PUT", headers: as(3), body: photoForm() });
        assert.equal(saved.status, 200);
        assert.deepEqual((await saved.json()).data, { vibe: "dying", photo_url: "https://img/1.jpg", updated_at: "t" });

        const list = await (await fetch(baseUrl, { headers: as(3) })).json();
        assert.deepEqual(list.data.map((selfie) => selfie.vibe), ["dying"]);

        const others = await (await fetch(baseUrl, { headers: as(4) })).json();
        assert.deepEqual(others.data, []);

        const removed = await fetch(`${baseUrl}/dying`, { method: "DELETE", headers: as(3) });
        assert.equal(removed.status, 200);

        const again = await fetch(`${baseUrl}/dying`, { method: "DELETE", headers: as(3) });
        assert.equal(again.status, 404);
        assert.equal((await again.json()).code, "vibe_selfie_not_found");
    });

    it("needs a photo", async () => {
        const response = await fetch(`${baseUrl}/wow`, { method: "PUT", headers: { ...as(3), "content-type": "application/json" }, body: "{}" });

        assert.equal(response.status, 400);
        assert.equal((await response.json()).code, "photo_required");
    });

    it("refuses extra vibes and non-images without storing anything", async () => {
        const count = uploads.length;
        const extra = await fetch(`${baseUrl}/party`, { method: "PUT", headers: as(3), body: photoForm() });
        const gif = await fetch(`${baseUrl}/wow`, { method: "PUT", headers: as(3), body: photoForm("image/gif") });

        assert.equal(extra.status, 400);
        assert.equal((await extra.json()).code, "invalid_vibe");
        assert.equal(gif.status, 400);
        assert.equal((await gif.json()).code, "invalid_image_type");
        assert.equal(uploads.length, count);
    });
});
