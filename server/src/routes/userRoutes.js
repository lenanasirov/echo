import { Router } from "express";

import { patchUser } from "../controllers/userController.js";
import { createFriendController } from "../controllers/friendController.js";
import { authenticate as defaultAuthenticate } from "../middleware/authMiddleware.js";

export function createUserRouter({
    friendshipService,
    authenticate = defaultAuthenticate
}) {
    const router = Router();
    const friends = createFriendController(friendshipService);

    router.patch("/me", authenticate, patchUser);

    // /search is registered before /:username so it is not read as a name.
    router.get("/search", authenticate, friends.searchUsers);
    router.get("/:username", authenticate, friends.getProfile);

    return router;
}
