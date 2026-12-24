import { Router } from "express";
import { authenticate as defaultAuthenticate } from "../middleware/authMiddleware.js";
import { createSpotifySearchService } from "../services/spotifyService.js";
import { createSpotifySearchController } from "../controllers/spotifyController.js";
import { createSpotifyOAuthService } from "../services/spotifyOAuthService.js";
import { createSpotifyOAuthController } from "../controllers/spotifyOAuthController.js";
import { createSpotifySessionService } from "../services/spotifySessionService.js";
import { createSpotifySessionController } from "../controllers/spotifySessionController.js";
import { createSpotifyPlaylistService } from "../services/spotifyPlaylistService.js";
import { createSpotifyPlaylistController } from "../controllers/spotifyPlaylistController.js";

function notConfigured(req, res) {
    res.set("Cache-Control", "no-store");
    return res.status(503).json({
        success: false,
        code: "spotify_not_configured",
        message: "Spotify isn't set up on this Echo server."
    });
}

/**
 * Builds the /api/spotify router. Every Spotify endpoint requires an Echo
 * login and acts only on req.user.id.
 *
 * When Spotify is not configured, every endpoint returns 503 with
 * code "spotify_not_configured" so the frontend can disable Spotify features
 * while the rest of Echo keeps working.
 *
 * @param {object} options
 * @param {object} options.config Result of readSpotifyConfig().
 * @param {object|null} options.connectionService Required when configured.
 * @param {Function} [options.getRecapSongs] A user's Sound Journey songs
 *   (userStatsService.getRecapSongs); without it there is no playlist route.
 */
export function createSpotifyRouter({
    config,
    connectionService = null,
    getRecapSongs = null,
    fetchImpl,
    authenticate = defaultAuthenticate
}) {
    const router = Router();
    router.use(authenticate);

    if (!config?.configured) {
        router.use(notConfigured);
        return router;
    }

    if (!connectionService) {
        throw new Error("Spotify routes require a connection service when Spotify is configured.");
    }

    const fetchOption = fetchImpl ? { fetchImpl } : {};

    // Song search: Echo's app credentials, no user Spotify account.
    const searchController = createSpotifySearchController(
        createSpotifySearchService({
            clientId: config.clientId,
            clientSecret: config.clientSecret,
            ...fetchOption
        })
    );
    router.get("/search", searchController.search);

    // Connecting a user's Spotify account (OAuth with PKCE).
    const oauthController = createSpotifyOAuthController(
        createSpotifyOAuthService({
            connectionService,
            clientId: config.clientId,
            redirectUris: config.redirectUris,
            scopes: config.userScopes,
            ...fetchOption
        })
    );
    router.post("/connect", oauthController.connect);
    router.post("/callback", oauthController.callback);

    // Owner-only session endpoints for the saved connection.
    const sessionService = createSpotifySessionService({
        connectionService,
        clientId: config.clientId,
        ...fetchOption
    });
    const sessionController = createSpotifySessionController(sessionService);
    router.get("/status", sessionController.status);
    router.get("/access-token", sessionController.accessToken);
    router.delete("/connection", sessionController.disconnect);

    // Saving a Sound Journey as a playlist on the user's Spotify.
    if (getRecapSongs) {
        const playlistController = createSpotifyPlaylistController(
            createSpotifyPlaylistService({ sessionService, getRecapSongs, ...fetchOption })
        );
        router.post("/playlists/recap", playlistController.createRecapPlaylist);
    }

    return router;
}
