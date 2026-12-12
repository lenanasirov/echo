// Handlers for the signed-in user's notifications (issue #45). Every
// handler uses req.user.id, set by authenticate, as the recipient.

function handle(action) {
    return async (req, res, next) => {
        try {
            res.status(200).json({
                success: true,
                data: await action(req)
            });
        } catch (error) {
            next(error);
        }
    };
}

export function createNotificationController(notificationService) {
    return {
        list: handle((req) =>
            notificationService.list(req.user.id, req.query.before)
        ),

        unreadCount: handle((req) =>
            notificationService.unreadCount(req.user.id)
        ),

        markRead: handle((req) =>
            notificationService.markRead(req.user.id, req.body?.upTo)
        )
    };
}
