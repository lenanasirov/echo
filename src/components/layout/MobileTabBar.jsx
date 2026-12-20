import { NavLink, useLocation } from "react-router-dom";
import { FiHome, FiPlus } from "react-icons/fi";

import UserAvatar from "../friends/UserAvatar";
import { useAuth } from "../../hooks/useAuth";
import { showsTabBar } from "../../utils/tabBar";

const TAB_CLASSES = `
    flex
    flex-col
    items-center
    justify-end
    gap-1
    pb-2
    text-[11px]
    font-medium
    outline-none
    transition
    focus-visible:text-white
`;

function tabColor(isActive) {
    return isActive ? "text-white" : "text-zinc-500 hover:text-zinc-300";
}

/**
 * Phones only: Feed, Create and Profile pinned to the bottom of the
 * screen. Create is raised in the middle, since posting today's Echo is
 * the main thing to do. Left out while making or editing an Echo.
 */
function MobileTabBar() {
    const { user } = useAuth();
    const { pathname } = useLocation();

    if (!showsTabBar(pathname)) {
        return null;
    }

    return (
        <nav
            aria-label="Main"
            className="
                fixed
                inset-x-0
                bottom-0
                z-40
                border-t
                border-white/10
                bg-[#0B0B10]/90
                pb-[env(safe-area-inset-bottom)]
                backdrop-blur-lg
                md:hidden
            "
        >
            <div className="mx-auto grid h-16 max-w-md grid-cols-3">
                <NavLink to="/feed" className={({ isActive }) => `${TAB_CLASSES} ${tabColor(isActive)}`}>
                    <FiHome aria-hidden="true" className="text-[22px]" />
                    Feed
                </NavLink>

                <NavLink to="/create" className={({ isActive }) => `${TAB_CLASSES} group ${tabColor(isActive)}`}>
                    {({ isActive }) => (
                        <>
                            <span
                                aria-hidden="true"
                                className={`
                                    -mt-7
                                    flex
                                    h-14
                                    w-14
                                    items-center
                                    justify-center
                                    rounded-full
                                    bg-linear-to-br
                                    from-purple-500
                                    to-pink-500
                                    text-2xl
                                    text-white
                                    shadow-lg
                                    shadow-purple-950/60
                                    ring-4
                                    ring-[#0B0B10]
                                    transition
                                    group-active:scale-95
                                    group-focus-visible:ring-purple-300
                                    ${isActive ? "brightness-110" : ""}
                                `}
                            >
                                <FiPlus />
                            </span>
                            Create
                        </>
                    )}
                </NavLink>

                <NavLink to="/profile" className={({ isActive }) => `${TAB_CLASSES} group ${tabColor(isActive)}`}>
                    {({ isActive }) => (
                        <>
                            <span
                                className={`
                                    rounded-full
                                    ring-2
                                    ring-offset-2
                                    ring-offset-[#0B0B10]
                                    transition
                                    group-focus-visible:ring-purple-300
                                    ${isActive ? "ring-white" : "ring-transparent"}
                                `}
                            >
                                <UserAvatar user={user} size="tab" />
                            </span>
                            Profile
                        </>
                    )}
                </NavLink>
            </div>
        </nav>
    );
}

export default MobileTabBar;
