// What each action does to notifications (issue #45). Each function takes
// the notifications repository of the action's own transaction, so the
// notification is saved or rolled back together with the action.

import { NOTIFICATION_TYPE, shouldNotify } from "./notificationRules.js";

// Removed with the friendship. A friend's post in the cycle goes too, so
// former friends don't appear in each other's notifications.
const FRIENDSHIP_TYPES = [
    NOTIFICATION_TYPE.FRIEND_REQUEST,
    NOTIFICATION_TYPE.FRIEND_ACCEPTED,
    NOTIFICATION_TYPE.FRIENDS_POSTED
];

/** requesterId sent addresseeId a friend request. */
export async function friendRequestSent(notifications, { requesterId, addresseeId }) {
    if (!shouldNotify(addresseeId, requesterId)) {
        return;
    }

    await notifications.add({
        userId: addresseeId,
        actorId: requesterId,
        type: NOTIFICATION_TYPE.FRIEND_REQUEST
    });
}

/**
 * accepterId accepted requesterId's request. The request notification has
 * been answered, so it goes; the requester is told it was accepted.
 */
export async function friendRequestAccepted(notifications, { accepterId, requesterId }) {
    await notifications.removeBetween({
        userId: accepterId,
        otherUserId: requesterId,
        types: [NOTIFICATION_TYPE.FRIEND_REQUEST]
    });

    if (!shouldNotify(requesterId, accepterId)) {
        return;
    }

    await notifications.add({
        userId: requesterId,
        actorId: accepterId,
        type: NOTIFICATION_TYPE.FRIEND_ACCEPTED
    });
}

/** A pending request between the two users was declined or cancelled. */
export async function friendRequestDeleted(notifications, { userId, otherUserId }) {
    await notifications.removeBetween({
        userId,
        otherUserId,
        types: [NOTIFICATION_TYPE.FRIEND_REQUEST]
    });
}

/** The two users are no longer friends. */
export async function friendRemoved(notifications, { userId, otherUserId }) {
    await notifications.removeBetween({
        userId,
        otherUserId,
        types: FRIENDSHIP_TYPES
    });
}

/** likerId liked the memory; its owner is told, unless it is their own. */
export async function memoryLiked(notifications, { memory, likerId }) {
    if (!shouldNotify(memory.user_id, likerId)) {
        return;
    }

    await notifications.add({
        userId: memory.user_id,
        actorId: likerId,
        type: NOTIFICATION_TYPE.MEMORY_LIKE,
        memoryId: memory.id
    });
}

export async function memoryUnliked(notifications, { memory, likerId }) {
    await notifications.removeLike({
        memoryId: memory.id,
        actorId: likerId
    });
}

/** commenterId commented on the memory; its owner is told, unless it is their own. */
export async function memoryCommented(notifications, { memory, commenterId, commentId }) {
    await commentPosted(notifications, {
        memory,
        commenterId,
        commentId,
        plan: [{ userId: memory.user_id, type: NOTIFICATION_TYPE.MEMORY_COMMENT }]
    });
}

/**
 * commenterId posted (or edited) a comment on the memory; each person in
 * `plan` ([{ userId, type }], see planCommentNotifications) is told, never
 * the commenter.
 */
export async function commentPosted(notifications, { memory, commenterId, commentId, plan = [] }) {
    for (const { userId, type } of plan) {
        if (!shouldNotify(userId, commenterId)) {
            continue;
        }

        await notifications.add({
            userId,
            actorId: commenterId,
            type,
            memoryId: memory.id,
            commentId
        });
    }
}

export async function commentDeleted(notifications, { commentId }) {
    await notifications.removeComment({ commentId });
}

/**
 * posterId posted a memory in the cycle. Each of their friends has one
 * notification for the cycle, moved to the top and marked unread, naming
 * the latest friend to post.
 */
export async function memoryPosted(notifications, { posterId, cycleId }) {
    if (posterId == null || cycleId == null) {
        return 0;
    }

    return notifications.replaceFriendsPosted({ actorId: posterId, cycleId });
}
