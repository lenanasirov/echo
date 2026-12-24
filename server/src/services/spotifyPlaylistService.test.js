import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
    chunk,
    createSpotifyPlaylistService,
    describeRecapPlaylist,
    hasScope
} from "./spotifyPlaylistService.js";

const TRACK = (n) => String(n).padStart(22, "a");

function jsonResponse(status, data, headers = {}) {
    return {
        status,
        ok: status >= 200 && status < 300,
        headers: { get: (name) => headers[name.toLowerCase()] ?? null },
        json: async () => data
    };
}

/**
 * A service with a fake Spotify. `routes` maps "METHOD path" to a status
 * (or a function returning a response); anything else answers 404.
 */
function setup({
    status = { connected: true, spotifyUserId: "spotify-user", scope: "streaming playlist-modify-private" },
    trackIds = [TRACK(1), TRACK(2)],
    isComplete = true,
    routes = {}
} = {}) {
    const calls = [];
    const fetchImpl = async (url, options) => {
        const path = url.replace("https://api.spotify.com/v1", "");
        const key = `${options.method} ${path}`;
        calls.push({ key, body: JSON.parse(options.body), auth: options.headers.Authorization });
        const route = routes[key] ?? routes[`${options.method} ${path.replace(/^\/playlists\/[^/]+/, "/playlists/:id")}`];
        if (typeof route === "function") return route();
        if (typeof route === "number") return jsonResponse(route, route < 300 ? {} : { error: {} });
        return jsonResponse(404, { error: { status: 404 } });
    };
    const songRequests = [];
    const service = createSpotifyPlaylistService({
        sessionService: {
            getStatus: async () => status,
            getAccessToken: async () => ({ accessToken: "token-1" })
        },
        getRecapSongs: async (userId, { year }) => {
            songRequests.push({ userId, year });
            return { year: Number(year), isComplete, trackIds };
        },
        fetchImpl
    });
    return { service, calls, songRequests };
}

const created = () => jsonResponse(201, { id: "pl1", external_urls: { spotify: "https://open.spotify.com/playlist/pl1" } });

