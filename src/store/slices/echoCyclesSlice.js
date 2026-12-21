import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";

import { saveToStorage, getFromStorage } from "../../utils/storage";
import { getCycleUIState } from "../../utils/echoCycle";
import { getCurrentEchoCycle } from "../../services/echoCycleService";

// Each user's own: whoever signs in on this browser hears about their day.
const cycleUIKey = (userId) => `echo-cycle-ui:${userId}`;

const initialState = {
    // The Echo cycle itself is owned by the backend.
    cycle: null,

    // Frontend-only notification/reminder state, for the signed-in user.
    ui: {
        userId: null,
        cycleId: null,
        notificationSent: false,
        notificationPending: false,
        reminderAt: null,
        reminderSent: false
    },

    status: "idle",

    error: null
};

/** Today's cycle, for the signed-in user (`userId`). */
export const fetchCurrentCycle = createAsyncThunk(
    "echoCycle/fetchCurrentCycle",
    async (_userId, { rejectWithValue }) => {
        try {
            return await getCurrentEchoCycle();
        } catch (error) {
            return rejectWithValue(
                error.response?.data?.message ||
                error.message ||
                "Couldn't check today's Echo."
            );
        }
    },
    {
        // One request at a time; timers, focus and mounts may all ask.
        condition: (_, { getState }) =>
            getState().echoCycle.status !== "loading"
    }
);

function saveUI(state) {
    if (state.ui.userId !== null) {
        saveToStorage(cycleUIKey(state.ui.userId), { ...state.ui });
    }
}

const echoCyclesSlice = createSlice({
    name: "echoCycle",

    initialState,

    reducers: {
        markNotificationSent: (state) => {
            if (!state.cycle) {
                return;
            }

            state.ui.notificationSent = true;
            state.ui.notificationPending = false;
            saveUI(state);
        },

        markReminderSent: (state) => {
            if (!state.cycle) {
                return;
            }

            state.ui.reminderSent = true;
            saveUI(state);
        }
    },

    extraReducers: (builder) => {
        builder
            .addCase(fetchCurrentCycle.pending, (state) => {
                state.status = "loading";
                state.error = null;
            })

            .addCase(fetchCurrentCycle.fulfilled, (state, action) => {
                state.status = "success";
                state.error = null;
                state.cycle = action.payload;

                const userId = action.meta.arg ?? null;
                const nextUI = getCycleUIState(
                    userId === null ? null : getFromStorage(cycleUIKey(userId)),
                    action.payload
                );

                state.ui = { ...nextUI, userId };
                saveUI(state);
            })

            .addCase(fetchCurrentCycle.rejected, (state, action) => {
                // Keep the last known cycle so the app keeps working offline.
                state.status = "failed";
                state.error = action.payload;
            });
    }
});

export const {
    markNotificationSent,
    markReminderSent
} = echoCyclesSlice.actions;

export const echoCyclesReducer = echoCyclesSlice.reducer;
