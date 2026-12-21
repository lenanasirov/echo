import { useContext, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { FiLogOut, FiMapPin, FiSettings } from "react-icons/fi";

import SpotifyPlayerContext from "../spotify/SpotifyPlayerContext";
import { useAuth } from "../../hooks/useAuth";
import useLocationSharing, { PLACE_LEVEL_INFO, PLACE_LEVELS } from "../../hooks/useLocationSharing";

const ITEM_CLASSES = `
    flex
    w-full
    items-center
    gap-3
    rounded-xl
    px-3
    text-left
    text-zinc-300
    outline-none
    transition
    hover:bg-white/5
    hover:text-white
    focus-visible:bg-white/5
    focus-visible:text-white
    disabled:cursor-not-allowed
    disabled:opacity-50
`;

// Below "md", where the tab bar shows: the menu opens as a sheet from the
// bottom there, in thumb reach, instead of hanging off the gear.
// Taller rows on a phone, for fingers
const itemClasses = (isPhone) => `${ITEM_CLASSES} ${isPhone ? "py-3.5 text-base" : "py-2.5 text-sm"}`;

const PHONE_QUERY = "(max-width: 47.98rem)";

function useIsPhone() {
    const [isPhone, setIsPhone] = useState(() => window.matchMedia(PHONE_QUERY).matches);

    useEffect(() => {
        const media = window.matchMedia(PHONE_QUERY);
        const update = () => setIsPhone(media.matches);

        media.addEventListener("change", update);
        return () => media.removeEventListener("change", update);
    }, []);

    return isPhone;
}

function SpotifyIcon() {
    return (
        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-[#1DB954]" fill="currentColor" aria-hidden="true">
            <path d="M12 0C5.372 0 0 5.372 0 12s5.372 12 12 12 12-5.372 12-12S18.628 0 12 0Zm5.503 17.303a.75.75 0 0 1-1.032.247c-2.827-1.728-6.386-2.118-10.578-1.161a.75.75 0 1 1-.334-1.462c4.586-1.047 8.52-.595 11.697 1.345a.75.75 0 0 1 .247 1.031Zm1.473-3.278a.938.938 0 0 1-1.29.309c-3.236-1.99-8.17-2.566-11.997-1.404a.938.938 0 1 1-.545-1.794c4.374-1.327 9.81-.684 13.523 1.6.442.272.58.85.309 1.29Zm.126-3.414c-3.88-2.304-10.286-2.516-13.998-1.39a1.125 1.125 0 1 1-.653-2.153c4.26-1.293 11.343-1.043 15.816 1.613a1.125 1.125 0 0 1-1.165 1.93Z" />
        </svg>
    );
}

/**
 * The gear beside Edit profile: how exact the place on new Echoes is,
 * connect or disconnect Spotify, and log out (phones have no account
 * menu). A dropdown on a computer and a bottom sheet on a phone, which a
 * tap outside or a swipe down closes. Errors go to onError. Keyboard use
 * matches the account menu.
 */
function ProfileSettingsMenu({ onError }) {
    const [open, setOpen] = useState(false);
    const [isPending, setIsPending] = useState(false);
    const menuId = useId();
    const locationLabelId = useId();
    const containerRef = useRef(null);
    const buttonRef = useRef(null);
    const menuRef = useRef(null);
    const isPhone = useIsPhone();
    const reduceMotion = useReducedMotion();

    const { logout } = useAuth();
    const location = useLocationSharing();
    const {
        isConnected,
        isAvailable: isSpotifyAvailable,
        status: spotifyStatus,
        connectSpotify,
        disconnect
    } = useContext(SpotifyPlayerContext);
    const isSpotifyRestoring = !isConnected && spotifyStatus === "connecting";

    const items = () => [...(menuRef.current?.querySelectorAll("[role^=menuitem]") ?? [])];

    const close = ({ returnFocus = false } = {}) => {
        setOpen(false);

        if (returnFocus) {
            buttonRef.current?.focus();
        }
    };

    useEffect(() => {
        if (!open) {
            return undefined;
        }

        items()[0]?.focus();

        const handlePointerDown = (event) => {
            // On a phone the sheet is drawn outside the container
            if (!containerRef.current?.contains(event.target) && !menuRef.current?.contains(event.target)) {
                setOpen(false);
            }
        };

        document.addEventListener("pointerdown", handlePointerDown);
        return () => document.removeEventListener("pointerdown", handlePointerDown);
    }, [open]);

    const handleMenuKeyDown = (event) => {
        const list = items().filter((item) => !item.disabled);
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

    const handleSpotify = async () => {
        close({ returnFocus: true });
        onError("");
        setIsPending(true);

        try {
            // Connecting leaves the page for Spotify's sign-in.
            await (isConnected ? disconnect() : connectSpotify());
            setIsPending(false);
        } catch (error) {
            onError(error.message || (isConnected
                ? "Couldn't disconnect Spotify."
                : "Couldn't connect Spotify."));
            setIsPending(false);
        }
    };

    // The location setting: the menu stays open to show the change, or why
    // it can't.
    const handleLevel = (level) => {
        if (level !== location.level) {
            onError("");
            location.setLevel(level);
        }
    };

    const handleLogout = async () => {
        close();
        onError("");
        const result = await logout();

        if (result && !result.success) {
            onError(result.message);
        }
    };

    const spotifyLabel = isSpotifyRestoring
        ? "Checking Spotify..."
        : isPending
            ? (isConnected ? "Disconnecting..." : "Connecting...")
            : isConnected
                ? "Disconnect Spotify"
                : "Connect Spotify";

    const menuItems = (
        <>
            {/* Location: how exact the place on new Echoes is, by
                default (each Echo can change it) */}
            <div role="group" aria-labelledby={locationLabelId} className="px-3 pb-2 pt-2.5 text-left">
                <p id={locationLabelId} className={`flex items-center gap-3 text-zinc-200 ${isPhone ? "text-base" : "text-sm"}`}>
                    <FiMapPin aria-hidden="true" className="shrink-0" />
                    Place on new Echoes
                </p>
                <div className="mt-2.5 grid grid-cols-[1fr_1fr_auto] gap-1 rounded-full bg-white/5 p-1">
                    {PLACE_LEVELS.map((level) => (
                        <button
                            key={level}
                            role="menuitemradio"
                            aria-checked={location.level === level}
                            tabIndex={-1}
                            type="button"
                            onClick={() => handleLevel(level)}
                            disabled={location.isPending}
                            className={`rounded-full px-3 whitespace-nowrap font-medium ${isPhone ? "py-2.5 text-sm" : "py-1.5 text-xs"} transition focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 disabled:cursor-wait ${location.level === level ? "bg-purple-500 text-white shadow" : "text-zinc-400 hover:text-white"}`}
                        >
                            {PLACE_LEVEL_INFO[level].label}
                        </button>
                    ))}
                </div>
                <p role="status" className={`mt-2 text-xs ${location.error && !location.isPending ? "text-red-300" : "text-zinc-500"}`}>
                    {location.isPending ? "Checking..." : location.error || PLACE_LEVEL_INFO[location.level].example}
                </p>

                {/* The place names' source, which asks to be credited */}
                <a
                    role="menuitem"
                    tabIndex={-1}
                    href="https://www.openstreetmap.org/copyright"
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 inline-block rounded-md text-xs text-zinc-600 transition hover:text-zinc-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-400"
                >
                    Places from © OpenStreetMap
                </a>
            </div>

            <div aria-hidden="true" className="mx-3 my-1 h-px bg-white/10" />

            {isSpotifyAvailable && (
                <button
                    role="menuitem"
                    tabIndex={-1}
                    type="button"
                    onClick={handleSpotify}
                    disabled={isPending || isSpotifyRestoring}
                    className={itemClasses(isPhone)}
                >
                    <SpotifyIcon />
                    {spotifyLabel}
                </button>
            )}

            <button
                role="menuitem"
                tabIndex={-1}
                type="button"
                onClick={handleLogout}
                className={`${itemClasses(isPhone)} hover:text-red-300 focus-visible:text-red-300`}
            >
                <FiLogOut aria-hidden="true" />
                Log out
            </button>
        </>
    );

    return (
        <div ref={containerRef} className="relative">
            <button
                ref={buttonRef}
                type="button"
                onClick={() => setOpen((value) => !value)}
                onKeyDown={(event) => {
                    if (event.key === "ArrowDown" && !open) {
                        event.preventDefault();
                        setOpen(true);
                    }
                }}
                aria-label="Profile settings"
                aria-haspopup="menu"
                aria-expanded={open}
                aria-controls={open ? menuId : undefined}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-black/30 text-zinc-300 backdrop-blur transition hover:border-white/20 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400"
            >
                <FiSettings aria-hidden="true" />
            </button>

            {open && !isPhone && (
                <div
                    ref={menuRef}
                    id={menuId}
                    role="menu"
                    aria-label="Profile settings"
                    onKeyDown={handleMenuKeyDown}
                    className="absolute right-0 top-full z-40 mt-2 w-64 rounded-2xl border border-white/10 bg-[#15151D] p-2 shadow-2xl shadow-black/50"
                >
                    {menuItems}
                </div>
            )}

            {isPhone && createPortal(
                <AnimatePresence>
                    {open && (
                        <motion.div
                            key="backdrop"
                            aria-hidden="true"
                            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.2 }}
                        />
                    )}
                    {open && (
                        <motion.div
                            key="sheet"
                            ref={menuRef}
                            id={menuId}
                            role="menu"
                            aria-label="Profile settings"
                            onKeyDown={handleMenuKeyDown}
                            className="fixed inset-x-0 bottom-0 z-50 mx-auto max-w-lg rounded-t-3xl border border-b-0 border-white/10 bg-[#15151D] px-3 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-2 shadow-2xl shadow-black/60"
                            initial={reduceMotion ? { opacity: 0 } : { y: "100%" }}
                            animate={reduceMotion ? { opacity: 1 } : { y: 0 }}
                            exit={reduceMotion ? { opacity: 0 } : { y: "100%" }}
                            transition={reduceMotion ? { duration: 0.15 } : { type: "spring", stiffness: 420, damping: 40 }}
                            drag={reduceMotion ? false : "y"}
                            dragConstraints={{ top: 0, bottom: 0 }}
                            dragElastic={{ top: 0, bottom: 0.7 }}
                            onDragEnd={(event, info) => {
                                if (info.offset.y > 80 || info.velocity.y > 500) {
                                    close({ returnFocus: true });
                                }
                            }}
                        >
                            <div aria-hidden="true" className="mx-auto mb-2 h-1 w-10 rounded-full bg-white/20" />
                            {menuItems}
                        </motion.div>
                    )}
                </AnimatePresence>,
                document.body
            )}
        </div>
    );
}

export default ProfileSettingsMenu;
