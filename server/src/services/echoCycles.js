import pool from "../db/connection.js";

import { createEchoCycleRepository } from "./echoCycleRepository.js";
import { createEchoCycleService } from "./echoCycleService.js";

// The app's echo cycle service, backed by MySQL.
const echoCycleService = createEchoCycleService({
    repository: createEchoCycleRepository({
        query: (...args) => pool.query(...args),
        getConnection: () => pool.getConnection()
    })
});

export default echoCycleService;
