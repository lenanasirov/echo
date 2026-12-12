import pool from "../db/connection.js";

import { createNotificationRepository } from "./notificationRepository.js";
import { createNotificationService } from "./notificationService.js";

// The app's notification service, backed by MySQL.
const notificationService = createNotificationService({
    repository: createNotificationRepository({
        query: (...args) => pool.query(...args)
    })
});

export default notificationService;
