import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createRemotePlayback, pickSpotifyDevice, toPlayerState } from "./spotifyRemotePlayback.js";

const phone = { id: "phone", name: "iPhone", type: "Smartphone", is_active: false, is_restricted: false };
const laptop = { id: "laptop", name: "Laptop", type: "Computer", is_active: true, is_restricted: false };
const echo = { id: "echo", name: "Echo Web Player", type: "Computer", is_active: true, is_restricted: false };

// A fetch that answers from a list of [status, body] and records requests.
function fakeFetch(replies) {
    const calls = [];
    const fetchImpl = async (url, options) => {
        calls.push({ url, method: options.method, body: options.body && JSON.parse(options.body), auth: options.headers.Authorization });
        const [status, body] = replies.shift() ?? [204, null];
        return { status, ok: status < 300, json: async () => body };
    };
    return { calls, fetchImpl };
}

const remote = (replies) => {
    const fake = fakeFetch(replies);
    return { ...fake, playback: createRemotePlayback({ getAccessToken: async () => "token", fetchImpl: fake.fetchImpl }) };
};

describe("pickSpotifyDevice", () => {
    it("prefers the Spotify app on a phone, then the active device", () => {
        assert.equal(pickSpotifyDevice([laptop, phone]).id, "phone");
        assert.equal(pickSpotifyDevice([{ ...phone, id: "p1" }, { ...phone, id: "p2", is_active: true }]).id, "p2");
        assert.equal(pickSpotifyDevice([{ ...laptop, is_active: false, id: "a" }, laptop]).id, "laptop");
    });

    it("skips Echo's own player and devices that can't be controlled", () => {
        assert.equal(pickSpotifyDevice([echo, { ...phone, is_restricted: true }]), null);
        assert.equal(pickSpotifyDevice([echo, laptop]).id, "laptop");
        assert.equal(pickSpotifyDevice(undefined), null);
    });
});

describe("toPlayerState", () => {
    it("matches the in-browser player's shape", () => {
        assert.deepEqual(
            toPlayerState({ is_playing: true, progress_ms: 1200, item: { id: "t1", name: "Song", duration_ms: 200000 } }),
            { paused: false, position: 1200, duration: 200000, track_window: { current_track: { id: "t1", name: "Song" } } }
        );
    });

    it("is null when nothing is playing", () => {
        assert.equal(toPlayerState(null), null);
        assert.equal(toPlayerState({ is_playing: false, item: null }), null);
    });
});

describe("createRemotePlayback", () => {
    it("plays the track from the start on the picked device", async () => {
        const { calls, playback } = remote([[200, { devices: [laptop, phone] }], [204, null]]);

        await playback.play("t1");

        assert.equal(calls[0].url, "https://api.spotify.com/v1/me/player/devices");
        assert.equal(calls[0].auth, "Bearer token");
        assert.equal(calls[1].url, "https://api.spotify.com/v1/me/player/play?device_id=phone");
        assert.equal(calls[1].method, "PUT");
        assert.deepEqual(calls[1].body, { uris: ["spotify:track:t1"], position_ms: 0 });
    });

    it("asks to open the Spotify app when there's no device", async () => {
        const { calls, playback } = remote([[200, { devices: [echo] }]]);

        await assert.rejects(playback.play("t1"), { code: "spotify_no_device", userMessage: /Open the Spotify app/ });
        assert.equal(calls.length, 1);
    });

    it("explains when Spotify Premium is needed", async () => {
        const { playback } = remote([[200, { devices: [phone] }], [403, { error: { status: 403, reason: "PREMIUM_REQUIRED" } }]]);

        await assert.rejects(playback.play("t1"), { code: "spotify_premium_required", userMessage: /Premium/ });
    });

    it("pauses, resumes and seeks the active device", async () => {
        const { calls, playback } = remote([]);

        await playback.pause();
        await playback.resume();
        await playback.seek(61234.6);

        assert.deepEqual(calls.map((call) => `${call.method} ${call.url.replace("https://api.spotify.com/v1/me/player", "")}`), [
            "PUT /pause",
            "PUT /play",
            "PUT /seek?position_ms=61235"
        ]);
    });

    it("treats pausing what's already paused as done", async () => {
        const { playback } = remote([[403, { error: { status: 403, reason: "UNKNOWN" } }]]);

        await playback.pause();
    });

    it("reads what's playing", async () => {
        const { playback } = remote([[200, { is_playing: false, progress_ms: 5, item: { id: "t2", duration_ms: 9 } }], [204, null]]);

        assert.equal((await playback.getState()).track_window.current_track.id, "t2");
        assert.equal(await playback.getState(), null);
    });
});
