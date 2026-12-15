import { Router } from "express";

import {
    createProfilePhotoController,
    patchUser
} from "../controllers/userController.js";
import { createFriendController } from "../controllers/friendController.js";
import { createUserStatsController } from "../controllers/userStatsController.js";
import { authenticate as defaultAuthenticate } from "../middleware/authMiddleware.js";
import { uploadProfilePhoto } from "../middleware/uploadMiddleware.js";

export function createUserRouter({
    friendshipService,
    userStatsService,
    profilePhotoService,
    authenticate = defaultAuthenticate
}) {
    const router = Router();
    const friends = createFriendController(friendshipService);
    const stats = createUserStatsController(userStatsService);
    const photos = createProfilePhotoController(profilePhotoService);

    router.patch("/me", authenticate, patchUser);
    router.put("/me/avatar", authenticate, uploadProfilePhoto, photos.putPhoto);
    router.delete("/me/avatar", authenticate, photos.deletePhoto);
    router.get("/me/stats", authenticate, stats.getMyStats);
    router.get("/me/recap", authenticate, stats.getMyRecap);
    router.get("/me/recaps", authenticate, stats.listMyRecaps);

    // /search is registered before /:username so it is not read as a name.
    router.get("/search", authenticate, friends.searchUsers);
    router.get("/:username", authenticate, friends.getProfile);

    return router;
}
