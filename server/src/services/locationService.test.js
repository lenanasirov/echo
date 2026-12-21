import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
    CACHE_SIZE,
    LOOKUP_URL,
    MIN_GAP_MS,
    createLocationService,
    formatPlace,
    parseCoordinates,
    parseLanguage
} from "./locationService.js";

const ASHDOD = { address: { city: "Ashdod", state: "Southern District", country: "Israel" } };

function fakeLookup(bodies = [ASHDOD]) {
    const requests = [];
    let index = 0;

    return {
        requests,
        fetchImpl: async (url, options) => {
            requests.push({ url: new URL(url), options });
            const body = bodies[Math.min(index, bodies.length - 1)];
            index += 1;

            if (body instanceof Error) {
                throw body;
            }

            return { ok: body.status ? body.status < 400 : true, json: async () => body };
        }
    };
}

describe("parseCoordinates", () => {
    it("rounds to about a kilometre", () => {
        assert.deepEqual(parseCoordinates("31.80412", "34.65531"), { latitude: 31.8, longitude: 34.66 });
    });

    it("refuses missing or impossible positions", () => {
        for (const [lat, lon] of [[undefined, "1"], ["", "1"], ["x", "1"], ["91", "0"], ["0", "-181"]]) {
            assert.throws(() => parseCoordinates(lat, lon), { status: 400, code: "invalid_coordinates" });
        }
    });
});

describe("parseLanguage", () => {
    it("keeps language tags and falls back to English", () => {
        assert.equal(parseLanguage("he"), "he");
        assert.equal(parseLanguage("en-US"), "en-US");
        assert.equal(parseLanguage("he,en;q=0.9"), "en");
        assert.equal(parseLanguage(undefined), "en");
    });
});

describe("formatPlace", () => {
    it("names the town and the country", () => {
        assert.equal(formatPlace(ASHDOD.address), "Ashdod, Israel");
        assert.equal(formatPlace({ village: "Nir Am", country: "Israel" }), "Nir Am, Israel");
    });

    it("uses a bigger area out of town, and null with nothing", () => {
        assert.equal(formatPlace({ county: "Hof Ashkelon", country: "Israel" }), "Hof Ashkelon, Israel");
        assert.equal(formatPlace({ country: "Israel" }), "Israel");
        assert.equal(formatPlace({}), null);
        assert.equal(formatPlace(undefined), null);
    });
});

describe("createLocationService", () => {
    it("asks OpenStreetMap for the town, naming the app", async () => {
        const lookup = fakeLookup();
        const service = createLocationService({ fetchImpl: lookup.fetchImpl, userAgent: "Echo test", wait: async () => {} });

        assert.equal(await service.findPlace({ latitude: 31.8, longitude: 34.66, language: "he" }), "Ashdod, Israel");

        const [{ url, options }] = lookup.requests;
        assert.equal(`${url.origin}${url.pathname}`, LOOKUP_URL);
        assert.equal(url.searchParams.get("lat"), "31.8");
        assert.equal(url.searchParams.get("lon"), "34.66");
        assert.equal(url.searchParams.get("zoom"), "10");
        assert.equal(url.searchParams.get("accept-language"), "he");
        assert.equal(options.headers["User-Agent"], "Echo test");
    });

    it("keeps answers instead of asking again", async () => {
        const lookup = fakeLookup();
        const service = createLocationService({ fetchImpl: lookup.fetchImpl, wait: async () => {} });

        await service.findPlace({ latitude: 31.8, longitude: 34.66 });
        await service.findPlace({ latitude: 31.8, longitude: 34.66 });
        assert.equal(lookup.requests.length, 1);

        await service.findPlace({ latitude: 31.8, longitude: 34.66, language: "he" });
        assert.equal(lookup.requests.length, 2);
    });

    it("forgets the oldest answers past its size", async () => {
        const lookup = fakeLookup();
        const service = createLocationService({ fetchImpl: lookup.fetchImpl, wait: async () => {} });

        for (let index = 0; index <= CACHE_SIZE; index += 1) {
            await service.findPlace({ latitude: 0, longitude: index / 100 });
        }

        await service.findPlace({ latitude: 0, longitude: 0 });
        assert.equal(lookup.requests.length, CACHE_SIZE + 2);
    });

    it("waits a second between lookups", async () => {
        const lookup = fakeLookup();
        let clock = 0;
        const waits = [];
        const service = createLocationService({
            fetchImpl: lookup.fetchImpl,
            now: () => clock,
            wait: async (ms) => {
                waits.push(ms);
                clock += ms;
            }
        });

        await Promise.all([
            service.findPlace({ latitude: 1, longitude: 1 }),
            service.findPlace({ latitude: 2, longitude: 2 })
        ]);

        assert.deepEqual(waits, [MIN_GAP_MS]);
    });

    it("is a 502 when the lookup fails, and the next one still runs", async () => {
        const lookup = fakeLookup([new Error("offline"), { status: 500 }, ASHDOD]);
        const service = createLocationService({ fetchImpl: lookup.fetchImpl, wait: async () => {} });

        await assert.rejects(service.findPlace({ latitude: 1, longitude: 1 }), { status: 502, code: "location_lookup_failed" });
        await assert.rejects(service.findPlace({ latitude: 1, longitude: 1 }), { status: 502 });
        assert.equal(await service.findPlace({ latitude: 1, longitude: 1 }), "Ashdod, Israel");
    });
});
