import pool from "../db/connection.js";

import { createFriendshipRepository } from "./friendshipRepository.js";
import { createFriendshipService } from "./friendshipService.js";

// The app's friendship service, backed by MySQL.
const friendshipService = createFriendshipService({
    repository: createFriendshipRepository({
        query: (...args) => pool.query(...args)
    })
});

export default friendshipService;
