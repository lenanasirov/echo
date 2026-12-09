// Handler for the signed-in user's statistics. The user always comes from
// req.user.id, set by authenticate, never from the request.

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
        }
    };
}
