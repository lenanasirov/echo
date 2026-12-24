import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readSpotifyConfig, SPOTIFY_ENV_VARIABLES } from "./spotifyConfig.js";

const VALID_KEY = "a".repeat(64);

function completeEnv(overrides = {}) {
    return {
        SPOTIFY_CLIENT_ID: "client-id",
        SPOTIFY_CLIENT_SECRET: "client-secret",
        SPOTIFY_REDIRECT_URI: "http://127.0.0.1:5173/spotify/callback",
        SPOTIFY_USER_SCOPES: "streaming user-read-email",
        SPOTIFY_TOKEN_ENCRYPTION_KEY: VALID_KEY,
        ...overrides
    };
}

describe("Spotify configuration", () => {
    it("is configured when every variable is present", () => {
        const config = readSpotifyConfig(completeEnv());
        assert.equal(config.configured, true);
        assert.deepEqual(config.missingVariables, []);
        assert.equal(config.clientId, "client-id");
        assert.ok(Buffer.isBuffer(config.tokenEncryptionKey));
        assert.equal(config.tokenEncryptionKey.length, 32);
    });

    it("always asks for the playlist scope, once", () => {
        assert.equal(
            readSpotifyConfig(completeEnv()).userScopes,
            "streaming user-read-email playlist-modify-private"
        );
        assert.equal(
            readSpotifyConfig(completeEnv({ SPOTIFY_USER_SCOPES: "playlist-modify-private  streaming" })).userScopes,
            "playlist-modify-private streaming"
        );
    });

    it("reads one or more redirect URIs", () => {
        assert.deepEqual(readSpotifyConfig(completeEnv()).redirectUris, ["http://127.0.0.1:5173/spotify/callback"]);
        assert.deepEqual(
            readSpotifyConfig(completeEnv({
                SPOTIFY_REDIRECT_URI: "http://127.0.0.1:5173/spotify/callback  https://pc.tailnet.ts.net:8443/spotify/callback,"
            })).redirectUris,
            ["http://127.0.0.1:5173/spotify/callback", "https://pc.tailnet.ts.net:8443/spotify/callback"]
        );
        assert.deepEqual(readSpotifyConfig({}).redirectUris, []);
    });

    it("is not configured, and names what is missing, when variables are absent", () => {
        const config = readSpotifyConfig({});
        assert.equal(config.configured, false);
        assert.deepEqual(config.missingVariables, SPOTIFY_ENV_VARIABLES);
        assert.equal(config.tokenEncryptionKey, null);
    });

    it("treats empty and whitespace-only values as missing", () => {
        const config = readSpotifyConfig(completeEnv({
            SPOTIFY_REDIRECT_URI: "",
            SPOTIFY_USER_SCOPES: "   "
        }));
        assert.equal(config.configured, false);
        assert.deepEqual(config.missingVariables, ["SPOTIFY_REDIRECT_URI", "SPOTIFY_USER_SCOPES"]);
    });

    it("runs without an encryption key, with Spotify disabled", () => {
        const config = readSpotifyConfig(completeEnv({ SPOTIFY_TOKEN_ENCRYPTION_KEY: undefined }));
        assert.equal(config.configured, false);
        assert.deepEqual(config.missingVariables, ["SPOTIFY_TOKEN_ENCRYPTION_KEY"]);
    });

    it("still rejects an encryption key that is present but invalid", () => {
        assert.throws(
            () => readSpotifyConfig(completeEnv({ SPOTIFY_TOKEN_ENCRYPTION_KEY: "not-a-valid-key" })),
            /SPOTIFY_TOKEN_ENCRYPTION_KEY is missing or invalid/
        );
    });

    it("does not include secret values in the invalid-key error", () => {
        const badKey = "z".repeat(64);
        assert.throws(
            () => readSpotifyConfig(completeEnv({ SPOTIFY_TOKEN_ENCRYPTION_KEY: badKey })),
            (error) => {
                assert.equal(error.message.includes(badKey), false);
                assert.equal(error.message.includes("client-secret"), false);
                return true;
            }
        );
    });
});
