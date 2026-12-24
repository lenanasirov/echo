import assert from "node:assert/strict";
import { describe, it, before, after } from "node:test";
import express from "express";

import { createUserRouter } from "./userRoutes.js";
import { errorHandler } from "../middleware/errorHandler.js";
import { parseOnThisDayQuery, parseRequiredYear, parseYear } from "../services/userStatsService.js";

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
                },
                async getRecap(userId, { year }) {
                    calls.push({ recap: true, userId, year });
                    return { year: parseRequiredYear(year), userId };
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

describe("GET /api/users/me/recap", () => {
    let server;
    let baseUrl;
    const calls = [];

    before(async () => {
        const app = express();
        app.use(express.json());
        app.use("/api/users", createUserRouter({
            friendshipService: {},
            userStatsService: {
                async getRecap(userId, { year }) {
                    calls.push({ userId, year });
                    const parsed = parseRequiredYear(year);

                    if (parsed > 2026) {
                        const error = new Error("Not yet.");
                        error.status = 403;
                        error.code = "recap_not_ready";
                        throw error;
                    }

                    return { year: parsed, userId };
                },
                async listRecaps(userId) {
                    calls.push({ list: true, userId });
                    return [{ year: 2026, userId }];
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

        baseUrl = `http://127.0.0.1:${server.address().port}/api/users/me/recap`;
    });

    after(async () => {
        await new Promise((resolve) => server.close(resolve));
    });

    it("returns the signed-in user's recap and ignores any user ID in the request", async () => {
        const response = await fetch(`${baseUrl}?year=2026&userId=1`, { headers: { "x-test-user": "7" } });

        assert.equal(response.status, 200);
        assert.deepEqual(await response.json(), { success: true, data: { year: 2026, userId: 7 } });
        assert.deepEqual(calls.at(-1), { userId: 7, year: "2026" });
    });

    it("rejects a missing or invalid year with 400", async () => {
        for (const query of ["", "?year=", "?year=last"]) {
            const response = await fetch(`${baseUrl}${query}`, { headers: { "x-test-user": "7" } });
            const body = await response.json();

            assert.equal(response.status, 400, query);
            assert.equal(body.code, "invalid_year", query);
        }
    });

    it("returns 403 recap_not_ready before the recap is released", async () => {
        const response = await fetch(`${baseUrl}?year=2027`, { headers: { "x-test-user": "7" } });
        const body = await response.json();

        assert.equal(response.status, 403);
        assert.equal(body.code, "recap_not_ready");
    });

    it("lists the signed-in user's recaps at /me/recaps", async () => {
        const response = await fetch(`${baseUrl}s`, { headers: { "x-test-user": "7" } });

        assert.equal(response.status, 200);
        assert.deepEqual(await response.json(), { success: true, data: [{ year: 2026, userId: 7 }] });
        assert.equal((await fetch(`${baseUrl}s`)).status, 401);
    });

    it("requires a session", async () => {
        const callsBefore = calls.length;
        const response = await fetch(`${baseUrl}?year=2026`);

        assert.equal(response.status, 401);
        assert.equal(calls.length, callsBefore);
    });
});

describe("GET /api/users/me/on-this-day", () => {
    let server;
    let baseUrl;
    const calls = [];

    before(async () => {
        const app = express();
        app.use(express.json());
        app.use("/api/users", createUserRouter({
            friendshipService: {},
            userStatsService: {
                async getOnThisDay(userId, query) {
                    calls.push({ userId, ...query });
                    parseOnThisDayQuery(query);
                    return { memory: { id: 5 }, yearsAgo: 1, monthsAgo: null };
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

        baseUrl = `http://127.0.0.1:${server.address().port}/api/users/me/on-this-day`;
    });

    after(async () => {
        await new Promise((resolve) => server.close(resolve));
    });

    it("passes the date and time zone for the signed-in user", async () => {
        const response = await fetch(`${baseUrl}?date=2026-12-24&timeZone=Asia%2FJerusalem`, { headers: { "x-test-user": "7" } });

        assert.equal(response.status, 200);
        assert.deepEqual(await response.json(), { success: true, data: { memory: { id: 5 }, yearsAgo: 1, monthsAgo: null } });
        assert.deepEqual(calls.at(-1), { userId: 7, date: "2026-12-24", timeZone: "Asia/Jerusalem" });
    });

    it("returns 400 for a bad date or time zone", async () => {
        for (const [query, code] of [["", "invalid_date"], ["?date=2026-02-30", "invalid_date"], ["?date=2026-12-24&timeZone=Nowhere", "invalid_time_zone"]]) {
            const response = await fetch(`${baseUrl}${query}`, { headers: { "x-test-user": "7" } });
            const body = await response.json();

            assert.equal(response.status, 400, query);
            assert.equal(body.code, code, query);
        }
    });

    it("requires a session", async () => {
        const callsBefore = calls.length;

        assert.equal((await fetch(`${baseUrl}?date=2026-12-24`)).status, 401);
        assert.equal(calls.length, callsBefore);
    });
});
