import assert from "node:assert/strict";
import { describe, it, before, after, beforeEach } from "node:test";
import express from "express";

import { createFriendRouter } from "./friendRoutes.js";
import { createUserRouter } from "./userRoutes.js";
import { createFriendshipService } from "../services/friendshipService.js";
import { errorHandler } from "../middleware/errorHandler.js";
import {
    ALICE,
    BOB,
    CAROL,
    createFakeRepository
} from "../services/testing/fakeFriendshipRepository.js";

// Test double for the JWT middleware: the "x-test-user" header logs in.
function fakeAuthenticate(req, res, next) {
    const userId = req.get("x-test-user");

    if (!userId) {
        return res.status(401).json({ success: false, message: "Authentication required." });
    }

    req.user = { id: Number(userId) };
    return next();
}

describe("friend and user discovery routes", () => {
    let server;
    let baseUrl;
    let fake;

    before(async () => {
        const app = express();
        app.use(express.json());

        // Each test swaps in a fresh repository through this service.
        const friendshipService = new Proxy({}, {
            get: (target, name) => {
                const service = createFriendshipService({ repository: fake.repository });
                return service[name];
            }
        });

        app.use("/api/users", createUserRouter({ friendshipService, authenticate: fakeAuthenticate }));
        app.use("/api/friends", createFriendRouter({ friendshipService, authenticate: fakeAuthenticate }));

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

        baseUrl = `http://127.0.0.1:${server.address().port}/api`;
    });

    after(async () => {
        await new Promise((resolve) => server.close(resolve));
    });

    beforeEach(() => {
        fake = createFakeRepository();
    });

    async function call(method, path, { as, body } = {}) {
        const response = await fetch(`${baseUrl}${path}`, {
            method,
            headers: {
                ...(as ? { "x-test-user": String(as) } : {}),
                ...(body ? { "Content-Type": "application/json" } : {})
            },
            body: body ? JSON.stringify(body) : undefined
        });

        return { status: response.status, body: await response.json() };
    }

    it("requires a session on every endpoint", async () => {
        const endpoints = [
            ["GET", "/friends"],
            ["GET", "/friends/requests"],
            ["GET", "/friends/suggestions"],
            ["POST", "/friends/requests"],
            ["POST", `/friends/requests/${BOB}/accept`],
            ["DELETE", `/friends/requests/${BOB}`],
            ["DELETE", `/friends/${BOB}`],
            ["GET", "/users/search?q=bob"],
            ["GET", "/users/bob"]
        ];

        for (const [method, path] of endpoints) {
            const { status } = await call(method, path);
            assert.equal(status, 401, `${method} ${path}`);
        }
    });

    it("runs a full request, accept, and remove flow", async () => {
        let result = await call("POST", "/friends/requests", { as: ALICE, body: { userId: BOB } });
        assert.equal(result.status, 201);
        assert.deepEqual(result.body, { success: true, data: { status: "pending_outgoing" } });

        result = await call("GET", "/friends/requests", { as: BOB });
        assert.equal(result.status, 200);
        assert.deepEqual(result.body.data.incoming.map((r) => r.user.username), ["alice"]);

        result = await call("POST", `/friends/requests/${ALICE}/accept`, { as: BOB });
        assert.deepEqual(result.body.data, { status: "friends" });

        result = await call("GET", "/friends", { as: ALICE });
        assert.deepEqual(result.body.data.map((f) => f.username), ["bob"]);

        result = await call("DELETE", `/friends/${ALICE}`, { as: BOB });
        assert.deepEqual(result.body.data, { status: "none" });

        result = await call("GET", "/friends", { as: ALICE });
        assert.deepEqual(result.body.data, []);
    });

    it("returns the documented errors with codes", async () => {
        const cases = [
            [{ userId: "abc" }, 400, "invalid_user_id"],
            [{}, 400, "invalid_user_id"],
            [{ userId: ALICE }, 400, "cannot_friend_self"],
            [{ userId: 999 }, 404, "user_not_found"]
        ];

        for (const [body, status, code] of cases) {
            const result = await call("POST", "/friends/requests", { as: ALICE, body });
            assert.equal(result.status, status);
            assert.equal(result.body.success, false);
            assert.equal(result.body.code, code);
        }

        await call("POST", "/friends/requests", { as: ALICE, body: { userId: BOB } });
        const duplicate = await call("POST", "/friends/requests", { as: ALICE, body: { userId: BOB } });
        assert.equal(duplicate.status, 409);
        assert.equal(duplicate.body.code, "request_already_sent");
    });

    it("doesn't let a third user accept, decline, or cancel the request", async () => {
        await call("POST", "/friends/requests", { as: ALICE, body: { userId: BOB } });

        for (const [method, path] of [
            ["POST", `/friends/requests/${ALICE}/accept`],
            ["DELETE", `/friends/requests/${ALICE}`],
            ["DELETE", `/friends/requests/${BOB}`]
        ]) {
            const result = await call(method, path, { as: CAROL });
            assert.equal(result.status, 404, `${method} ${path}`);
        }

        const result = await call("GET", "/friends/requests", { as: BOB });
        assert.equal(result.body.data.incoming.length, 1);
    });

    it("searches users without emails and rejects short queries", async () => {
        let result = await call("GET", "/users/search?q=b", { as: ALICE });
        assert.equal(result.status, 400);
        assert.equal(result.body.code, "query_too_short");

        result = await call("GET", "/users/search?q=bo", { as: ALICE });
        assert.equal(result.status, 200);
        assert.deepEqual(result.body.data, [
            { id: BOB, name: "Bob Brown", username: "bob", avatarUrl: null, friendshipStatus: "none" }
        ]);
        assert.equal(JSON.stringify(result.body).includes("@example.com"), false);
    });

    it("suggests friends without private fields", async () => {
        const { status, body } = await call("GET", "/friends/suggestions", { as: ALICE });

        assert.equal(status, 200);
        assert.deepEqual(body.data.map((user) => user.username).sort(), ["bob", "carol"]);
        assert.ok(body.data.every((user) => !("email" in user) && user.mutualFriends === 0));
    });

    it("returns public profiles and 404 for unknown users", async () => {
        let result = await call("GET", "/users/alice", { as: BOB });
        assert.equal(result.status, 200);
        assert.deepEqual(Object.keys(result.body.data).sort(), [
            "avatarUrl", "bio", "echoCount", "favoriteGenres", "friendCount", "friendshipStatus", "id", "joinedAt", "name",
            "profileSong", "streak", "topMood", "username"
        ]);

        result = await call("GET", "/users/nobody", { as: BOB });
        assert.equal(result.status, 404);
        assert.equal(result.body.code, "user_not_found");
    });
});
