import assert from "node:assert/strict";
import { describe, it, beforeEach, afterEach } from "node:test";
import { createSpotifySearchService } from "./spotifyService.js";

const CLIENT_ID = "test-client-id";
const CLIENT_SECRET = "test-client-secret-value";

function json(status, body, headers = {}) {
    return new Response(JSON.stringify(body), {
        status,
        headers: { "Content-Type": "application/json", ...headers }
    });
}

function tokenResponse(accessToken = "app-token-1", expiresIn = 3600) {
    return json(200, { access_token: accessToken, token_type: "Bearer", expires_in: expiresIn });
}

function track(overrides = {}) {
    return {
        id: "track-1",
        name: "Night Drive",
        artists: [{ name: "Artist One" }],
        album: { images: [{ url: "https://i.scdn.co/image/large" }, { url: "https://i.scdn.co/image/small" }] },
        external_urls: { spotify: "https://open.spotify.com/track/track-1" },
        preview_url: null,
        ...overrides
    };
}

function searchResponse(items) {
    return json(200, { tracks: { items } });
}

/**
 * Scripted fetch: each call takes the next handler from `script`.
 * Records URLs and options so tests can assert what was sent.
 */
function harness(script, { now = () => 1_000_000, clientId = CLIENT_ID, clientSecret = CLIENT_SECRET } = {}) {
    const calls = [];
    const fetchImpl = async (url, options = {}) => {
        calls.push({ url: String(url), options });
        const next = script.shift();
        if (!next) throw new Error(`Unexpected fetch: ${url}`);
        return next(url, options);
    };
    const service = createSpotifySearchService({ clientId, clientSecret, fetchImpl, now });
    return { service, calls };
}

let priorConsoleError;
beforeEach(() => {
    priorConsoleError = console.error;
    console.error = () => {};
});
afterEach(() => {
    console.error = priorConsoleError;
});

