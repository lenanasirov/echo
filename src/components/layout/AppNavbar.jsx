import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { AnimatePresence, motion } from "framer-motion";
import { FiMenu, FiX } from "react-icons/fi";

import Logo from "../common/Logo";
import { useAuth } from "../../hooks/useAuth";
import NavItem from "../common/NavItem";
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

function RequestBadge({ count }) {
    return (
        <CountBadge
            count={count}
            label={`${count} friend ${count === 1 ? "request" : "requests"}`}
        />
    );
}

function AppNavbar() {
    const { logout } = useAuth();
    const [menuOpen, setMenuOpen] = useState(false);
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

    const closeMenu = () => {
        setMenuOpen (false);
    };

    const handleLogout = async () => {
        closeMenu();
        setLogoutError("");
        const result = await logout();
        if (result && !result.success) {
            setLogoutError(result.message);
        }
    };

    return (
        <nav
            className="
                relative
                mx-auto
                flex
                max-w-7xl
                items-center
                justify-between
                px-6
                py-6
                md:px-8
            "
        >

            <Logo />

            {/* Desktop navigation */}
            <div
                className="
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
                    Create Memory
                </NavItem>

                <NavItem to="/friends">
                    Friends
                    <RequestBadge count={incomingRequestCount} />
                </NavItem>

                <NavItem to="/profile">
                    Profile
                </NavItem>

                <NotificationBell count={unreadNotificationCount} />

                <button
                    type="button"
                    onClick={handleLogout}
                    className="
                        text-zinc-400
                        transition
                        duration-200
                        hover:text-white
                        hover:-translate-y-0.5
                    "
                >
                    Logout
                </button>

            </div>

            {/* Mobile bell and menu button */}
            <div className="flex items-center gap-3 md:hidden">
                <NotificationBellLink
                    count={unreadNotificationCount}
                    onClick={closeMenu}
                />

                <button
                    type="button"
                    onClick={() => setMenuOpen(!menuOpen)}
                    className="
                        flex
                        items-center
                        justify-center
                        text-2xl
                        text-zinc-400
                        transition
                        hover:text-white
                    "
                    aria-label={menuOpen ? "Close menu" : "Open menu"}
                >
                    {menuOpen ? <FiX /> : <FiMenu />}
                </button>
            </div>

            {/* Mobile navigation */}
            <AnimatePresence>
                {menuOpen && (
                    <motion.div
                        initial={{
                            opacity: 0,
                            y: -10
                        }}
                        animate={{
                            opacity: 1,
                            y: 0
                        }}
                        exit={{
                            opacity: 0,
                            y: -10
                        }}
                        transition={{
                            duration: 0.2
                        }}
                        className="
                            absolute
                            left-6
                            right-6
                            top-full
                            z-50
                            rounded-2xl
                            border
                            border-white/10
                            bg-[#15151D]
                            p-4
                            shadow-xl
                            md:hidden
                        "
                    >
                        <div className="flex flex-col gap-1">

                            <div onClick={closeMenu}>
                                <NavItem to="/feed">
                                    Feed
                                </NavItem>
                            </div>

                            <div onClick={closeMenu}>
                                <NavItem to="/create">
                                    Create Memory
                                </NavItem>
                            </div>

                            <div onClick={closeMenu}>
                                <NavItem to="/friends">
                                    Friends
                                    <RequestBadge count={incomingRequestCount} />
                                </NavItem>
                            </div>

                            <div onClick={closeMenu}>
                                <NavItem to="/notifications">
                                    Notifications
                                    <CountBadge
                                        count={unreadNotificationCount}
                                        label={`${unreadNotificationCount} unread`}
                                    />
                                </NavItem>
                            </div>

                            <div onClick={closeMenu}>
                                <NavItem to="/profile">
                                    Profile
                                </NavItem>
                            </div>

                            <div
                                className="
                                    mt-2
                                    border-t
                                    border-white/10
                                    pt-3
                                "
                            >
                                <button
                                    type="button"
                                    onClick={handleLogout}
                                    className="
                                        block
                                        w-full
                                        rounded-xl
                                        text-left
                                        text-zinc-400
                                        transition
                                        hover:bg-white/5
                                        hover:text-white
                                    "
                                >
                                    Logout
                                </button>
                            </div>

                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {logoutError && (
                <div
                    role="alert"
                    className="fixed bottom-4 left-4 right-4 z-50 mx-auto flex max-w-lg items-center justify-between gap-4 rounded-xl border border-red-500/20 bg-zinc-900 px-4 py-3 text-sm text-red-400 shadow-lg"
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