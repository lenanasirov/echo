import pool from "../db/connection.js";
import { runInTransaction } from "../db/transaction.js";

import { createFriendshipRepository } from "./friendshipRepository.js";
import { createFriendshipService } from "./friendshipService.js";
import { createNotificationRepository } from "./notificationRepository.js";
import echoCycleService from "./echoCycles.js";

// The app's friendship service, backed by MySQL. Friendship changes and
// the notifications they cause are written in one transaction.
const friendshipService = createFriendshipService({
    repository: createFriendshipRepository({
        query: (...args) => pool.query(...args)
    }),
    getCurrentCycle: () => echoCycleService.getCurrentCycle(),
    transaction: (work) => runInTransaction(pool, (query) => work({
        friendships: createFriendshipRepository({ query }),
        notifications: createNotificationRepository({ query })
    }))
});

export default friendshipService;
