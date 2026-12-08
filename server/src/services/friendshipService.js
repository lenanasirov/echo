// Friendship rules. Every decision uses the authenticated viewer's ID;
// the other user's ID only says which pair of users is meant.
//
// A pair has at most one row (user_low_id < user_high_id), whichever user
// sent the request. Declined and cancelled requests delete the row, so a
// new request can be sent later.

export const FRIENDSHIP_STATUS = Object.freeze({
    NONE: "none",
    PENDING_OUTGOING: "pending_outgoing",
    PENDING_INCOMING: "pending_incoming",
    FRIENDS: "friends",
    SELF: "self"
});

export const SEARCH_MIN_LENGTH = 2;
export const SEARCH_MAX_LENGTH = 50;
export const SEARCH_LIMIT = 20;

// Sending a request retries when another request for the same pair is
// written at the same moment, such as two users adding each other.
const MAX_SEND_ATTEMPTS = 3;

function createStatusError(message, status, code) {
    const error = new Error(message);
    error.status = status;
    error.code = code;
    return error;
}

function sameId(a, b) {
    return String(a) === String(b);
}

/**
 * Parse a user ID from a route parameter or request body.
 * Throws 400 unless it is a positive whole number.
 */
export function parseUserId(value) {
    const text = typeof value === "number" ? String(value) : value;

    if (typeof text !== "string" || !/^[1-9][0-9]{0,15}$/.test(text)) {
        throw createStatusError("Invalid user ID.", 400, "invalid_user_id");
    }

    const id = Number(text);

    if (!Number.isSafeInteger(id)) {
        throw createStatusError("Invalid user ID.", 400, "invalid_user_id");
    }

    return id;
}

/** The pair's key, smaller ID first. */
export function toPair(userId, otherUserId) {
    const a = Number(userId);
    const b = Number(otherUserId);

    return a < b
        ? { lowId: a, highId: b }
        : { lowId: b, highId: a };
}

/** The friendship status of a pair row, from the viewer's side. */
export function toFriendshipStatus(row, viewerId) {
    if (!row?.status) {
        return FRIENDSHIP_STATUS.NONE;
    }

    if (row.status === "accepted") {
        return FRIENDSHIP_STATUS.FRIENDS;
    }

    return sameId(row.requester_id, viewerId)
        ? FRIENDSHIP_STATUS.PENDING_OUTGOING
        : FRIENDSHIP_STATUS.PENDING_INCOMING;
}

/** Escape a search term for a LIKE pattern that escapes with "!". */
export function toContainsPattern(term) {
    return `%${term.replace(/[!%_]/g, (character) => `!${character}`)}%`;
}

function toPublicUser(row) {
    return {
        id: row.id,
        name: row.name,
        username: row.username,
        avatar: row.avatar ?? null
    };
}

