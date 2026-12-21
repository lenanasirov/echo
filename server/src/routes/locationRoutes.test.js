import assert from "node:assert/strict";
import { describe, it, before, after } from "node:test";
import express from "express";

import { createLocationRouter } from "./locationRoutes.js";
import { errorHandler } from "../middleware/errorHandler.js";

function fakeAuthenticate(req, res, next) {
    const userId = req.get("x-test-user");

    if (!userId) {
        return res.status(401).json({ success: false, message: "Authentication required." });
    }

    req.user = { id: Number(userId) };
    return next();
}

describe("location routes", () => {
    let server;
    let baseUrl;
    const lookups = [];
    const SHARING = 1;
    const NOT_SHARING = 2;

    before(async () => {
        const app = express();
        app.use("/api/location", createLocationRouter({
            locationService: {
                findPlace: async (query) => {
                    lookups.push(query);
                    return "Ashdod, Israel";
                }
            },
            isSharingLocation: async (userId) => userId === SHARING,
            authenticate: fakeAuthenticate
        }));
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
        baseUrl = `http://127.0.0.1:${server.address().port}`;
    });

    after(() => new Promise((resolve) => server.close(resolve)));

    const get = (query, userId) => fetch(`${baseUrl}/api/location/place?${query}`, {
        headers: userId ? { "x-test-user": String(userId) } : {}
    });

    it("names the place, from a rounded position", async () => {
        const response = await get("lat=31.80412&lon=34.65531&lang=he", SHARING);

        assert.equal(response.status, 200);
        assert.deepEqual((await response.json()).data, { place: "Ashdod, Israel" });
        assert.deepEqual(lookups.at(-1), { latitude: 31.8, longitude: 34.66, language: "he" });
    });

    it("needs a signed-in user who shares their location", async () => {
        assert.equal((await get("lat=1&lon=1")).status, 401);

        const response = await get("lat=1&lon=1", NOT_SHARING);
        assert.equal(response.status, 403);
        assert.equal((await response.json()).code, "location_sharing_off");
    });

    it("refuses a missing position", async () => {
        assert.equal((await get("lat=1", SHARING)).status, 400);
    });
});
