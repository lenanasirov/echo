import pool from "../db/connection.js";

import env from "../config/env.js";
import echoCycleService from "./echoCycles.js";
import { createSpotifySearchService } from "./spotifyService.js";
import { createUserStatsRepository } from "./userStatsRepository.js";
import { createUserStatsService } from "./userStatsService.js";

// The app's user statistics service, backed by MySQL.
const userStatsService = createUserStatsService({
    repository: createUserStatsRepository({
        query: (...args) => pool.query(...args)
    }),
    echoCycleService,
    // The top artist's photo for the Sound Journey, when Spotify is set up.
    findTrackArtist: env.spotify.configured
        ? createSpotifySearchService({
            clientId: env.spotify.clientId,
            clientSecret: env.spotify.clientSecret
        }).getTrackArtist
        : null
});

export default userStatsService;