describe("Spotify song search service", () => {
    it("returns normalized tracks", async () => {
        const { service, calls } = harness([
            () => tokenResponse(),
            () => searchResponse([track()])
        ]);

        const results = await service.searchTracks("night drive");

        assert.deepEqual(results, [{
            id: "track-1",
            title: "Night Drive",
            artist: "Artist One",
            albumArtUrl: "https://i.scdn.co/image/large",
            spotifyUrl: "https://open.spotify.com/track/track-1",
            previewUrl: null
        }]);

        const searchUrl = new URL(calls[1].url);
        assert.equal(searchUrl.pathname, "/v1/search");
        assert.equal(searchUrl.searchParams.get("q"), "night drive");
        assert.equal(searchUrl.searchParams.get("type"), "track");
        assert.equal(searchUrl.searchParams.get("limit"), "10");
        assert.equal(calls[1].options.headers.Authorization, "Bearer app-token-1");
    });

    it("uses the Client Credentials flow with Basic auth", async () => {
        const { service, calls } = harness([
            () => tokenResponse(),
            () => searchResponse([])
        ]);

        await service.searchTracks("anything");

        const tokenCall = calls[0];
        assert.equal(tokenCall.url, "https://accounts.spotify.com/api/token");
        assert.equal(tokenCall.options.method, "POST");
        assert.equal(
            tokenCall.options.headers.Authorization,
            `Basic ${Buffer.from(`${CLIENT_ID}:${CLIENT_SECRET}`).toString("base64")}`
        );
        assert.equal(tokenCall.options.body.get("grant_type"), "client_credentials");
    });

    it("joins multiple artists into one string", async () => {
        const { service } = harness([
            () => tokenResponse(),
            () => searchResponse([track({ artists: [{ name: "A" }, { name: "B" }, { name: "C" }] })])
        ]);

        const [result] = await service.searchTracks("collab");
        assert.equal(result.artist, "A, B, C");
    });

    it("returns null artwork when the album has no images", async () => {
        const { service } = harness([
            () => tokenResponse(),
            () => searchResponse([
                track({ id: "no-images", album: { images: [] } }),
                track({ id: "no-album", album: undefined })
            ])
        ]);

        const results = await service.searchTracks("rare");
        assert.equal(results[0].albumArtUrl, null);
        assert.equal(results[1].albumArtUrl, null);
    });

    it("returns an empty array when nothing matches", async () => {
        const { service } = harness([
            () => tokenResponse(),
            () => json(200, { tracks: { items: [] } })
        ]);
        assert.deepEqual(await service.searchTracks("zzzzzz"), []);
    });

    it("returns an empty array when Spotify omits the tracks object", async () => {
        const { service } = harness([
            () => tokenResponse(),
            () => json(200, {})
        ]);
        assert.deepEqual(await service.searchTracks("zzzzzz"), []);
    });

    it("reuses the cached app token until shortly before it expires", async () => {
        let time = 1_000_000;
        const { service, calls } = harness([
            () => tokenResponse("token-a", 3600),
            () => searchResponse([]),
            () => searchResponse([]),
            () => tokenResponse("token-b", 3600),
            () => searchResponse([])
        ], { now: () => time });

        await service.searchTracks("one");
        time += 30 * 60_000;
        await service.searchTracks("two");
        assert.equal(calls.length, 3, "second search reuses the cached token");
        assert.equal(calls[2].options.headers.Authorization, "Bearer token-a");

        // Within 60 seconds of expiry, a new token is requested.
        time = 1_000_000 + 3600 * 1000 - 30_000;
        await service.searchTracks("three");
        assert.equal(calls[3].url, "https://accounts.spotify.com/api/token");
        assert.equal(calls[4].options.headers.Authorization, "Bearer token-b");
    });

    it("clears the cached token and retries once after a 401", async () => {
        const { service, calls } = harness([
            () => tokenResponse("revoked-token"),
            () => json(401, { error: { status: 401, message: "The access token expired" } }),
            () => tokenResponse("fresh-token"),
            () => searchResponse([track()])
        ]);

        const results = await service.searchTracks("retry");
        assert.equal(results.length, 1);
        assert.equal(calls.length, 4);
        assert.equal(calls[3].options.headers.Authorization, "Bearer fresh-token");
    });

    it("fails with 502 when Spotify keeps returning 401", async () => {
        const { service } = harness([
            () => tokenResponse("a"),
            () => json(401, {}),
            () => tokenResponse("b"),
            () => json(401, {})
        ]);

        await assert.rejects(service.searchTracks("still 401"), { status: 502 });
    });

    it("returns 429 when Spotify rate-limits the search", async () => {
        const { service } = harness([
            () => tokenResponse(),
            () => json(429, {}, { "Retry-After": "5" })
        ]);

        await assert.rejects(service.searchTracks("busy"), {
            status: 429,
            message: "Spotify search rate limit reached. Please try again later."
        });
    });

    it("returns 429 when Spotify rate-limits the token request", async () => {
        const { service } = harness([() => json(429, {})]);
        await assert.rejects(service.searchTracks("busy"), { status: 429 });
    });

    it("returns 502 for other Spotify errors", async () => {
        const { service } = harness([
            () => tokenResponse(),
            () => json(500, { error: "server_error" })
        ]);

        await assert.rejects(service.searchTracks("broken"), {
            status: 502,
            message: "Unable to search Spotify tracks."
        });
    });

    it("returns 502 when the app token request fails", async () => {
        const { service } = harness([() => json(400, { error: "invalid_client" })]);
        await assert.rejects(service.searchTracks("bad credentials"), {
            status: 502,
            message: "Unable to authenticate with Spotify."
        });
    });

    it("returns 504 when Spotify times out", async () => {
        const timeout = Object.assign(new Error("The operation was aborted due to timeout"), { name: "TimeoutError" });
        const { service } = harness([() => { throw timeout; }]);

        await assert.rejects(service.searchTracks("slow"), (error) => {
            assert.equal(error.status, 504);
            assert.equal(error.message, "Spotify took too long to respond. Please try again.");
            return true;
        });
    });

    it("returns 502 on a network failure", async () => {
        const { service } = harness([() => { throw new TypeError("fetch failed"); }]);
        await assert.rejects(service.searchTracks("offline"), {
            status: 502,
            message: "Unable to reach Spotify. Please try again."
        });
    });

    it("sends every Spotify request with a timeout signal", async () => {
        const { service, calls } = harness([
            () => tokenResponse(),
            () => searchResponse([])
        ]);
        await service.searchTracks("signals");
        for (const call of calls) {
            assert.ok(call.options.signal instanceof AbortSignal);
        }
    });

    it("returns 503 spotify_not_configured without client credentials", async () => {
        for (const credentials of [{ clientId: null }, { clientSecret: "" }]) {
            const { service, calls } = harness([], credentials);
            await assert.rejects(service.searchTracks("anything"), {
                status: 503,
                code: "spotify_not_configured"
            });
            assert.equal(calls.length, 0, "no request is sent to Spotify");
        }
    });

    it("never includes credentials or tokens in error messages", async () => {
        const failures = [
            () => json(400, { error: "invalid_client" }),
            () => { throw new TypeError("fetch failed"); }
        ];
        for (const failure of failures) {
            const { service } = harness([failure]);
            await assert.rejects(service.searchTracks("secret check"), (error) => {
                assert.equal(error.message.includes(CLIENT_SECRET), false);
                assert.equal(error.message.includes(CLIENT_ID), false);
                return true;
            });
        }

        const { service } = harness([
            () => tokenResponse("secret-app-token"),
            () => json(500, {})
        ]);
        await assert.rejects(service.searchTracks("secret check"), (error) => {
            assert.equal(error.message.includes("secret-app-token"), false);
            return true;
        });
    });
});

