import assert from "node:assert/strict";
import { describe, it, before, after } from "node:test";
import express from "express";

import { createEchoCycleRouter } from "./echoCycleRoutes.js";

function fakeAuthenticate(req, res, next) {
    if (!req.get("x-test-user")) {
        return res.status(401).json({ success: false, message: "Authentication required." });
    }

    req.user = { id: Number(req.get("x-test-user")) };
    return next();
}

describe("echo cycle routes", () => {
    let server;
    let baseUrl;
    let calls = 0;

    const current = {
        id: "cycle-1",
        started_at: "2026-12-09T10:00:00.000Z",
        ends_at: "2026-12-10T12:00:00.000Z",
        previous_cycle_id: null
    };

    before(async () => {
        const app = express();
        app.use(express.json());
        app.use("/api/echo-cycles", createEchoCycleRouter({
            echoCycleService: {
                getCurrentCycle: async () => {
                    calls += 1;
                    return current;
                }
            },
            authenticate: fakeAuthenticate
        }));

        await new Promise((resolve) => {
            server = app.listen(0, "127.0.0.1", resolve);
        });

        baseUrl = `http://127.0.0.1:${server.address().port}/api/echo-cycles`;
    });

    after(async () => {
        await new Promise((resolve) => server.close(resolve));
    });

    it("returns the current cycle to signed-in users", async () => {
        const response = await fetch(`${baseUrl}/current`, { headers: { "x-test-user": "1" } });

        assert.equal(response.status, 200);
        assert.deepEqual(await response.json(), { success: true, data: current });
    });

    it("requires a session", async () => {
        const callsBefore = calls;
        const response = await fetch(`${baseUrl}/current`);

        assert.equal(response.status, 401);
        assert.equal(calls, callsBefore);
    });

    it("no longer lets clients create or list cycles", async () => {
        const created = await fetch(baseUrl, {
            method: "POST",
            headers: { "x-test-user": "1", "Content-Type": "application/json" },
            body: JSON.stringify({ id: "cycle-evil", startedAt: new Date().toISOString() })
        });
        const listed = await fetch(baseUrl, { headers: { "x-test-user": "1" } });

        assert.equal(created.status, 404);
        assert.equal(listed.status, 404);
    });
});
