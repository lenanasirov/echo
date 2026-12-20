// Handlers for friend and user-discovery endpoints. Every handler uses
// req.user.id, set by authenticate, as the acting user.

function handle(action, successStatus = 200) {
    return async (req, res, next) => {
        try {
            const data = await action(req);

            res.status(successStatus).json({
                success: true,
                data
            });
        } catch (error) {
            next(error);
        }
    };
}

export function createFriendController(friendshipService) {
    return {
        listFriends: handle((req) =>
            friendshipService.listFriends(req.user.id)
        ),

        suggestFriends: handle((req) =>
            friendshipService.suggestFriends(req.user.id)
        ),

        listRequests: handle((req) =>
            friendshipService.listRequests(req.user.id)
        ),

        sendRequest: handle((req) =>
            friendshipService.sendRequest(req.user.id, req.body?.userId),
            201
        ),

        acceptRequest: handle((req) =>
            friendshipService.acceptRequest(req.user.id, req.params.userId)
        ),

        deleteRequest: handle((req) =>
            friendshipService.deleteRequest(req.user.id, req.params.userId)
        ),

        removeFriend: handle((req) =>
            friendshipService.removeFriend(req.user.id, req.params.userId)
        ),

        searchUsers: handle((req) =>
            friendshipService.searchUsers(req.user.id, req.query.q)
        ),

        getProfile: handle((req) =>
            friendshipService.getProfile(req.user.id, req.params.username)
        )
    };
}
