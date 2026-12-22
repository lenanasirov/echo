import { useEffect, useId, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { FiEdit2, FiLogOut, FiUser } from "react-icons/fi";

import UserAvatar from "../friends/UserAvatar";

const ITEM_CLASSES = `
    flex
    w-full
    items-center
    gap-3
    rounded-xl
    px-3
    py-2.5
    text-left
    text-sm
    text-zinc-300
    outline-none
    transition
    hover:bg-white/5
    hover:text-white
    focus-visible:bg-white/5
    focus-visible:text-white
`;

// Resting the mouse on the picture opens the menu after a moment, so
// passing over it on the way to the bell doesn't; leaving closes it after
// a moment, so the gap down to the menu is safe to cross.
const HOVER_OPEN_MS = 150;
const HOVER_CLOSE_MS = 300;

/**
 * The signed-in user's picture, opening a menu with Profile, Edit profile
 * and Log out. Resting the mouse on it opens the menu, and leaving closes
 * it; a click opens it to stay (or keeps a hover-opened menu open) until
 * you close it. Arrow keys, Home and End move between the items; Escape,
 * Tab or a click outside closes it.
 */
function ProfileMenu({ user, onLogout }) {
    const [open, setOpen] = useState(false);
    // Opened by hovering: it closes when the mouse leaves, and leaves
    // focus where it is.
    const [openedByHover, setOpenedByHover] = useState(false);
    const hoverTimer = useRef(null);
    const menuId = useId();
    const containerRef = useRef(null);
    const buttonRef = useRef(null);
    const menuRef = useRef(null);
    const location = useLocation();
    const onProfile = location.pathname.startsWith("/profile");

    const items = () => [...(menuRef.current?.querySelectorAll("[role=menuitem]") ?? [])];

    const close = ({ returnFocus = false } = {}) => {
        clearTimeout(hoverTimer.current);
        setOpen(false);

        if (returnFocus) {
            buttonRef.current?.focus();
        }
    };

    useEffect(() => {
        if (!open) {
            return undefined;
        }

        if (!openedByHover) {
            items()[0]?.focus();
        }

        const handlePointerDown = (event) => {
            if (!containerRef.current?.contains(event.target)) {
                setOpen(false);
            }
        };

        document.addEventListener("pointerdown", handlePointerDown);
        return () => document.removeEventListener("pointerdown", handlePointerDown);
    }, [open, openedByHover]);

    useEffect(() => () => clearTimeout(hoverTimer.current), []);

    const handlePointerEnter = (event) => {
        if (event.pointerType !== "mouse") {
            return;
        }

        clearTimeout(hoverTimer.current);

        if (!open) {
            hoverTimer.current = setTimeout(() => {
                setOpenedByHover(true);
                setOpen(true);
            }, HOVER_OPEN_MS);
        }
    };

    const handlePointerLeave = (event) => {
        if (event.pointerType !== "mouse") {
            return;
        }

        clearTimeout(hoverTimer.current);

        // A menu opened by a click or the keyboard stays until you close it.
        if (open && openedByHover) {
            hoverTimer.current = setTimeout(() => setOpen(false), HOVER_CLOSE_MS);
        }
    };

    const handleClick = () => {
        clearTimeout(hoverTimer.current);

        // A click on a hover-opened menu keeps it open instead of closing it.
        if (open && openedByHover) {
            setOpenedByHover(false);
            return;
        }

        setOpenedByHover(false);
        setOpen((value) => !value);
    };

    const handleMenuKeyDown = (event) => {
        const list = items();
        const index = list.indexOf(document.activeElement);
        const focusAt = (next) => list[(next + list.length) % list.length]?.focus();

        switch (event.key) {
            case "ArrowDown":
                event.preventDefault();
                focusAt(index + 1);
                break;
            case "ArrowUp":
                event.preventDefault();
                focusAt(index - 1);
                break;
            case "Home":
                event.preventDefault();
                focusAt(0);
                break;
            case "End":
                event.preventDefault();
                focusAt(list.length - 1);
                break;
            case "Escape":
                event.preventDefault();
                close({ returnFocus: true });
                break;
            case "Tab":
                close();
                break;
            default:
        }
    };

    const handleButtonKeyDown = (event) => {
        if (event.key === "ArrowDown" && !open) {
            event.preventDefault();
            setOpenedByHover(false);
            setOpen(true);
        }
    };

    return (
        <div
            ref={containerRef}
            className="relative"
            onPointerEnter={handlePointerEnter}
            onPointerLeave={handlePointerLeave}
        >
            <button
                ref={buttonRef}
                type="button"
                onClick={handleClick}
                onKeyDown={handleButtonKeyDown}
                aria-label={`Account menu for ${user?.name || user?.username || "you"}`}
                aria-haspopup="menu"
                aria-expanded={open}
                aria-controls={open ? menuId : undefined}
                className={`
                    flex
                    rounded-full
                    ring-2
                    ring-offset-2
                    ring-offset-[#0B0B10]
                    transition
                    hover:ring-purple-400/60
                    focus-visible:outline-none
                    focus-visible:ring-purple-400
                    ${open || onProfile ? "ring-purple-400/80" : "ring-transparent"}
                `}
            >
                <UserAvatar user={user} size="xs" />
            </button>

            {open && (
                <div
                    ref={menuRef}
                    id={menuId}
                    role="menu"
                    aria-label="Account"
                    onKeyDown={handleMenuKeyDown}
                    className="
                        absolute
                        right-0
                        top-full
                        z-50
                        mt-3
                        w-60
                        rounded-2xl
                        border
                        border-white/10
                        bg-[#15151D]
                        p-2
                        shadow-2xl
                        shadow-black/50
                    "
                >
                    <div className="flex items-center gap-3 px-3 pb-3 pt-2" aria-hidden="true">
                        <UserAvatar user={user} size="sm" />
                        <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-white">{user?.name}</p>
                            {user?.username && (
                                <p className="truncate text-xs text-zinc-500">@{user.username}</p>
                            )}
                        </div>
                    </div>

                    <div className="border-t border-white/10 pt-2">
                        <Link role="menuitem" tabIndex={-1} to="/profile" onClick={() => close()} className={ITEM_CLASSES}>
                            <FiUser aria-hidden="true" />
                            Profile
                        </Link>
                        <Link role="menuitem" tabIndex={-1} to="/profile/edit" onClick={() => close()} className={ITEM_CLASSES}>
                            <FiEdit2 aria-hidden="true" />
                            Edit profile
                        </Link>
                    </div>

                    <div className="mt-2 border-t border-white/10 pt-2">
                        <button
                            role="menuitem"
                            tabIndex={-1}
                            type="button"
                            onClick={() => {
                                close();
                                onLogout();
                            }}
                            className={`${ITEM_CLASSES} hover:text-red-300 focus-visible:text-red-300`}
                        >
                            <FiLogOut aria-hidden="true" />
                            Log out
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}

export default ProfileMenu;
