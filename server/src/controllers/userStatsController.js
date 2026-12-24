// Handlers for the signed-in user's statistics and yearly recap. The
// user always comes from req.user.id, set by authenticate, never from
// the request.

export function createUserStatsController(userStatsService) {
    return {
        async getMyStats(req, res, next) {
            try {
                const data = await userStatsService.getStats(req.user.id, {
                    year: req.query.year
                });

                res.json({
                    success: true,
                    data
                });
            } catch (error) {
                next(error);
            }
        },

        async listMyRecaps(req, res, next) {
            try {
                const data = await userStatsService.listRecaps(req.user.id);

                res.json({
                    success: true,
                    data
                });
            } catch (error) {
                next(error);
            }
        },

        async getMyOnThisDay(req, res, next) {
            try {
                const data = await userStatsService.getOnThisDay(req.user.id, {
                    date: req.query.date,
                    timeZone: req.query.timeZone
                });

                res.json({
                    success: true,
                    data
                });
            } catch (error) {
                next(error);
            }
        },

        async getMyRecap(req, res, next) {
            try {
                const data = await userStatsService.getRecap(req.user.id, {
                    year: req.query.year
                });

                res.json({
                    success: true,
                    data
                });
            } catch (error) {
                next(error);
            }
        }
    };
}