describe("spotify playlist helpers", () => {
    it("reads granted scopes word by word", () => {
        assert.equal(hasScope("streaming playlist-modify-private", "playlist-modify-private"), true);
        assert.equal(hasScope("playlist-modify-private-x", "playlist-modify-private"), false);
        assert.equal(hasScope(null, "playlist-modify-private"), false);
    });

    it("names the playlist after the year", () => {
        assert.equal(describeRecapPlaylist(2026, true).name, "My 2026 on Echo");
        assert.match(describeRecapPlaylist(2026, false).description, /so far/);
        assert.doesNotMatch(describeRecapPlaylist(2025, true).description, /so far/);
    });

    it("splits a list into pieces", () => {
        assert.deepEqual(chunk([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
        assert.deepEqual(chunk([], 100), []);
    });
});

describe("createRecapPlaylist", () => {
    it("creates a private playlist and adds the songs in order", async () => {
        const { service, calls, songRequests } = setup({
            routes: { "POST /me/playlists": created, "POST /playlists/:id/items": 201 }
        });

        const result = await service.createRecapPlaylist(7, { year: "2026" });

        assert.deepEqual(result, { name: "My 2026 on Echo", url: "https://open.spotify.com/playlist/pl1", songCount: 2 });
        assert.deepEqual(songRequests, [{ userId: 7, year: "2026" }]);
        assert.equal(calls[0].key, "POST /me/playlists");
        assert.equal(calls[0].body.public, false);
        assert.equal(calls[0].auth, "Bearer token-1");
        assert.equal(calls[1].key, "POST /playlists/pl1/items");
        assert.deepEqual(calls[1].body.uris, [`spotify:track:${TRACK(1)}`, `spotify:track:${TRACK(2)}`]);
    });

    it("adds at most 100 songs per request", async () => {
        const trackIds = Array.from({ length: 150 }, (_, i) => TRACK(i));
        const { service, calls } = setup({
            trackIds,
            routes: { "POST /me/playlists": created, "POST /playlists/:id/items": 201 }
        });

        const result = await service.createRecapPlaylist(7, { year: "2026" });

        assert.equal(result.songCount, 150);
        const adds = calls.filter((call) => call.key.endsWith("/items"));
        assert.deepEqual(adds.map((call) => call.body.uris.length), [100, 50]);
        assert.equal(adds[1].body.uris[0], `spotify:track:${TRACK(100)}`);
    });

    it("falls back to Spotify's older playlist endpoints", async () => {
        const { service, calls } = setup({
            trackIds: Array.from({ length: 101 }, (_, i) => TRACK(i)),
            routes: { "POST /users/spotify-user/playlists": created, "POST /playlists/:id/tracks": 201 }
        });

        await service.createRecapPlaylist(7, { year: "2026" });

        assert.deepEqual(calls.map((call) => call.key), [
            "POST /me/playlists",
            "POST /users/spotify-user/playlists",
            "POST /playlists/pl1/items",
            "POST /playlists/pl1/tracks",
            // Once the older path answered, it's used for the rest.
            "POST /playlists/pl1/tracks"
        ]);
    });

    it("asks to reconnect when Spotify isn't connected or lacks the playlist scope", async () => {
        await assert.rejects(
            setup({ status: { connected: false } }).service.createRecapPlaylist(7, { year: "2026" }),
            { status: 401, code: "spotify_reauthorization_required" }
        );

        const { service, calls, songRequests } = setup({ status: { connected: true, scope: "streaming" } });
        await assert.rejects(service.createRecapPlaylist(7, { year: "2026" }), { status: 403, code: "spotify_scope_missing" });
        assert.equal(calls.length, 0);
        assert.equal(songRequests.length, 0);
    });

    it("tries when the granted scope is unknown", async () => {
        const { service } = setup({
            status: { connected: true, spotifyUserId: "u", scope: null },
            routes: { "POST /me/playlists": created, "POST /playlists/:id/items": 201 }
        });

        assert.equal((await service.createRecapPlaylist(7, { year: "2026" })).songCount, 2);
    });

    it("says so when the year has no Spotify songs, without calling Spotify", async () => {
        const { service, calls } = setup({ trackIds: [] });

        await assert.rejects(service.createRecapPlaylist(7, { year: "2026" }), { status: 422, code: "no_spotify_songs" });
        assert.equal(calls.length, 0);
    });

    it("turns Spotify's errors into messages for the user", async () => {
        const cases = [
            [401, 401, "spotify_reauthorization_required"],
            [403, 403, "spotify_playlist_forbidden"],
            [500, 502, "spotify_playlist_failed"]
        ];

        for (const [spotifyStatus, status, code] of cases) {
            const { service } = setup({ routes: { "POST /me/playlists": spotifyStatus } });
            await assert.rejects(service.createRecapPlaylist(7, { year: "2026" }), { status, code });
        }

        const limited = setup({ routes: { "POST /me/playlists": () => jsonResponse(429, {}, { "retry-after": "30" }) } });
        await assert.rejects(limited.service.createRecapPlaylist(7, { year: "2026" }), {
            status: 429,
            code: "spotify_rate_limited",
            retryAfterSeconds: 30
        });
    });

    it("treats a network failure as Spotify being unavailable", async () => {
        const service = createSpotifyPlaylistService({
            sessionService: {
                getStatus: async () => ({ connected: true, scope: "playlist-modify-private" }),
                getAccessToken: async () => ({ accessToken: "t" })
            },
            getRecapSongs: async () => ({ year: 2026, isComplete: true, trackIds: [TRACK(1)] }),
            fetchImpl: async () => { throw new Error("offline"); }
        });

        await assert.rejects(service.createRecapPlaylist(7, { year: "2026" }), { status: 502, code: "spotify_playlist_failed" });
    });

    it("links only to open.spotify.com", async () => {
        const { service } = setup({
            routes: {
                "POST /me/playlists": () => jsonResponse(201, { id: "pl9", external_urls: { spotify: "https://evil.example/pl9" } }),
                "POST /playlists/:id/items": 201
            }
        });

        assert.equal((await service.createRecapPlaylist(7, { year: "2026" })).url, "https://open.spotify.com/playlist/pl9");
    });
});
