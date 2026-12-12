import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";

import {
    fetchUnreadCount,
    selectUnreadNotificationCount
} from "../store/slices/notificationsSlice";
import { NOTIFICATION_POLL_MS, shouldRefresh } from "../utils/notifications";

/**
 * The bell's unread count. Checks every minute while the tab is visible,
 * and again when the user comes back to the tab or window.
 */
export default function useUnreadNotifications() {
    const dispatch = useDispatch();
    const unreadCount = useSelector(selectUnreadNotificationCount);

    useEffect(() => {
        let lastRefreshAt = null;

        const refresh = () => {
            const now = Date.now();

            if (document.visibilityState !== "visible" || !shouldRefresh(lastRefreshAt, now)) {
                return;
            }

            lastRefreshAt = now;
            dispatch(fetchUnreadCount());
        };

        refresh();
        const timer = window.setInterval(refresh, NOTIFICATION_POLL_MS);
        document.addEventListener("visibilitychange", refresh);
        window.addEventListener("focus", refresh);

        return () => {
            window.clearInterval(timer);
            document.removeEventListener("visibilitychange", refresh);
            window.removeEventListener("focus", refresh);
        };
    }, [dispatch]);

    return unreadCount;
}
