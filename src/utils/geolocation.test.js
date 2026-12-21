import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { getCurrentPosition } from "./geolocation.js";

const fakeGeolocation = (outcome) => ({
    getCurrentPosition(onSuccess, onError, options) {
        this.options = options;
        if (outcome.coords) {
            onSuccess(outcome);
        } else {
            onError(outcome);
        }
    }
});

describe("getCurrentPosition", () => {
    it("gives the latitude and longitude, asking for a rough, recent position", async () => {
        const geolocation = fakeGeolocation({ coords: { latitude: 31.8, longitude: 34.65, accuracy: 20 } });

        assert.deepEqual(await getCurrentPosition(geolocation), { latitude: 31.8, longitude: 34.65 });
        assert.equal(geolocation.options.enableHighAccuracy, false);
        assert.ok(geolocation.options.maximumAge > 0);
    });

    it("says why it failed", async () => {
        await assert.rejects(getCurrentPosition(fakeGeolocation({ code: 1 })), { code: "blocked" });
        await assert.rejects(getCurrentPosition(fakeGeolocation({ code: 2 })), { code: "unavailable" });
        await assert.rejects(getCurrentPosition(fakeGeolocation({ code: 3 })), { code: "unavailable" });
        await assert.rejects(getCurrentPosition(null), { code: "unsupported" });
    });
});
