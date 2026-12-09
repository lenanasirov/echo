import pool from "../db/connection.js";

import echoCycleService from "./echoCycles.js";
import { createUserStatsRepository } from "./userStatsRepository.js";
import { createUserStatsService } from "./userStatsService.js";

// The app's user statistics service, backed by MySQL.
const userStatsService = createUserStatsService({
    repository: createUserStatsRepository({
        query: (...args) => pool.query(...args)
    }),
    echoCycleService
});

export default userStatsService;
