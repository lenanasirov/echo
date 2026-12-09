import { useEffect } from "react";

import { useSelector, useDispatch } from "react-redux";

import { fetchCurrentCycle } from "../store/slices/echoCyclesSlice";
import {
    getDelayUntilCycleEnds,
    hasCycleEnded
} from "../utils/echoCycle";

import { useAuth } from "./useAuth";

/**
 * Keeps the current Echo cycle in sync with the server. The server
 * creates every cycle; this hook only asks for the current one when the
 * app starts, when the known cycle ends, and when the user returns to a
 * tab whose cycle has ended.
 */
function useEchoCycle() {
    const dispatch = useDispatch();

    const cycle = useSelector(
        (state) => state.echoCycle.cycle
    );

    const { user, updateProfile } = useAuth();
    const userId = user?.id ?? null;

    // Load the current cycle once signed in (the endpoint needs a session).
    useEffect(() => {
        if (userId !== null) {
            dispatch(fetchCurrentCycle());
        }
    }, [userId, dispatch]);

    // Ask for the next cycle when this one ends, and when the user comes
    // back to a tab whose cycle ended while it was in the background.
    useEffect(() => {
        if (!cycle || userId === null) {
            return undefined;
        }

        const timer = setTimeout(() => {
            dispatch(fetchCurrentCycle());
        }, getDelayUntilCycleEnds(cycle));

        const refreshIfEnded = () => {
            if (
                document.visibilityState === "visible" &&
                hasCycleEnded(cycle)
            ) {
                dispatch(fetchCurrentCycle());
            }
        };

        window.addEventListener("focus", refreshIfEnded);
        document.addEventListener("visibilitychange", refreshIfEnded);

        return () => {
            clearTimeout(timer);
            window.removeEventListener("focus", refreshIfEnded);
            document.removeEventListener("visibilitychange", refreshIfEnded);
        };
    }, [cycle, userId, dispatch]);

    // A streak continues only from the current or the previous cycle.
    // (The server takes this over in #32 Batch 2.)
    useEffect(() => {
        if (!cycle || !user || !(user.streak > 0)) {
            return;
        }

        const lastCycleId = user.lastStreakCycleId ?? null;

        if (
            lastCycleId !== cycle.id &&
            lastCycleId !== cycle.previousCycleId
        ) {
            updateProfile({
                streak: 0,
                lastStreakCycleId: null
            });
        }
    }, [cycle, user, updateProfile]);

    return cycle;
}

export default useEchoCycle;
