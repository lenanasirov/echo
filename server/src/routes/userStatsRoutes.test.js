import assert from "node:assert/strict";
import { describe, it, before, after } from "node:test";
import express from "express";

import { createUserRouter } from "./userRoutes.js";
import { errorHandler } from "../middleware/errorHandler.js";
import { parseYear } from "../services/userStatsService.js";

function fakeAuthenticate(req, res, next) {
    if (!req.get("x-test-user")) {
        return res.status(401).json({ success: false, message: "Authentication required." });
    }

    req.user = { id: Number(req.get("x-test-user")) };
    return next();
}

describe("GET /api/users/me/stats", () => {
    let server;
    let baseUrl;
    const calls = [];

    before(async () => {
        const app = express();
        app.use(express.json());
        app.use("/api/users", createUserRouter({
            friendshipService: {},
            userStatsService: {
                async getStats(userId, { year }) {
                    calls.push({ userId, year });
                    return { year: parseYear(year), userId };
                }
            },
            authenticate: fakeAuthenticate
        }));
        app.use((err, req, res, next) => {
            errorHandler(err, req, res, next);
        });

        await new Promise((resolve) => {
            server = app.listen(0, "127.0.0.1", resolve);
        });

        baseUrl = `http://127.0.0.1:${server.address().port}/api/users/me/stats`;
    });

    after(async () => {
        await new Promise((resolve) => server.close(resolve));
    });

    it("returns the signed-in user's statistics", async () => {
        const response = await fetch(baseUrl, { headers: { "x-test-user": "7" } });

        assert.equal(response.status, 200);
        assert.deepEqual(await response.json(), { success: true, data: { year: null, userId: 7 } });
    });

    it("passes the year on and ignores any user ID in the request", async () => {
        const response = await fetch(`${baseUrl}?year=2026&userId=1`, { headers: { "x-test-user": "7" } });

        assert.equal(response.status, 200);
        assert.deepEqual(calls.at(-1), { userId: 7, year: "2026" });
    });

    it("rejects an invalid year with 400", async () => {
        const response = await fetch(`${baseUrl}?year=last`, { headers: { "x-test-user": "7" } });
        const body = await response.json();

        assert.equal(response.status, 400);
        assert.equal(body.code, "invalid_year");
    });

    it("requires a session", async () => {
        const callsBefore = calls.length;
        const response = await fetch(baseUrl);

        assert.equal(response.status, 401);
        assert.equal(calls.length, callsBefore);
    });
});
