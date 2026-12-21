import { useEffect, useRef } from "react";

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
 * tab whose cycle has ended. Streaks are calculated by the server.
 */
function useEchoCycle() {
    const dispatch = useDispatch();

    const cycle = useSelector(
        (state) => state.echoCycle.cycle
    );

    const { user, refreshUser } = useAuth();
    const userId = user?.id ?? null;

    // Load the current cycle once signed in (the endpoint needs a session).
    useEffect(() => {
        if (userId !== null) {
            dispatch(fetchCurrentCycle(userId));
        }
    }, [userId, dispatch]);

    // Ask for the next cycle when this one ends, and when the user comes
    // back to a tab whose cycle ended while it was in the background.
    useEffect(() => {
        if (!cycle || userId === null) {
            return undefined;
        }

        const timer = setTimeout(() => {
            dispatch(fetchCurrentCycle(userId));
        }, getDelayUntilCycleEnds(cycle));

        const refreshIfEnded = () => {
            if (
                document.visibilityState === "visible" &&
                hasCycleEnded(cycle)
            ) {
                dispatch(fetchCurrentCycle(userId));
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

    // A new cycle can end a streak (a missed cycle reads as 0), so ask the
    // server for the user's current streak whenever the cycle changes.
    const cycleId = cycle?.id ?? null;
    const lastCycleIdRef = useRef(cycleId);

    useEffect(() => {
        const previous = lastCycleIdRef.current;
        lastCycleIdRef.current = cycleId;

        if (previous !== null && cycleId !== null && previous !== cycleId) {
            refreshUser();
        }
    }, [cycleId, refreshUser]);

    return cycle;
}

export default useEchoCycle;
