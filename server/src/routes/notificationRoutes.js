import { Router } from "express";

import { createNotificationController } from "../controllers/notificationController.js";
import { authenticate as defaultAuthenticate } from "../middleware/authMiddleware.js";

export function createNotificationRouter({
    notificationService,
    authenticate = defaultAuthenticate
}) {
    const router = Router();
    const controller = createNotificationController(notificationService);

    router.use(authenticate);

    router.get("/", controller.list);
    router.get("/unread-count", controller.unreadCount);
    router.post("/read", controller.markRead);

    return router;
}
