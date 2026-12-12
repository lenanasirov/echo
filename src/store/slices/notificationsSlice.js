import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";

import {
    getUnreadNotificationCount,
    markNotificationsRead as markNotificationsReadApi
} from "../../services/notificationService";

// The bell's unread count (issue #45). The list itself lives in the
// component that shows it, since it is loaded fresh on every open.
const initialState = {
    unreadCount: 0,

    // Bumped each time the list is marked read, so a count that was
    // requested before marking can't bring the old number back.
    markSeq: 0,
    marking: 0
};

function toRejection(error, fallback) {
    return {
        message: error.response?.data?.message || fallback,
        code: error.response?.data?.code ?? null,
        status: error.response?.status ?? null
    };
}

export const fetchUnreadCount = createAsyncThunk(
    "notifications/fetchUnreadCount",
    async (_, { getState, rejectWithValue }) => {
        const markSeq = getState().notifications.markSeq;

        try {
            const { unreadCount } = await getUnreadNotificationCount();
            return { unreadCount, markSeq };
        } catch (error) {
            return rejectWithValue(toRejection(error, "Couldn't check your notifications."));
        }
    }
);

export const markNotificationsRead = createAsyncThunk(
    "notifications/markRead",
    async (upTo, { rejectWithValue }) => {
        try {
            return await markNotificationsReadApi(upTo);
        } catch (error) {
            return rejectWithValue(toRejection(error, "Couldn't mark your notifications as read."));
        }
    }
);

const notificationsSlice = createSlice({
    name: "notifications",
    initialState,
    reducers: {},
    extraReducers: (builder) => {
        builder
            .addCase(fetchUnreadCount.fulfilled, (state, action) => {
                const { unreadCount, markSeq } = action.payload;

                if (state.marking === 0 && markSeq === state.markSeq) {
                    state.unreadCount = unreadCount;
                }
            })
            .addCase(markNotificationsRead.pending, (state) => {
                state.markSeq += 1;
                state.marking += 1;
            })
            .addCase(markNotificationsRead.fulfilled, (state, action) => {
                state.marking -= 1;
                state.unreadCount = action.payload.unreadCount;
            })
            .addCase(markNotificationsRead.rejected, (state) => {
                state.marking -= 1;
            });
    }
});

export const selectUnreadNotificationCount = (state) => state.notifications.unreadCount;

export const notificationsReducer = notificationsSlice.reducer;
