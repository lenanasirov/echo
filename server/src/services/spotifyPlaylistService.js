/**
 * Saves a Sound Journey as a private playlist on the user's own Spotify
 * account. Uses the user's access token from the session service, so it
 * needs the playlist-modify-private scope (see config/spotifyConfig.js).
 *
 * Spotify moved its playlist endpoints in 2026 (POST /me/playlists and
 * /playlists/{id}/items); apps still on the older ones answer those with
 * 404, so each call falls back to the older path
 * (/users/{id}/playlists and /playlists/{id}/tracks).
 */
const API_URL = "https://api.spotify.com/v1";
const PLAYLIST_SCOPE = "playlist-modify-private";
// Spotify adds at most 100 items per request.
const ITEMS_PER_REQUEST = 100;

export class SpotifyPlaylistError extends Error {
    constructor(message, status = 502, code = "spotify_playlist_failed", retryAfterSeconds = null) {
        super(message);
        this.name = "SpotifyPlaylistError";
        this.status = status;
        this.code = code;
        this.retryAfterSeconds = retryAfterSeconds;
    }
}

/** True when a granted scope string includes `scope`. */
export function hasScope(granted, scope) {
    return typeof granted === "string" && granted.split(/\s+/).includes(scope);
}

/** The playlist's name and description for one year. */
export function describeRecapPlaylist(year, isComplete) {
    return {
        name: `My ${year} on Echo`,
        description: isComplete
            ? `Every song from my ${year} Echoes, in the order I shared them.`
            : `Every song from my ${year} Echoes so far, in the order I shared them.`
    };
}

/** `list` in pieces of at most `size`. */
export function chunk(list, size) {
    const pieces = [];

    for (let index = 0; index < list.length; index += size) {
        pieces.push(list.slice(index, index + size));
    }

    return pieces;
}

export function createSpotifyPlaylistService({
    sessionService,
    getRecapSongs,
    fetchImpl = globalThis.fetch
}) {
    if (typeof sessionService?.getStatus !== "function" ||
        typeof sessionService?.getAccessToken !== "function") {
        throw new Error("The Spotify playlist service requires a session service.");
    }
    if (typeof getRecapSongs !== "function") {
        throw new Error("The Spotify playlist service requires getRecapSongs.");
    }
    if (typeof fetchImpl !== "function") {
        throw new Error("A fetch implementation is required.");
    }

    async function request(accessToken, method, path, body) {
        let response;

        try {
            response = await fetchImpl(`${API_URL}${path}`, {
                method,
                headers: {
                    Authorization: `Bearer ${accessToken}`,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(body),
                signal: AbortSignal.timeout(10_000)
            });
        } catch {
            throw unavailable();
        }

        let data = null;
        try {
            data = await response.json();
        } catch {
            // Spotify's body is optional on errors. Never log it.
        }

        return { status: response.status, ok: response.ok, data, headers: response.headers };
    }

    function check(result) {
        if (result.ok) {
            return result.data;
        }
        if (result.status === 401) {
            throw reconnect();
        }
        if (result.status === 403) {
            // A missing permission, or a Spotify app still in development
            // mode that this account isn't added to.
            throw new SpotifyPlaylistError(
                "Spotify didn't allow Echo to save a playlist. Reconnect Spotify and try again.",
                403,
                "spotify_playlist_forbidden"
            );
        }
        if (result.status === 429) {
            throw new SpotifyPlaylistError(
                "Spotify is busy right now. Please try again in a minute.",
                429,
                "spotify_rate_limited",
                parseRetryAfter(result.headers?.get?.("retry-after"))
            );
        }
        throw unavailable();
    }

    // 404 and 405: an app still on the older endpoints.
    const isMoved = (result) => result.status === 404 || result.status === 405;

    async function createPlaylist(accessToken, spotifyUserId, details) {
        const body = { ...details, public: false };
        let result = await request(accessToken, "POST", "/me/playlists", body);

        if (isMoved(result) && spotifyUserId) {
            result = await request(accessToken, "POST", `/users/${encodeURIComponent(spotifyUserId)}/playlists`, body);
        }

        const playlist = check(result);

        if (typeof playlist?.id !== "string" || !playlist.id) {
            throw unavailable();
        }

        return playlist;
    }

    async function addSongs(accessToken, playlistId, trackIds) {
        const path = `/playlists/${encodeURIComponent(playlistId)}`;
        let itemsPath = `${path}/items`;

        for (const piece of chunk(trackIds, ITEMS_PER_REQUEST)) {
            const body = { uris: piece.map((id) => `spotify:track:${id}`) };
            let result = await request(accessToken, "POST", itemsPath, body);

            if (isMoved(result) && itemsPath.endsWith("/items")) {
                itemsPath = `${path}/tracks`;
                result = await request(accessToken, "POST", itemsPath, body);
            }

            check(result);
        }
    }

    /**
     * Creates the private playlist "My <year> on Echo" with the year's
     * songs in order: { name, url, songCount }.
     */
    async function createRecapPlaylist(userId, { year } = {}) {
        const status = await sessionService.getStatus(userId);

        if (!status.connected) {
            throw reconnect();
        }
        // Connected before Echo asked for playlists: Spotify needs asking
        // again. An unknown scope (null) is tried, and Spotify decides.
        if (status.scope && !hasScope(status.scope, PLAYLIST_SCOPE)) {
            throw new SpotifyPlaylistError(
                "Reconnect Spotify to let Echo save playlists.",
                403,
                "spotify_scope_missing"
            );
        }

        const songs = await getRecapSongs(userId, { year });

        if (songs.trackIds.length === 0) {
            throw new SpotifyPlaylistError(
                `None of your ${songs.year} Echoes has a Spotify song yet.`,
                422,
                "no_spotify_songs"
            );
        }

        const { accessToken } = await sessionService.getAccessToken(userId);
        const details = describeRecapPlaylist(songs.year, songs.isComplete);
        const playlist = await createPlaylist(accessToken, status.spotifyUserId, details);

        await addSongs(accessToken, playlist.id, songs.trackIds);

        const url = playlist.external_urls?.spotify;

        return {
            name: details.name,
            // Only ever a Spotify address, for the "Open in Spotify" link.
            url: typeof url === "string" && url.startsWith("https://open.spotify.com/")
                ? url
                : `https://open.spotify.com/playlist/${encodeURIComponent(playlist.id)}`,
            songCount: songs.trackIds.length
        };
    }

    return { createRecapPlaylist };
}

function parseRetryAfter(value) {
    if (value == null || !/^\d{1,5}$/.test(String(value))) return null;
    const seconds = Number(value);
    return seconds <= 3600 ? seconds : null;
}

function reconnect() {
    return new SpotifyPlaylistError(
        "Connect your Spotify account to continue.",
        401,
        "spotify_reauthorization_required"
    );
}

function unavailable() {
    return new SpotifyPlaylistError(
        "Spotify couldn't save the playlist. Please try again.",
        502,
        "spotify_playlist_failed"
    );
}