describe("getTrackArtist", () => {
    const TRACK_ID = "4uLU6hMCjMI75M1A2tKUQC";

    function setup(routes) {
        const calls = [];
        const reply = (status, data) => ({ ok: status < 300, status, json: async () => data });
        const service = createSpotifySearchService({
            clientId: "id",
            clientSecret: "secret",
            fetchImpl: async (url) => {
                calls.push(url);
                if (url.startsWith("https://accounts.spotify.com")) return reply(200, { access_token: "t", expires_in: 3600 });
                const path = url.replace("https://api.spotify.com/v1", "");
                const route = routes[path];
                return route ? reply(...route) : reply(404, {});
            }
        });
        return { service, calls };
    }

    it("finds the named artist on the track, with their photo and link", async () => {
        const { service, calls } = setup({
            [`/tracks/${TRACK_ID}`]: [200, { artists: [{ id: "a1", name: "KAROL G" }, { id: "a2", name: "Judeline" }] }],
            "/artists/a2": [200, { name: "Judeline", images: [{ url: "https://i.scdn.co/big" }], external_urls: { spotify: "https://open.spotify.com/artist/a2" } }]
        });

        assert.deepEqual(await service.getTrackArtist(TRACK_ID, "judeline"), {
            name: "Judeline",
            imageUrl: "https://i.scdn.co/big",
            spotifyUrl: "https://open.spotify.com/artist/a2"
        });

        // Asked again soon, it comes from the short-lived cache.
        const before = calls.length;
        await service.getTrackArtist(TRACK_ID, "Judeline");
        assert.equal(calls.length, before);
    });

    it("falls back to the first artist, and to no photo", async () => {
        const { service } = setup({
            [`/tracks/${TRACK_ID}`]: [200, { artists: [{ id: "a1", name: "KAROL G" }] }],
            "/artists/a1": [200, { name: "KAROL G", images: [] }]
        });

        assert.deepEqual(await service.getTrackArtist(TRACK_ID, "Someone else"), {
            name: "KAROL G",
            imageUrl: null,
            spotifyUrl: "https://open.spotify.com/artist/a1"
        });
    });

    it("skips a malformed track ID without calling Spotify, and fails on Spotify errors", async () => {
        const { service, calls } = setup({});

        assert.equal(await service.getTrackArtist("../me", "x"), null);
        assert.equal(calls.length, 0);
        await assert.rejects(service.getTrackArtist(TRACK_ID, "x"), { status: 502 });
    });
});
