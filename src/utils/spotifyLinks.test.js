import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { getSpotifyTrackUrl } from "./spotifyLinks.js";

describe("getSpotifyTrackUrl", () => {
    it("links a track ID to its Spotify page", () => {
        assert.equal(getSpotifyTrackUrl("4uLU6hMCjMI75M1A2tKUQC"), "https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC");
        assert.equal(getSpotifyTrackUrl(" 4uLU6hMCjMI75M1A2tKUQC "), "https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC");
    });

    it("gives null without a valid ID", () => {
        for (const value of [null, undefined, "", 42, "short", "4uLU6hMCjMI75M1A2tKUQC/../x", "4uLU6hMCjMI75M1A2tKUQ!"]) {
            assert.equal(getSpotifyTrackUrl(value), null);
        }
    });
});
