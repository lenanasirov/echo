/**
 * Spotify song search using Echo's app-level Client Credentials token.
 * No user Spotify account is involved. The app token is cached in memory and
 * never returned to the frontend.
 */
const SPOTIFY_TOKEN_URL = "https://accounts.spotify.com/api/token";
const SPOTIFY_API_URL = "https://api.spotify.com/v1";
const DEFAULT_TIMEOUT_MS = 10_000;
// Refresh the app token this long before Spotify says it expires.
const EARLY_REFRESH_MS = 60_000;
const SEARCH_LIMIT = "10";

export function createSpotifyError(message, status = 502, code = null) {
    const error = new Error(message);
    error.status = status;
    error.code = code;
    return error;
}

export function spotifyNotConfiguredError() {
    return createSpotifyError(
        "Spotify isn't set up on this Echo server.",
        503,
        "spotify_not_configured"
    );
}

export function createSpotifySearchService({
    clientId,
    clientSecret,
    fetchImpl = globalThis.fetch,
    now = () => Date.now(),
    timeoutMs = DEFAULT_TIMEOUT_MS
} = {}) {
    let cachedAccessToken = null;
    let tokenExpiresAt = 0;

    // A slow or unreachable Spotify must not hold the Echo request open.
    async function fetchSpotify(url, options = {}) {
        try {
            return await fetchImpl(url, {
                ...options,
                signal: AbortSignal.timeout(timeoutMs)
            });
        } catch (error) {
            const timedOut = error?.name === "TimeoutError" || error?.name === "AbortError";
            const spotifyError = createSpotifyError(
                timedOut
                    ? "Spotify took too long to respond. Please try again."
                    : "Unable to reach Spotify. Please try again.",
                timedOut ? 504 : 502
            );
            spotifyError.cause = error;
            throw spotifyError;
        }
    }

    async function getAccessToken() {
        if (cachedAccessToken && now() < tokenExpiresAt) {
            return cachedAccessToken;
        }

        if (!clientId || !clientSecret) {
            throw spotifyNotConfiguredError();
        }

        const credentials = Buffer
            .from(`${clientId}:${clientSecret}`)
            .toString("base64");

        const response = await fetchSpotify(SPOTIFY_TOKEN_URL, {
            method: "POST",
            headers: {
                Authorization: `Basic ${credentials}`,
                "Content-Type": "application/x-www-form-urlencoded"
            },
            body: new URLSearchParams({
                grant_type: "client_credentials"
            })
        });

        if (!response.ok) {
            console.error("Spotify token request failed:", response.status);

            throw createSpotifyError(
                "Unable to authenticate with Spotify.",
                response.status === 429 ? 429 : 502
            );
        }

        const data = await response.json();

        if (typeof data?.access_token !== "string" || !data.access_token ||
            !Number.isFinite(data?.expires_in)) {
            throw createSpotifyError("Unable to authenticate with Spotify.", 502);
        }

        cachedAccessToken = data.access_token;
        tokenExpiresAt = now() + data.expires_in * 1000 - EARLY_REFRESH_MS;

        return cachedAccessToken;
    }

    async function searchTracks(query) {
        const params = new URLSearchParams({
            q: query,
            type: "track",
            limit: SEARCH_LIMIT
        });

        for (let attempt = 0; attempt < 2; attempt++) {
            const accessToken = await getAccessToken();

            const response = await fetchSpotify(
                `${SPOTIFY_API_URL}/search?${params}`,
                {
                    headers: {
                        Authorization: `Bearer ${accessToken}`
                    }
                }
            );

            // The cached app token may have been revoked early: refresh once.
            if (response.status === 401 && attempt === 0) {
                cachedAccessToken = null;
                tokenExpiresAt = 0;
                continue;
            }

            if (!response.ok) {
                console.error("Spotify track search failed:", response.status);

                throw createSpotifyError(
                    response.status === 429
                        ? "Spotify search rate limit reached. Please try again later."
                        : "Unable to search Spotify tracks.",
                    response.status === 429 ? 429 : 502
                );
            }

            const data = await response.json();

            return (data.tracks?.items ?? []).map((track) => ({
                id: track.id,
                title: track.name,
                artist: (track.artists ?? [])
                    .map((artist) => artist.name)
                    .join(", "),
                albumArtUrl: track.album?.images?.[0]?.url ?? null,
                spotifyUrl: track.external_urls?.spotify ?? null,
                previewUrl: track.preview_url ?? null
            }));
        }

        throw createSpotifyError(
            "Spotify authentication failed. Please try again.",
            502
        );
    }

    // Artists looked up for a Sound Journey, kept only briefly in memory
    // (Spotify allows short-term caching of metadata, not storing it).
    const artistCache = new Map();
    const ARTIST_CACHE_MS = 6 * 60 * 60 * 1000;

    async function getJson(path) {
        for (let attempt = 0; attempt < 2; attempt++) {
            const accessToken = await getAccessToken();
            const response = await fetchSpotify(`${SPOTIFY_API_URL}${path}`, {
                headers: { Authorization: `Bearer ${accessToken}` }
            });

            if (response.status === 401 && attempt === 0) {
                cachedAccessToken = null;
                tokenExpiresAt = 0;
                continue;
            }

            if (!response.ok) {
                throw createSpotifyError("Unable to read from Spotify.", response.status === 429 ? 429 : 502);
            }

            return response.json();
        }

        throw createSpotifyError("Spotify authentication failed. Please try again.", 502);
    }

    /**
     * The artist called `name` on the Spotify track `trackId` (or its
     * first artist): { name, imageUrl, spotifyUrl }, from GET /tracks/{id}
     * and GET /artists/{id}. Null when the track or artist can't be read.
     */
    async function getTrackArtist(trackId, name = "") {
        if (typeof trackId !== "string" || !/^[A-Za-z0-9]{22}$/.test(trackId)) {
            return null;
        }

        const key = `${trackId}\n${String(name).toLowerCase()}`;
        const cached = artistCache.get(key);

        if (cached && now() < cached.expiresAt) {
            return cached.value;
        }

        const track = await getJson(`/tracks/${trackId}`);
        const artists = Array.isArray(track?.artists) ? track.artists : [];
        const match = artists.find((artist) => artist?.name?.toLowerCase() === String(name).toLowerCase()) ?? artists[0];

        if (typeof match?.id !== "string" || !/^[A-Za-z0-9]+$/.test(match.id)) {
            return null;
        }

        const artist = await getJson(`/artists/${match.id}`);
        // Spotify lists the biggest image first; any of them is fine.
        const image = (artist?.images ?? []).find((item) => typeof item?.url === "string" && item.url.startsWith("https://"));
        const spotifyUrl = artist?.external_urls?.spotify;
        const value = {
            name: typeof artist?.name === "string" ? artist.name : match.name ?? name,
            imageUrl: image?.url ?? null,
            spotifyUrl: typeof spotifyUrl === "string" && spotifyUrl.startsWith("https://open.spotify.com/")
                ? spotifyUrl
                : `https://open.spotify.com/artist/${match.id}`
        };

        artistCache.set(key, { value, expiresAt: now() + ARTIST_CACHE_MS });

        return value;
    }

    return { searchTracks, getTrackArtist };
}
