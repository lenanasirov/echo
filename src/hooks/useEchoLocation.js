import { useCallback, useEffect, useState } from "react";

import { getCurrentPosition } from "../utils/geolocation";
import { findPlace } from "../services/locationService";

/**
 * Where a new Echo is posted from, when `enabled` (the user shares their
 * location). `status` is "off", "finding", "found" (with `place`, which is
 * null when there's no place to name), "blocked" or "failed" (with
 * `message`). `retry` looks again.
 */
function useEchoLocation(enabled) {
    // The last lookup's outcome, and which try it answered
    const [result, setResult] = useState({ attempt: -1, status: "finding", place: null, message: "" });
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        if (!enabled) {
            return undefined;
        }

        let isActive = true;

        getCurrentPosition()
            .then(findPlace)
            .then((place) => {
                if (isActive) {
                    setResult({ attempt, status: "found", place, message: "" });
                }
            }, (error) => {
                if (isActive) {
                    setResult({
                        attempt,
                        status: error.code === "blocked" ? "blocked" : "failed",
                        place: null,
                        message: error.code ? error.message : "Couldn't find the name of this place. Try again in a moment."
                    });
                }
            });

        return () => {
            isActive = false;
        };
    }, [enabled, attempt]);

    const retry = useCallback(() => setAttempt((current) => current + 1), []);

    if (!enabled) {
        return { status: "off", place: null, message: "", retry };
    }

    // Still looking: this try hasn't answered yet
    if (result.attempt !== attempt) {
        return { status: "finding", place: null, message: "", retry };
    }

    return { status: result.status, place: result.place, message: result.message, retry };
}

export default useEchoLocation;
