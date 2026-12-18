import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { playsOnSpotifyApp } from "./spotifyPlaybackMode.js";

const DESKTOP = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1";
const ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
const IPAD = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15";

describe("playsOnSpotifyApp", () => {
    it("plays in the page on a secure desktop browser", () => {
        assert.equal(playsOnSpotifyApp({ isSecureContext: true, userAgent: DESKTOP, platform: "Win32" }), false);
        assert.equal(playsOnSpotifyApp({ isSecureContext: true, userAgent: IPAD, platform: "MacIntel", maxTouchPoints: 0 }), false);
    });

    it("plays on the Spotify app on phones and tablets", () => {
        assert.equal(playsOnSpotifyApp({ userAgent: IPHONE, platform: "iPhone", maxTouchPoints: 5 }), true);
        assert.equal(playsOnSpotifyApp({ userAgent: ANDROID, platform: "Linux armv8l", maxTouchPoints: 5 }), true);
        assert.equal(playsOnSpotifyApp({ userAgent: IPAD, platform: "MacIntel", maxTouchPoints: 5 }), true);
        assert.equal(playsOnSpotifyApp({ userAgent: DESKTOP, mobile: true }), true);
    });

    it("plays on the Spotify app on a page that isn't secure", () => {
        assert.equal(playsOnSpotifyApp({ isSecureContext: false, userAgent: DESKTOP, platform: "Win32" }), true);
    });
});
