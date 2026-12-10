import { useEffect, useState } from "react";

import { listMyRecaps } from "../services/recapService";

/**
 * The signed-in user's Sound Journey years and when each is available,
 * from the server. `recaps` is null until loaded, and stays null if
 * loading fails: the recap is extra, so nothing else depends on it.
 */
export function useRecaps(userId) {
    const [result, setResult] = useState(null);

    useEffect(() => {
        if (!userId) {
            return undefined;
        }

        let cancelled = false;

        listMyRecaps().then(
            (recaps) => {
                if (!cancelled) {
                    setResult({ userId, recaps });
                }
            },
            () => {
                if (!cancelled) {
                    setResult({ userId, recaps: null });
                }
            }
        );

        return () => {
            cancelled = true;
        };
    }, [userId]);

    return result?.userId === userId ? result.recaps : null;
}