export function createFriendshipService({ repository }) {
    if (!repository) {
        throw new Error("A friendship repository is required.");
    }

    function requireOtherUser(viewerId, value) {
        const otherId = parseUserId(value);

        if (sameId(otherId, viewerId)) {
            throw createStatusError(
                "You can't send a friend request to yourself.",
                400,
                "cannot_friend_self"
            );
        }

        return otherId;
    }

    function userNotFound() {
        return createStatusError("User not found.", 404, "user_not_found");
    }

    return {
        getFriendIds(viewerId) {
            return repository.getFriendIds(viewerId);
        },

        async sendRequest(viewerId, targetValue) {
            const targetId = requireOtherUser(viewerId, targetValue);

            if (!(await repository.userExists(targetId))) {
                throw userNotFound();
            }

            const { lowId, highId } = toPair(viewerId, targetId);

            for (let attempt = 0; attempt < MAX_SEND_ATTEMPTS; attempt += 1) {
                const row = await repository.findPair(lowId, highId);

                if (!row) {
                    try {
                        await repository.insertPendingRequest({
                            lowId,
                            highId,
                            requesterId: viewerId
                        });

                        return { status: FRIENDSHIP_STATUS.PENDING_OUTGOING };
                    } catch (error) {
                        if (error?.code === "ER_DUP_ENTRY") {
                            // Another request for this pair was saved first.
                            continue;
                        }

                        if (error?.code === "ER_NO_REFERENCED_ROW_2") {
                            throw userNotFound();
                        }

                        throw error;
                    }
                }

                if (row.status === "accepted") {
                    throw createStatusError(
                        "You're already friends.",
                        409,
                        "already_friends"
                    );
                }

                if (sameId(row.requester_id, viewerId)) {
                    throw createStatusError(
                        "Friend request already sent.",
                        409,
                        "request_already_sent"
                    );
                }

                // The other user already asked: accept their request.
                const accepted = await repository.acceptPendingRequest({
                    lowId,
                    highId,
                    requesterId: targetId
                });

                if (accepted > 0) {
                    return { status: FRIENDSHIP_STATUS.FRIENDS };
                }

                // Their request was cancelled meanwhile: read the pair again.
            }

            throw createStatusError(
                "This friendship changed while saving. Please try again.",
                409,
                "friendship_changed"
            );
        },

        async acceptRequest(viewerId, requesterValue) {
            const requesterId = requireOtherUser(viewerId, requesterValue);
            const { lowId, highId } = toPair(viewerId, requesterId);

            // Only the addressee can accept: the request must come from
            // the other user, not from the viewer.
            const accepted = await repository.acceptPendingRequest({
                lowId,
                highId,
                requesterId
            });

            if (accepted === 0) {
                throw createStatusError(
                    "Friend request not found.",
                    404,
                    "request_not_found"
                );
            }

            return { status: FRIENDSHIP_STATUS.FRIENDS };
        },

        // Declines an incoming request or cancels an outgoing one. Only
        // the two users of the pair can reach its row.
        async deleteRequest(viewerId, otherValue) {
            const otherId = requireOtherUser(viewerId, otherValue);
            const { lowId, highId } = toPair(viewerId, otherId);

            const deleted = await repository.deletePair({
                lowId,
                highId,
                status: "pending"
            });

            if (deleted === 0) {
                throw createStatusError(
                    "Friend request not found.",
                    404,
                    "request_not_found"
                );
            }

            return { status: FRIENDSHIP_STATUS.NONE };
        },

        async removeFriend(viewerId, friendValue) {
            const friendId = requireOtherUser(viewerId, friendValue);
            const { lowId, highId } = toPair(viewerId, friendId);

            const deleted = await repository.deletePair({
                lowId,
                highId,
                status: "accepted"
            });

            if (deleted === 0) {
                throw createStatusError(
                    "Friend not found.",
                    404,
                    "friendship_not_found"
                );
            }

            return { status: FRIENDSHIP_STATUS.NONE };
        },

        async listFriends(viewerId) {
            const rows = await repository.listFriends(viewerId);

            return rows.map((row) => ({
                ...toPublicUser(row),
                friendsSince: row.accepted_at
            }));
        },

        async listRequests(viewerId) {
            const rows = await repository.listPendingRequests(viewerId);
            const incoming = [];
            const outgoing = [];

            for (const row of rows) {
                const request = {
                    user: toPublicUser(row),
                    createdAt: row.created_at
                };

                if (sameId(row.requester_id, viewerId)) {
                    outgoing.push(request);
                } else {
                    incoming.push(request);
                }
            }

            return { incoming, outgoing };
        },

        async searchUsers(viewerId, rawQuery) {
            const term = typeof rawQuery === "string" ? rawQuery.trim() : "";

            if (term.length < SEARCH_MIN_LENGTH) {
                throw createStatusError(
                    `Search needs at least ${SEARCH_MIN_LENGTH} characters.`,
                    400,
                    "query_too_short"
                );
            }

            if (term.length > SEARCH_MAX_LENGTH) {
                throw createStatusError(
                    `Search can be at most ${SEARCH_MAX_LENGTH} characters.`,
                    400,
                    "query_too_long"
                );
            }

            const rows = await repository.searchUsers({
                viewerId,
                pattern: toContainsPattern(term),
                exact: term,
                limit: SEARCH_LIMIT
            });

            return rows
                .filter((row) => !sameId(row.id, viewerId))
                .slice(0, SEARCH_LIMIT)
                .map((row) => ({
                    ...toPublicUser(row),
                    friendshipStatus: toFriendshipStatus(row, viewerId)
                }));
        },

        async getProfile(viewerId, rawUsername) {
            const username = typeof rawUsername === "string"
                ? rawUsername.trim()
                : "";

            if (!username || username.length > SEARCH_MAX_LENGTH) {
                throw userNotFound();
            }

            const user = await repository.findUserByUsername(username);

            if (!user) {
                throw userNotFound();
            }

            let friendshipStatus = FRIENDSHIP_STATUS.SELF;

            if (!sameId(user.id, viewerId)) {
                const { lowId, highId } = toPair(viewerId, user.id);
                const row = await repository.findPair(lowId, highId);
                friendshipStatus = toFriendshipStatus(row, viewerId);
            }

            return {
                ...toPublicUser(user),
                bio: user.bio ?? null,
                friendCount: await repository.countFriends(user.id),
                friendshipStatus
            };
        }
    };
}
