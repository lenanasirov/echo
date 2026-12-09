import { Router } from "express";

import { createEchoCycleController } from "../controllers/echoCycleController.js";
import { authenticate as defaultAuthenticate } from "../middleware/authMiddleware.js";

// Cycles are created only by the server, so there is no POST endpoint.
export function createEchoCycleRouter({
    echoCycleService,
    authenticate = defaultAuthenticate
}) {
    const router = Router();
    const controller = createEchoCycleController(echoCycleService);

    router.get("/current", authenticate, controller.getCurrentCycle);

    return router;
}
