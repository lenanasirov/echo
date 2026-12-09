import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";

import { saveToStorage, getFromStorage } from "../../utils/storage";
import { getCycleUIState } from "../../utils/echoCycle";
import { getCurrentEchoCycle } from "../../services/echoCycleService";

const CYCLE_UI_STORAGE_KEY = "echo-cycle-ui";

const initialState = {
    // The Echo cycle itself is owned by the backend.
    cycle: null,

    // Frontend-only notification/reminder state.
    ui: getFromStorage(CYCLE_UI_STORAGE_KEY) || {
        cycleId: null,
        notificationSent: false,
        notificationPending: false,
        reminderAt: null,
        reminderSent: false
    },

    status: "idle",

    error: null
};

export const fetchCurrentCycle = createAsyncThunk(
    "echoCycle/fetchCurrentCycle",
    async (_, { rejectWithValue }) => {
        try {
            return await getCurrentEchoCycle();
        } catch (error) {
            return rejectWithValue(
                error.response?.data?.message ||
                error.message ||
                "Failed to load the current Echo cycle"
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
    saveToStorage(CYCLE_UI_STORAGE_KEY, { ...state.ui });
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

                const nextUI = getCycleUIState(
                    getFromStorage(CYCLE_UI_STORAGE_KEY),
                    action.payload
                );

                state.ui = nextUI;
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
