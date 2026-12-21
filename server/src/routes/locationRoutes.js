import { Router } from "express";

import { authenticate as defaultAuthenticate } from "../middleware/authMiddleware.js";
import { parseCoordinates, parseLanguage } from "../services/locationService.js";
import { createStatusError } from "../services/profileRules.js";

/**
 * GET /place?lat=&lon=&lang= : the name of the place at the signed-in
 * user's location ({ place: "Ashdod, Israel" }, or null), for a new Echo.
 * Only for users who share their location; 403 otherwise.
 */
export function createLocationRouter({
    locationService,
    isSharingLocation,
    authenticate = defaultAuthenticate
}) {
    const router = Router();

    router.get("/place", authenticate, async (req, res, next) => {
        try {
            const coordinates = parseCoordinates(req.query.lat, req.query.lon);

            if (!await isSharingLocation(req.user.id)) {
                throw createStatusError(
                    "Turn on location sharing in your settings first.",
                    403,
                    "location_sharing_off"
                );
            }

            const place = await locationService.findPlace({
                ...coordinates,
                language: parseLanguage(req.query.lang)
            });

            res.status(200).json({ success: true, data: { place } });
        } catch (error) {
            next(error);
        }
    });

    return router;
}
