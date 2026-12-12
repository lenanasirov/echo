import assert from "node:assert/strict";
import { describe, it, before, after, beforeEach } from "node:test";
import express from "express";

import { createNotificationRouter } from "./notificationRoutes.js";
import { createNotificationService } from "../services/notificationService.js";
import { createFakeNotificationRepository } from "../services/testing/fakeNotificationRepository.js";
import { errorHandler } from "../middleware/errorHandler.js";

const ALICE = 101;
const BOB = 202;

// Test double for the JWT middleware: the "x-test-user" header logs in.
function fakeAuthenticate(req, res, next) {
    const userId = req.get("x-test-user");

    if (!userId) {
        return res.status(401).json({ success: false, message: "Authentication required." });
    }

    req.user = { id: Number(userId) };
    return next();
}

describe("notification routes", () => {
    let server;
    let baseUrl;
    let fake;

    before(async () => {
        const app = express();
        app.use(express.json());

        // Each test swaps in a fresh repository through this service.
        const notificationService = new Proxy({}, {
            get: (target, name) => createNotificationService({ repository: fake.repository })[name]
        });

        app.use("/api/notifications", createNotificationRouter({ notificationService, authenticate: fakeAuthenticate }));

        // Silence the error handler's console.error for expected errors.
        app.use((err, req, res, next) => {
            const original = console.error;
            console.error = () => {};
            try {
                errorHandler(err, req, res, next);
            } finally {
                console.error = original;
            }
        });

        await new Promise((resolve) => {
            server = app.listen(0, "127.0.0.1", resolve);
        });
        baseUrl = `http://127.0.0.1:${server.address().port}/api/notifications`;
    });

    after(() => new Promise((resolve) => server.close(resolve)));

    beforeEach(async () => {
        fake = createFakeNotificationRepository();
        await fake.repository.add({ userId: ALICE, actorId: BOB, type: "friend_request" });
        await fake.repository.add({ userId: ALICE, actorId: BOB, type: "friend_accepted" });
        await fake.repository.add({ userId: BOB, actorId: ALICE, type: "friend_request" });
    });

    const as = (userId, init = {}) => ({
        ...init,
        headers: { "x-test-user": String(userId), "content-type": "application/json", ...init.headers }
    });

    it("lists the signed-in user's notifications and ignores any user ID in the request", async () => {
        const response = await fetch(`${baseUrl}?userId=${BOB}`, as(ALICE));
        const body = await response.json();

        assert.equal(response.status, 200);
        assert.deepEqual(body.data.notifications.map((n) => n.type), ["friend_accepted", "friend_request"]);
        assert.ok(body.data.notifications.every((n) => n.actor.id === BOB));
        assert.equal(body.data.nextBefore, null);
    });

    it("pages with before", async () => {
        const body = await (await fetch(`${baseUrl}?before=2`, as(ALICE))).json();

        assert.deepEqual(body.data.notifications.map((n) => n.id), [1]);
    });

    it("rejects an invalid before with 400", async () => {
        const response = await fetch(`${baseUrl}?before=abc`, as(ALICE));

        assert.equal(response.status, 400);
        assert.equal((await response.json()).code, "invalid_notification_id");
    });

    it("returns the unread count", async () => {
        const body = await (await fetch(`${baseUrl}/unread-count`, as(ALICE))).json();

        assert.deepEqual(body.data, { unreadCount: 2 });
    });

    it("marks notifications as read up to the given one", async () => {
        const response = await fetch(`${baseUrl}/read`, as(ALICE, {
            method: "POST",
            body: JSON.stringify({ upTo: 1, userId: BOB })
        }));

        assert.equal(response.status, 200);
        assert.deepEqual((await response.json()).data, { unreadCount: 1 });
        assert.equal(await fake.repository.countUnread(BOB), 1, "another user's are untouched");
    });

    it("marks all of them without upTo, and rejects an invalid one", async () => {
        const all = await fetch(`${baseUrl}/read`, as(ALICE, { method: "POST", body: "{}" }));
        assert.deepEqual((await all.json()).data, { unreadCount: 0 });

        const invalid = await fetch(`${baseUrl}/read`, as(ALICE, { method: "POST", body: JSON.stringify({ upTo: "x" }) }));
        assert.equal(invalid.status, 400);
    });

    it("requires a session on every endpoint", async () => {
        for (const [path, method] of [["", "GET"], ["/unread-count", "GET"], ["/read", "POST"]]) {
            const response = await fetch(`${baseUrl}${path}`, { method });
            assert.equal(response.status, 401, `${method} ${path}`);
        }
    });
});
