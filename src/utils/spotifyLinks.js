// A Spotify track ID: 22 base-62 characters.
const TRACK_ID = /^[0-9A-Za-z]{22}$/;

/**
 * The song's page on Spotify, or null for a missing or malformed ID.
 * Spotify asks apps to link its songs back to Spotify.
 */
export function getSpotifyTrackUrl(trackId) {
    const id = typeof trackId === "string" ? trackId.trim() : "";

    return TRACK_ID.test(id) ? `https://open.spotify.com/track/${id}` : null;
}
