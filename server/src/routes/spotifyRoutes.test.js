import assert from "node:assert/strict";
import { describe, it, before, after } from "node:test";
import express from "express";
import cookieParser from "cookie-parser";

import { createSpotifyRouter } from "./spotifyRoutes.js";
import { readSpotifyConfig } from "../config/spotifyConfig.js";

const CONFIGURED = readSpotifyConfig({
    SPOTIFY_CLIENT_ID: "client-id",
    SPOTIFY_CLIENT_SECRET: "client-secret",
    SPOTIFY_REDIRECT_URI: "http://127.0.0.1:5173/spotify/callback",
    SPOTIFY_USER_SCOPES: "streaming",
    SPOTIFY_TOKEN_ENCRYPTION_KEY: "b".repeat(64)
});
const NOT_CONFIGURED = readSpotifyConfig({});

// Satisfies the OAuth and session services' constructor checks.
const connectionService = Object.fromEntries([
    "saveUserSpotifyOAuthState",
    "consumeUserSpotifyOAuthState",
    "upsertUserSpotifyConnection",
    "getUserSpotifyConnection",
    "getUserSpotifyRefreshTokenSnapshot",
    "rotateUserSpotifyRefreshTokenIfUnchanged",
    "deleteUserSpotifyConnectionIfUnchanged",
    "deleteUserSpotifyConnection"
].map((name) => [name, async () => null]));

// Test double for the JWT middleware: the "x-test-user" header logs in.
function fakeAuthenticate(req, res, next) {
    const userId = req.get("x-test-user");
    if (!userId) {
        return res.status(401).json({ success: false, message: "Authentication required." });
    }
    req.user = { id: Number(userId) };
    return next();
}

async function startServer(router) {
    const app = express();
    app.use(cookieParser());
    app.use("/api/spotify", router);
    const server = await new Promise((resolve) => {
        const listening = app.listen(0, "127.0.0.1", () => resolve(listening));
    });
    const { port } = server.address();
    return { server, baseUrl: `http://127.0.0.1:${port}/api/spotify` };
}

const asUser = { headers: { "x-test-user": "7" } };

describe("Spotify router — authentication", () => {
    let server, baseUrl;

    before(async () => {
        // The real JWT middleware: no cookie means 401 before any Spotify work.
        ({ server, baseUrl } = await startServer(createSpotifyRouter({
            config: CONFIGURED,
            connectionService,
            fetchImpl: async () => { throw new Error("Spotify must not be called"); }
        })));
    });
    after(() => server.close());

    for (const [method, path] of [
        ["GET", "/search?q=test"],
        ["POST", "/connect"],
        ["POST", "/callback"],
        ["GET", "/status"],
        ["GET", "/access-token"],
        ["DELETE", "/connection"]
    ]) {
        it(`${method} ${path.split("?")[0]} requires an Echo login`, async () => {
            const response = await fetch(`${baseUrl}${path}`, { method });
            assert.equal(response.status, 401);
        });
    }
});

describe("Spotify router — not configured", () => {
    let server, baseUrl;

    before(async () => {
        ({ server, baseUrl } = await startServer(createSpotifyRouter({
            config: NOT_CONFIGURED,
            authenticate: fakeAuthenticate
        })));
    });
    after(() => server.close());

    for (const [method, path] of [
        ["GET", "/search?q=test"],
        ["POST", "/connect"],
        ["GET", "/status"],
        ["GET", "/access-token"],
        ["DELETE", "/connection"]
    ]) {
        it(`${method} ${path.split("?")[0]} returns 503 spotify_not_configured`, async () => {
            const response = await fetch(`${baseUrl}${path}`, { method, ...asUser });
            assert.equal(response.status, 503);
            assert.equal(response.headers.get("cache-control"), "no-store");
            const body = await response.json();
            assert.deepEqual(body, {
                success: false,
                code: "spotify_not_configured",
                message: "Spotify isn't set up on this Echo server."
            });
        });
    }

    it("still requires a login before reporting the configuration", async () => {
        const response = await fetch(`${baseUrl}/status`);
        assert.equal(response.status, 401);
    });

    it("refuses to build a configured router without a connection service", () => {
        assert.throws(
            () => createSpotifyRouter({ config: CONFIGURED, authenticate: fakeAuthenticate }),
            /connection service/
        );
    });
});

