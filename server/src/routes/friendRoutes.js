import { Router } from "express";

import { createFriendController } from "../controllers/friendController.js";
import { authenticate as defaultAuthenticate } from "../middleware/authMiddleware.js";

export function createFriendRouter({
    friendshipService,
    authenticate = defaultAuthenticate
}) {
    const router = Router();
    const controller = createFriendController(friendshipService);

    router.use(authenticate);

    router.get("/", controller.listFriends);
    router.get("/suggestions", controller.suggestFriends);
    router.get("/requests", controller.listRequests);
    router.post("/requests", controller.sendRequest);
    router.post("/requests/:userId/accept", controller.acceptRequest);
    router.delete("/requests/:userId", controller.deleteRequest);
    router.delete("/:userId", controller.removeFriend);

    return router;
}
