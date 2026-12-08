import api from "./api";

/**
 * Search Spotify tracks through Echo's backend (Echo's app credentials;
 * no user Spotify account needed).
 *
 * Resolves to an array of { id, title, artist, albumArtUrl, spotifyUrl,
 * previewUrl }. Rejects with an Error whose `code` is the backend error code,
 * such as "spotify_not_configured", when one is provided.
 */
export async function searchSpotifyTracks(query) {
    try {
        const response = await api.get("/spotify/search", {
            params: { q: query },
        });

        return Array.isArray(response.data?.data) ? response.data.data : [];
    } catch (error) {
        const backendMessage = error.response?.data?.message;
        const searchError = new Error(
            typeof backendMessage === "string" && backendMessage
                ? backendMessage
                : "Couldn't search Spotify. Please try again.",
            { cause: error }
        );
        searchError.code = error.response?.data?.code ?? null;
        searchError.status = error.response?.status ?? null;
        throw searchError;
    }
}
