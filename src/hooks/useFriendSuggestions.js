import { useEffect, useState } from "react";

import { getFriendSuggestions } from "../services/friendService";

/**
 * People the user may know, loaded while enabled. Loads again when
 * reloadKey changes (such as the number of friends), so someone who
 * became a friend drops out. Failures just show no suggestions.
 */
export function useFriendSuggestions({ enabled, reloadKey }) {
    const [suggestions, setSuggestions] = useState([]);

    useEffect(() => {
        if (!enabled) {
            return undefined;
        }

        let cancelled = false;

        getFriendSuggestions()
            .then((users) => {
                if (!cancelled) {
                    setSuggestions(Array.isArray(users) ? users : []);
                }
            })
            .catch(() => {
                if (!cancelled) {
                    setSuggestions([]);
                }
            });

        return () => {
            cancelled = true;
        };
    }, [enabled, reloadKey]);

    return enabled ? suggestions : [];
}
