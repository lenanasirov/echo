import { Router } from "express";

import { authenticate as defaultAuthenticate } from "../middleware/authMiddleware.js";
import { parseCoordinates, parseDetail, parseLanguage } from "../services/locationService.js";

/**
 * GET /place?lat=&lon=&detail=&lang= : the name of the place at the
 * signed-in user's location, for a new Echo: { place, city }, where `place`
 * is at the detail asked for ("city", the default, or "neighborhood") and
 * `city` at the city's level. Either can be null. The user chooses the
 * detail for each Echo (their setting is only where Create starts), so
 * asking is their choice; signing in is all it needs.
 */
export function createLocationRouter({
    locationService,
    authenticate = defaultAuthenticate
}) {
    const router = Router();

    router.get("/place", authenticate, async (req, res, next) => {
        try {
            const detail = parseDetail(req.query.detail);
            const { place, city } = await locationService.findPlace({
                ...parseCoordinates(req.query.lat, req.query.lon, detail),
                language: parseLanguage(req.query.lang),
                detail
            });

            res.status(200).json({ success: true, data: { place, city } });
        } catch (error) {
            next(error);
        }
    });

    return router;
}
