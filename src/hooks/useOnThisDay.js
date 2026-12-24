import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { getOnThisDay } from "../services/recapService";
import { getLocalDateKey, getTimeZone, hideOnThisDay, isOnThisDayHidden } from "../utils/onThisDay";

// For a look on the dev server only: /feed?onThisDay=2026-12-15 acts as
// if today were that date. The built app ignores it.
const DEV_DATE = /^\d{4}-\d{2}-\d{2}$/;

function useToday() {
    const [searchParams] = useSearchParams();
    const [today] = useState(() => getLocalDateKey());
    const override = import.meta.env.DEV ? searchParams.get("onThisDay") : null;

    return override && DEV_DATE.test(override) ? override : today;
}

/**
 * On This Day for the Feed: { result, hide }, where result is the Echo to
 * bring back today ({ memory, yearsAgo, monthsAgo }) or null: while
 * loading, without a match, if loading fails, or once hidden with
 * hide(), which lasts until tomorrow. Shared by the Feed (on phones) and
 * the Today panel (on a computer), so it loads once.
 */
function useOnThisDay(userId) {
    const today = useToday();
    // What the server answered, and for which day.
    const [answer, setAnswer] = useState(null);
    const [hiddenOn, setHiddenOn] = useState(null);
    const hidden = !userId || hiddenOn === today || isOnThisDayHidden(userId, today);

    useEffect(() => {
        if (hidden) {
            return undefined;
        }

        let cancelled = false;

        getOnThisDay(today, getTimeZone())
            .then((data) => {
                if (!cancelled) {
                    setAnswer({ userId, date: today, data: data?.memory ? data : null });
                }
            })
            .catch(() => {
                // Only a reminder: without it the Feed is the same.
            });

        return () => {
            cancelled = true;
        };
    }, [userId, today, hidden]);

    const result = !hidden && answer?.userId === userId && answer?.date === today ? answer.data : null;

    const hide = () => {
        hideOnThisDay(userId, today);
        setHiddenOn(today);
    };

    return { result, hide };
}

export default useOnThisDay;
