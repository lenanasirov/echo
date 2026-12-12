import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { FiUsers, FiX } from "react-icons/fi";

import Logo from "../common/Logo";
import { useAuth } from "../../hooks/useAuth";
import NavItem from "../common/NavItem";
import ProfileMenu from "./ProfileMenu";
import NotificationBell, { NotificationBellLink } from "../notifications/NotificationBell";
import useUnreadNotifications from "../../hooks/useUnreadNotifications";
import { formatBadgeCount } from "../../utils/notifications";
import {
    fetchFriendRequests,
    selectIncomingRequestCount
} from "../../store/slices/friendsSlice";

// Shows how many friend requests or notifications are waiting, if any.
function CountBadge({ count, label }) {
    if (!count) {
        return null;
    }

    return (
        <span
            className="ml-2 rounded-full bg-pink-500 px-2 py-0.5 text-xs font-medium text-white"
            aria-label={label}
        >
            {formatBadgeCount(count)}
        </span>
    );
}

// Phones: Friends as an icon in the top-left corner, with the request count.
function FriendsLink({ count }) {
    const badge = formatBadgeCount(count);

    return (
        <Link
            to="/friends"
            aria-label={count ? `Friends, ${count} friend ${count === 1 ? "request" : "requests"}` : "Friends"}
            className="relative flex h-10 w-10 items-center justify-center rounded-full text-zinc-400 transition hover:bg-white/5 hover:text-white focus-visible:outline-2 focus-visible:outline-purple-400"
        >
            <FiUsers aria-hidden="true" className="text-xl" />
            {badge && (
                <span
                    aria-hidden="true"
                    className="absolute right-0 top-0.5 min-w-5 rounded-full bg-pink-500 px-1.5 py-0.5 text-center text-[10px] font-semibold leading-none text-white ring-2 ring-[#0B0B10]"
                >
                    {badge}
                </span>
            )}
        </Link>
    );
}

function RequestBadge({ count }) {
    return (
        <CountBadge
            count={count}
            label={`${count} friend ${count === 1 ? "request" : "requests"}`}
        />
    );
}

function AppNavbar() {
    const { user, logout } = useAuth();
    const [logoutError, setLogoutError] = useState("");
    const dispatch = useDispatch();
    const incomingRequestCount = useSelector(selectIncomingRequestCount);
    const unreadNotificationCount = useUnreadNotifications();

    // Load incoming requests for the badge, and refresh them when the
    // user returns to the tab.
    useEffect(() => {
        const refresh = () => {
            if (document.visibilityState === "visible") {
                dispatch(fetchFriendRequests());
            }
        };

        refresh();
        document.addEventListener("visibilitychange", refresh);
        return () => document.removeEventListener("visibilitychange", refresh);
    }, [dispatch]);

    const handleLogout = async () => {
        setLogoutError("");
        const result = await logout();
        if (result && !result.success) {
            setLogoutError(result.message);
        }
    };

    return (
        <nav
            aria-label="Top"
            className="
                relative
                mx-auto
                grid
                max-w-7xl
                grid-cols-[1fr_auto_1fr]
                items-center
                px-4
                py-4
                sm:px-6
                md:py-6
                md:px-8
            "
        >

            {/* Phones: Friends in the left corner */}
            <div className="col-start-1 row-start-1 justify-self-start md:hidden">
                <FriendsLink count={incomingRequestCount} />
            </div>

            {/* The logo: centred on phones, on the left on desktop */}
            <div className="col-start-2 row-start-1 justify-self-center md:col-start-1 md:justify-self-start">
                <Logo />
            </div>

            {/* Desktop tabs */}
            <div
                className="
                    col-start-2
                    row-start-1
                    hidden
                    items-center
                    gap-8
                    text-zinc-400
                    md:flex
                "
            >
                <NavItem to="/feed">
                    Feed
                </NavItem>

                <NavItem to="/create">
                    Create Echo
                </NavItem>

                <NavItem to="/friends">
                    Friends
                    <RequestBadge count={incomingRequestCount} />
                </NavItem>
            </div>

            {/* The right corner: the bell, plus the account menu on desktop */}
            <div className="col-start-3 row-start-1 flex items-center justify-self-end gap-4">
                <div className="md:hidden">
                    <NotificationBellLink count={unreadNotificationCount} />
                </div>
                <div className="hidden items-center gap-4 md:flex">
                    <NotificationBell count={unreadNotificationCount} />
                    <ProfileMenu user={user} onLogout={handleLogout} />
                </div>
            </div>

            {logoutError && (
                <div
                    role="alert"
                    className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] left-4 right-4 z-50 mx-auto flex max-w-lg items-center justify-between gap-4 rounded-xl border border-red-500/20 bg-zinc-900 px-4 py-3 text-sm text-red-400 shadow-lg md:bottom-4"
                >
                    <span>{logoutError}</span>
                    <button
                        type="button"
                        onClick={() => setLogoutError("")}
                        className="text-zinc-400 transition hover:text-white"
                        aria-label="Dismiss"
                    >
                        <FiX />
                    </button>
                </div>
            )}

        </nav>
    );
}

export default AppNavbar;