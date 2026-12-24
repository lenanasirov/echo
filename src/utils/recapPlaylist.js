// Saving a Sound Journey as a Spotify playlist: what to remember and
// what to tell the user.

/** Where the saved playlist of a user's year is remembered (localStorage). */
export function getRecapPlaylistKey(userId, year) {
    return `echo.recapPlaylist.${userId}.${year}`;
}

// Set before going to Spotify to give Echo permission, so coming back
// opens the last card and saves straight away (sessionStorage).
const PENDING_KEY = "echo.recapPlaylistPending";

export function markRecapPlaylistPending(year, storage = globalThis.sessionStorage) {
    storage?.setItem(PENDING_KEY, String(year));
}

/** True, once, when the user just came back from Spotify for `year`. */
export function consumeRecapPlaylistPending(year, storage = globalThis.sessionStorage) {
    const pending = storage?.getItem(PENDING_KEY);

    if (pending === null || pending === undefined) {
        return false;
    }

    storage.removeItem(PENDING_KEY);

    return pending === String(year);
}

/** A remembered playlist, or null when it isn't a usable one. */
export function readSavedPlaylist(value) {
    if (!value || typeof value.url !== "string" || !value.url.startsWith("https://open.spotify.com/")) {
        return null;
    }

    return { url: value.url, songCount: Number(value.songCount) || 0 };
}

// Errors fixed by giving Echo permission on Spotify again.
const CONNECT_CODES = new Set([
    "spotify_reauthorization_required",
    "spotify_scope_missing",
    "spotify_playlist_forbidden"
]);

/**
 * What a failed save means for the user: { kind, message }, where kind is
 * "connect" (ask Spotify again), "unavailable" (Spotify isn't set up on
 * this server) or "error" (try again).
 */
export function describePlaylistError(error) {
    const code = error?.response?.data?.code;
    const message = error?.response?.data?.message;

    if (CONNECT_CODES.has(code)) {
        return { kind: "connect", message: "Echo needs your OK on Spotify to save playlists." };
    }

    if (code === "spotify_not_configured") {
        return { kind: "unavailable", message: "Spotify isn't set up on this Echo server." };
    }

    return {
        kind: "error",
        message: typeof message === "string" && message ? message : "Couldn't save the playlist. Please try again."
    };
}
