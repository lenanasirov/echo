const MAX_QUERY_LENGTH = 100;

export function createSpotifySearchController(searchService) {
    if (typeof searchService?.searchTracks !== "function") {
        throw new Error("Spotify search controller requires searchTracks.");
    }

    return {
        async search(req, res, next) {
            const query = typeof req.query?.q === "string" ? req.query.q.trim() : "";

            if (!query) {
                return res.status(400).json({
                    success: false,
                    message: "A search query is required."
                });
            }

            if (query.length > MAX_QUERY_LENGTH) {
                return res.status(400).json({
                    success: false,
                    message: `Search query must be ${MAX_QUERY_LENGTH} characters or fewer.`
                });
            }

            try {
                const tracks = await searchService.searchTracks(query);

                return res.status(200).json({
                    success: true,
                    data: tracks
                });
            } catch (error) {
                // Spotify errors carry a safe public message and status.
                if (Number.isInteger(error?.status)) {
                    return res.status(error.status).json({
                        success: false,
                        message: error.message,
                        ...(error.code ? { code: error.code } : {})
                    });
                }
                return next(error);
            }
        }
    };
}