describe("Spotify router — search", () => {
    let server, baseUrl;
    let spotifyCalls = 0;

    before(async () => {
        const fetchImpl = async (url) => {
            spotifyCalls += 1;
            if (String(url).startsWith("https://accounts.spotify.com/api/token")) {
                return Response.json({ access_token: "app-token", expires_in: 3600 });
            }
            return Response.json({
                tracks: { items: [{ id: "t1", name: "Song", artists: [{ name: "Artist" }], album: { images: [] } }] }
            });
        };
        ({ server, baseUrl } = await startServer(createSpotifyRouter({
            config: CONFIGURED,
            connectionService,
            fetchImpl,
            authenticate: fakeAuthenticate
        })));
    });
    after(() => server.close());

    it("returns normalized tracks for a logged-in user", async () => {
        const response = await fetch(`${baseUrl}/search?q=${encodeURIComponent("  song  ")}`, asUser);
        assert.equal(response.status, 200);
        const body = await response.json();
        assert.equal(body.success, true);
        assert.deepEqual(body.data, [{
            id: "t1",
            title: "Song",
            artist: "Artist",
            albumArtUrl: null,
            spotifyUrl: null,
            previewUrl: null
        }]);
    });

    it("rejects an empty or whitespace-only query without calling Spotify", async () => {
        const callsBefore = spotifyCalls;
        for (const query of ["", "%20%20%20"]) {
            const response = await fetch(`${baseUrl}/search?q=${query}`, asUser);
            assert.equal(response.status, 400);
            assert.equal((await response.json()).message, "A search query is required.");
        }
        const missing = await fetch(`${baseUrl}/search`, asUser);
        assert.equal(missing.status, 400);
        assert.equal(spotifyCalls, callsBefore);
    });

    it("rejects a query longer than 100 characters", async () => {
        const response = await fetch(`${baseUrl}/search?q=${"a".repeat(101)}`, asUser);
        assert.equal(response.status, 400);
        assert.equal((await response.json()).message, "Search query must be 100 characters or fewer.");
    });

    it("accepts a query of exactly 100 characters", async () => {
        const response = await fetch(`${baseUrl}/search?q=${"a".repeat(100)}`, asUser);
        assert.equal(response.status, 200);
    });
});

describe("Spotify router — saving a Sound Journey as a playlist", () => {
    let server, baseUrl;
    const spotifyCalls = [];
    const songRequests = [];

    before(async () => {
        const app = express();
        app.use(express.json());
        app.use("/api/spotify", createSpotifyRouter({
            config: CONFIGURED,
            connectionService: {
                ...connectionService,
                getUserSpotifyConnection: async () => ({ spotifyUserId: "su", scope: "streaming playlist-modify-private" }),
                getUserSpotifyRefreshTokenSnapshot: async () => ({ refreshToken: "r", encryptedVersion: "v1" })
            },
            getRecapSongs: async (userId, { year }) => {
                songRequests.push({ userId, year });
                if (year === "2027") {
                    throw Object.assign(new Error("Not yet."), { status: 403, code: "recap_not_ready" });
                }
                return { year: Number(year), isComplete: false, trackIds: ["4uLU6hMCjMI75M1A2tKUQC"] };
            },
            authenticate: fakeAuthenticate,
            fetchImpl: async (url, options) => {
                spotifyCalls.push(`${options.method} ${url}`);
                const reply = (status, data) => ({ status, ok: status < 300, headers: { get: () => null }, json: async () => data });
                if (url.startsWith("https://accounts.spotify.com")) return reply(200, { access_token: "at", expires_in: 3600 });
                if (url.endsWith("/me/playlists")) return reply(201, { id: "pl1", external_urls: { spotify: "https://open.spotify.com/playlist/pl1" } });
                return reply(201, { snapshot_id: "s" });
            }
        }));
        server = await new Promise((resolve) => {
            const listening = app.listen(0, "127.0.0.1", () => resolve(listening));
        });
        baseUrl = `http://127.0.0.1:${server.address().port}/api/spotify`;
    });
    after(() => server.close());

    const post = (body, headers = asUser.headers) => fetch(`${baseUrl}/playlists/recap`, {
        method: "POST",
        headers: { ...headers, "content-type": "application/json" },
        body: JSON.stringify(body)
    });

    it("requires an Echo login", async () => {
        assert.equal((await post({ year: 2026 }, {})).status, 401);
    });

    it("creates the playlist for the signed-in user", async () => {
        const response = await post({ year: 2026, userId: 99 });
        assert.equal(response.status, 201);
        assert.equal(response.headers.get("cache-control"), "no-store");
        assert.deepEqual((await response.json()).data, {
            name: "My 2026 on Echo",
            url: "https://open.spotify.com/playlist/pl1",
            songCount: 1
        });
        // The user ID in the body is ignored; the year is read as text.
        assert.deepEqual(songRequests.at(-1), { userId: 7, year: "2026" });
        assert.ok(spotifyCalls.includes("POST https://api.spotify.com/v1/playlists/pl1/items"));
    });

    it("passes on the recap's own errors", async () => {
        const response = await post({ year: 2027 });
        assert.equal(response.status, 403);
        assert.equal((await response.json()).code, "recap_not_ready");
    });

    it("isn't there without a way to read the songs", async () => {
        const app = express();
        app.use(express.json());
        app.use("/api/spotify", createSpotifyRouter({ config: CONFIGURED, connectionService, authenticate: fakeAuthenticate }));
        const other = await new Promise((resolve) => {
            const listening = app.listen(0, "127.0.0.1", () => resolve(listening));
        });
        try {
            const response = await fetch(`http://127.0.0.1:${other.address().port}/api/spotify/playlists/recap`, {
                method: "POST",
                ...asUser
            });
            assert.equal(response.status, 404);
        } finally {
            other.close();
        }
    });
});
