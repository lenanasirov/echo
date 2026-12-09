export function createEchoCycleController(echoCycleService) {
    return {
        async getCurrentCycle(req, res, next) {
            try {
                const cycle = await echoCycleService.getCurrentCycle();

                res.status(200).json({
                    success: true,
                    data: cycle
                });
            } catch (error) {
                next(error);
            }
        }
    };
}
