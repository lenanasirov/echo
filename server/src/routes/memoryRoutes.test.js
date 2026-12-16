import assert from "node:assert/strict";
import { describe, it, before, after } from "node:test";
import express from "express";
import cookieParser from "cookie-parser";

import memoryRouter from "./memoryRoutes.js";
import pool from "../db/connection.js";

// Every memory route must reject a request without a session before it
// reaches the database, so these tests need no MySQL server.
describe("memory routes without a session", () => {
    let server;
    let baseUrl;

    before(async () => {
        const app = express();
        app.use(cookieParser());
        app.use(express.json());
        app.use("/api/memories", memoryRouter);

        await new Promise((resolve) => {
            server = app.listen(0, "127.0.0.1", resolve);
        });

        baseUrl = `http://127.0.0.1:${server.address().port}/api/memories`;
    });

    after(async () => {
        await new Promise((resolve) => server.close(resolve));
        await pool.end();
    });

    const cases = [
        ["GET", ""],
        ["GET", "/1"],
        ["POST", ""],
        ["PATCH", "/1"],
        ["DELETE", "/1"],
        ["PUT", "/1/vibe"],
        ["DELETE", "/1/vibe"],
        ["GET", "/1/vibes"],
        ["GET", "/1/vibes?vibe=hype&before=1_2"],
        ["GET", "/1/comments"],
        ["POST", "/1/comments"],
        ["PATCH", "/1/comments/2"],
        ["DELETE", "/1/comments/2"]
    ];

    for (const [method, path] of cases) {
        it(`${method} /api/memories${path} returns 401`, async () => {
            const response = await fetch(`${baseUrl}${path}`, { method });

            assert.equal(response.status, 401);
            assert.equal((await response.json()).success, false);
        });
    }

    it("rejects an invalid session cookie", async () => {
        const response = await fetch(baseUrl, {
            headers: { Cookie: "token=not-a-jwt" }
        });

        assert.equal(response.status, 401);
    });
});
