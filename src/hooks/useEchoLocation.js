import { useCallback, useEffect, useState } from "react";

import { getCurrentPosition } from "../utils/geolocation";
import { findPlace } from "../services/locationService";

/**
 * Where a new Echo is posted from, at `level` ("off", "city" or
 * "neighborhood"). `status` is "off", "finding", "found" (with `place`,
 * null when there's no place to name), "blocked" or "failed" (with
 * `message`). `names` has each level's name once known: a neighborhood's
 * lookup names the city too, so going from one to the other asks only
 * once. `retry` looks again at this level.
 */
function useEchoLocation(level) {
    // Each level's outcome: { status, place, message }
    const [results, setResults] = useState({});
    const known = level === "off" ? null : results[level];

    useEffect(() => {
        if (level === "off" || known) {
            return undefined;
        }

        let isActive = true;

        getCurrentPosition()
            .then((position) => findPlace(position, level))
            .then(({ place, city }) => {
                if (isActive) {
                    setResults((current) => ({
                        ...current,
                        [level]: { status: "found", place, message: "" },
                        ...(level === "neighborhood" && !current.city
                            ? { city: { status: "found", place: city, message: "" } }
                            : {})
                    }));
                }
            }, (error) => {
                if (isActive) {
                    setResults((current) => ({
                        ...current,
                        [level]: {
                            status: error.code === "blocked" ? "blocked" : "failed",
                            place: null,
                            message: error.code ? error.message : "Couldn't find the name of this place. Try again in a moment."
                        }
                    }));
                }
            });

        return () => {
            isActive = false;
        };
    }, [level, known]);

    const retry = useCallback(() => {
        setResults((current) => {
            const next = { ...current };
            delete next[level];
            return next;
        });
    }, [level]);

    const names = {
        city: results.city?.status === "found" ? results.city.place : null,
        neighborhood: results.neighborhood?.status === "found" ? results.neighborhood.place : null
    };

    if (level === "off") {
        return { status: "off", place: null, message: "", names, retry };
    }

    if (!known) {
        return { status: "finding", place: null, message: "", names, retry };
    }

    return { status: known.status, place: known.place, message: known.message, names, retry };
}

export default useEchoLocation;
