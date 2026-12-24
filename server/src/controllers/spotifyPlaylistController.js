/**
 * POST /api/spotify/playlists/recap { year }: saves the signed-in user's
 * Sound Journey for `year` as a private Spotify playlist. Mounted behind
 * the JWT middleware; only ever acts on req.user.id.
 */
export function createSpotifyPlaylistController(playlistService) {
    if (typeof playlistService?.createRecapPlaylist !== "function") {
        throw new Error("Spotify playlist controller requires createRecapPlaylist.");
    }

    return {
        async createRecapPlaylist(req, res, next) {
            res.set("Cache-Control", "no-store");

            try {
                const year = req.body?.year;
                const data = await playlistService.createRecapPlaylist(req.user?.id, {
                    // The year rules read a four-digit string, as in a query.
                    year: typeof year === "number" ? String(year) : year
                });

                return res.status(201).json({ success: true, data });
            } catch (error) {
                // Errors from the playlist, session and recap services all
                // carry a status and a code meant for the client.
                if (Number.isInteger(error?.status) && typeof error?.code === "string") {
                    if (error.retryAfterSeconds != null) {
                        res.set("Retry-After", String(error.retryAfterSeconds));
                    }

                    return res.status(error.status).json({
                        success: false,
                        code: error.code,
                        message: error.message
                    });
                }

                return next(error);
            }
        }
    };
}
