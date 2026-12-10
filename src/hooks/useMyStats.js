import { useCallback, useEffect, useRef, useState } from "react";

import { getMyStats } from "../services/statsService";

const ALL_TIME = "all";

function keyFor(year) {
    return year === null ? ALL_TIME : String(year);
}

/**
 * Loads the signed-in user's statistics for Profile: all time (for the
 * profile counts) and the selected year. Each year is loaded once per
 * visit. While a new year loads, the previous year's stats stay shown.
 */
export function useMyStats() {
    const [year, setYearState] = useState(null);
    const [previousYear, setPreviousYear] = useState(null);
    const [results, setResults] = useState({});
    const [attempt, setAttempt] = useState(0);
    const requested = useRef(new Set());

    useEffect(() => {
        const years = year === null ? [null] : [null, year];

        years.forEach((wanted) => {
            const key = keyFor(wanted);

            if (requested.current.has(key)) {
                return;
            }

            requested.current.add(key);

            getMyStats(wanted).then(
                (data) => {
                    setResults((current) => ({
                        ...current,
                        [key]: { status: "success", data }
                    }));
                },
                (error) => {
                    requested.current.delete(key);
                    setResults((current) => ({
                        ...current,
                        [key]: {
                            status: "error",
                            error: error.response?.data?.message || "Couldn't load your stats."
                        }
                    }));
                }
            );
        });
    }, [year, attempt]);

    const setYear = useCallback((nextYear) => {
        setPreviousYear(year);
        setYearState(nextYear);
    }, [year]);

    const retry = useCallback(() => {
        setResults((current) => {
            const next = { ...current };

            Object.keys(next).forEach((key) => {
                if (next[key].status === "error") {
                    delete next[key];
                }
            });

            return next;
        });
        setAttempt((value) => value + 1);
    }, []);

    const selected = results[keyFor(year)];
    const shown = selected?.data ?? results[keyFor(previousYear)]?.data ?? null;

    return {
        year,
        setYear,
        retry,
        allTime: results[ALL_TIME]?.data ?? null,
        stats: shown,
        // The shown stats belong to another year while the selected one loads.
        isRefreshing: Boolean(shown) && !selected?.data,
        status: selected?.status ?? "loading",
        error: selected?.status === "error" ? selected.error : null
    };
}
