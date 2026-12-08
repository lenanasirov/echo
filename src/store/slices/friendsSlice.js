import {
    createAsyncThunk,
    createSlice,
    isAnyOf,
    isFulfilled,
    isPending,
    isRejected
} from "@reduxjs/toolkit";

import {
    getFriends,
    getFriendRequests,
    sendFriendRequest as sendFriendRequestApi,
    acceptFriendRequest as acceptFriendRequestApi,
    deleteFriendRequest as deleteFriendRequestApi,
    removeFriend as removeFriendApi
} from "../../services/friendService";

import { fetchMemories } from "./memoriesSlice";

const initialState = {
    friends: [],
    friendsStatus: "idle",
    friendsError: null,

    requests: {
        incoming: [],
        outgoing: []
    },
    requestsStatus: "idle",
    requestsError: null,

    // Friend actions in progress, by the other user's ID.
    actionStatus: {}
};

function toRejection(error, fallback) {
    return {
        message: error.response?.data?.message || fallback,
        code: error.response?.data?.code ?? null,
        status: error.response?.status ?? null
    };
}

export const fetchFriends = createAsyncThunk(
    "friends/fetchFriends",
    async (_, { rejectWithValue }) => {
        try {
            return await getFriends();
        } catch (error) {
            return rejectWithValue(toRejection(error, "Couldn't load your friends."));
        }
    }
);

export const fetchFriendRequests = createAsyncThunk(
    "friends/fetchFriendRequests",
    async (_, { rejectWithValue }) => {
        try {
            return await getFriendRequests();
        } catch (error) {
            return rejectWithValue(toRejection(error, "Couldn't load friend requests."));
        }
    }
);

/**
 * Builds a thunk for one friend action. The UI changes only after the
 * backend confirms it. Afterwards, friends and requests are reloaded so
 * every screen matches the backend, and memories are reloaded when the
 * set of friends changed, because that changes which memories are visible.
 */
function createFriendAction(name, request, fallbackMessage) {
    return createAsyncThunk(
        `friends/${name}`,
        async ({ userId }, { dispatch, rejectWithValue }) => {
            try {
                const result = await request(userId);

                dispatch(fetchFriends());
                dispatch(fetchFriendRequests());

                if (name === "removeFriend" || result.status === "friends") {
                    dispatch(fetchMemories());
                }

                return { userId, status: result.status };
            } catch (error) {
                // A 404 or 409 usually means the friendship changed in
                // another tab or on the other user's side: reload to match.
                const httpStatus = error.response?.status;

                if (httpStatus === 404 || httpStatus === 409) {
                    dispatch(fetchFriends());
                    dispatch(fetchFriendRequests());
                }

                return rejectWithValue(toRejection(error, fallbackMessage));
            }
        },
        {
            // One action per user at a time, so repeated clicks are ignored.
            condition: ({ userId }, { getState }) =>
                getState().friends.actionStatus[userId] !== "loading"
        }
    );
}

export const sendFriendRequest = createFriendAction(
    "sendFriendRequest",
    sendFriendRequestApi,
    "Couldn't send the friend request."
);

export const acceptFriendRequest = createFriendAction(
    "acceptFriendRequest",
    acceptFriendRequestApi,
    "Couldn't accept the friend request."
);

// Declines an incoming request or cancels an outgoing one.
export const deleteFriendRequest = createFriendAction(
    "deleteFriendRequest",
    deleteFriendRequestApi,
    "Couldn't update the friend request."
);

export const removeFriend = createFriendAction(
    "removeFriend",
    removeFriendApi,
    "Couldn't remove this friend."
);

const friendActions = [
    sendFriendRequest,
    acceptFriendRequest,
    deleteFriendRequest,
    removeFriend
];

function withoutUser(list, userId) {
    return list.filter((item) => String((item.user ?? item).id) !== String(userId));
}

const friendsSlice = createSlice({
    name: "friends",
    initialState,
    reducers: {},
    extraReducers: (builder) => {
        builder
            .addCase(fetchFriends.pending, (state) => {
                state.friendsStatus = "loading";
            })
            .addCase(fetchFriends.fulfilled, (state, action) => {
                state.friendsStatus = "succeeded";
                state.friendsError = null;
                state.friends = action.payload;
            })
            .addCase(fetchFriends.rejected, (state, action) => {
                // Keep the last known list so a failure doesn't empty it.
                state.friendsStatus = "failed";
                state.friendsError = action.payload?.message ?? "Couldn't load your friends.";
            })

            .addCase(fetchFriendRequests.pending, (state) => {
                state.requestsStatus = "loading";
            })
            .addCase(fetchFriendRequests.fulfilled, (state, action) => {
                state.requestsStatus = "succeeded";
                state.requestsError = null;
                state.requests = action.payload;
            })
            .addCase(fetchFriendRequests.rejected, (state, action) => {
                state.requestsStatus = "failed";
                state.requestsError = action.payload?.message ?? "Couldn't load friend requests.";
            })

            // Remove settled entries right away; the reload that follows
            // adds new friends and requests with their full details.
            .addCase(acceptFriendRequest.fulfilled, (state, action) => {
                state.requests.incoming = withoutUser(state.requests.incoming, action.payload.userId);
            })
            .addCase(deleteFriendRequest.fulfilled, (state, action) => {
                state.requests.incoming = withoutUser(state.requests.incoming, action.payload.userId);
                state.requests.outgoing = withoutUser(state.requests.outgoing, action.payload.userId);
            })
            .addCase(removeFriend.fulfilled, (state, action) => {
                state.friends = withoutUser(state.friends, action.payload.userId);
            });

        // Matchers run after the cases above, so they can share action
        // types with them (addCase allows only one reducer per type).
        builder
            .addMatcher(isPending(...friendActions), (state, action) => {
                state.actionStatus[action.meta.arg.userId] = "loading";
            })
            .addMatcher(
                isAnyOf(isFulfilled(...friendActions), isRejected(...friendActions)),
                (state, action) => {
                    delete state.actionStatus[action.meta.arg.userId];
                }
            );
    }
});

export const selectIncomingRequestCount = (state) =>
    state.friends.requests.incoming.length;

export const selectIsFriendActionLoading = (state, userId) =>
    state.friends.actionStatus[userId] === "loading";

export const friendsReducer = friendsSlice.reducer;
