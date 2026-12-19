import { parseSpotifyTokenEncryptionKey } from "../services/spotifyTokenCrypto.js";

// All of these are needed for Spotify search, connection, and playback.
// If any is missing, Echo runs with Spotify features disabled.
export const SPOTIFY_ENV_VARIABLES = [
    "SPOTIFY_CLIENT_ID",
    "SPOTIFY_CLIENT_SECRET",
    "SPOTIFY_REDIRECT_URI",
    "SPOTIFY_USER_SCOPES",
    "SPOTIFY_TOKEN_ENCRYPTION_KEY"
];

export function readSpotifyConfig(source = process.env) {
    const value = (name) => {
        const raw = source[name];
        return typeof raw === "string" && raw.trim() ? raw.trim() : null;
    };
    const missingVariables = SPOTIFY_ENV_VARIABLES.filter((name) => !value(name));
    const rawKey = value("SPOTIFY_TOKEN_ENCRYPTION_KEY");

    return {
        configured: missingVariables.length === 0,
        missingVariables,
        clientId: value("SPOTIFY_CLIENT_ID"),
        clientSecret: value("SPOTIFY_CLIENT_SECRET"),
        // One or more redirect URIs, separated by spaces or commas: one for
        // each address Echo is opened from (such as the computer and a
        // phone's https address). The first is the default.
        redirectUris: (value("SPOTIFY_REDIRECT_URI") ?? "").split(/[\s,]+/).filter(Boolean),
        userScopes: value("SPOTIFY_USER_SCOPES"),
        // A missing key disables Spotify; a present but invalid key is a
        // configuration error and still stops the server.
        tokenEncryptionKey: rawKey ? parseSpotifyTokenEncryptionKey(rawKey) : null
    };
}
