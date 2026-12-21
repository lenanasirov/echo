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
    const USER = 1;

    before(async () => {
        const app = express();
        app.use("/api/location", createLocationRouter({
            locationService: {
                findPlace: async (query) => {
                    lookups.push(query);
                    return query.detail === "neighborhood"
                        ? { place: "Rova 2, Ashdod", city: "Ashdod, Israel" }
                        : { place: "Ashdod, Israel", city: "Ashdod, Israel" };
                }
            },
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

    it("names the city, from a rounded position", async () => {
        const response = await get("lat=31.80412&lon=34.65531&lang=he", USER);

        assert.equal(response.status, 200);
        assert.deepEqual((await response.json()).data, { place: "Ashdod, Israel", city: "Ashdod, Israel" });
        assert.deepEqual(lookups.at(-1), { latitude: 31.8, longitude: 34.66, language: "he", detail: "city" });
    });

    it("names the neighborhood when asked, from a finer position, with the city too", async () => {
        const response = await get("lat=31.80412&lon=34.65531&detail=neighborhood", USER);

        assert.deepEqual((await response.json()).data, { place: "Rova 2, Ashdod", city: "Ashdod, Israel" });
        assert.deepEqual(lookups.at(-1), { latitude: 31.804, longitude: 34.655, language: "en", detail: "neighborhood" });
    });

    it("needs a signed-in user", async () => {
        assert.equal((await get("lat=1&lon=1")).status, 401);
    });

    it("refuses a missing position or an unknown detail", async () => {
        assert.equal((await get("lat=1", USER)).status, 400);

        const response = await get("lat=1&lon=1&detail=street", USER);
        assert.equal(response.status, 400);
        assert.equal((await response.json()).code, "invalid_detail");
    });
});
