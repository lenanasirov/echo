import { useContext, useEffect, useId, useRef, useState } from "react";
import { FiLogOut, FiMapPin, FiSettings } from "react-icons/fi";

import SpotifyPlayerContext from "../spotify/SpotifyPlayerContext";
import { useAuth } from "../../hooks/useAuth";
import useLocationSharing from "../../hooks/useLocationSharing";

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
    disabled:cursor-not-allowed
    disabled:opacity-50
`;

function SpotifyIcon() {
    return (
        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-[#1DB954]" fill="currentColor" aria-hidden="true">
            <path d="M12 0C5.372 0 0 5.372 0 12s5.372 12 12 12 12-5.372 12-12S18.628 0 12 0Zm5.503 17.303a.75.75 0 0 1-1.032.247c-2.827-1.728-6.386-2.118-10.578-1.161a.75.75 0 1 1-.334-1.462c4.586-1.047 8.52-.595 11.697 1.345a.75.75 0 0 1 .247 1.031Zm1.473-3.278a.938.938 0 0 1-1.29.309c-3.236-1.99-8.17-2.566-11.997-1.404a.938.938 0 1 1-.545-1.794c4.374-1.327 9.81-.684 13.523 1.6.442.272.58.85.309 1.29Zm.126-3.414c-3.88-2.304-10.286-2.516-13.998-1.39a1.125 1.125 0 1 1-.653-2.153c4.26-1.293 11.343-1.043 15.816 1.613a1.125 1.125 0 0 1-1.165 1.93Z" />
        </svg>
    );
}

/**
 * The gear beside Edit profile: share your location with new Echoes (a
 * switch), connect or disconnect Spotify, and log out (phones have no
 * account menu). Errors go to onError. Keyboard use
 * matches the account menu.
 */
function ProfileSettingsMenu({ onError }) {
    const [open, setOpen] = useState(false);
    const [isPending, setIsPending] = useState(false);
    const menuId = useId();
    const containerRef = useRef(null);
    const buttonRef = useRef(null);
    const menuRef = useRef(null);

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
            if (!containerRef.current?.contains(event.target)) {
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

    // A switch: the menu stays open to show it flip, or why it can't.
    const handleLocation = () => {
        onError("");
        location.setSharing(!location.isOn);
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

            {open && (
                <div
                    ref={menuRef}
                    id={menuId}
                    role="menu"
                    aria-label="Profile settings"
                    onKeyDown={handleMenuKeyDown}
                    className="absolute right-0 top-full z-40 mt-2 w-64 rounded-2xl border border-white/10 bg-[#15151D] p-2 shadow-2xl shadow-black/50"
                >
                    <button
                        role="menuitemcheckbox"
                        aria-checked={location.isOn}
                        tabIndex={-1}
                        type="button"
                        onClick={handleLocation}
                        disabled={location.isPending}
                        className={ITEM_CLASSES}
                    >
                        <FiMapPin aria-hidden="true" className="shrink-0" />
                        <span className="flex-1">
                            Share location
                            <span role="status" className={`block text-xs ${location.error && !location.isPending ? "text-red-300" : "text-zinc-500"}`}>
                                {location.isPending ? "Checking..." : location.error || "Adds where you are"}
                            </span>
                        </span>
                        {/* The switch */}
                        <span
                            aria-hidden="true"
                            className={`relative h-5 w-9 shrink-0 rounded-full transition motion-reduce:transition-none ${location.isOn ? "bg-purple-500" : "bg-white/15"}`}
                        >
                            <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-[left] motion-reduce:transition-none ${location.isOn ? "left-[1.125rem]" : "left-0.5"}`} />
                        </span>
                    </button>

                    {isSpotifyAvailable && (
                        <button
                            role="menuitem"
                            tabIndex={-1}
                            type="button"
                            onClick={handleSpotify}
                            disabled={isPending || isSpotifyRestoring}
                            className={ITEM_CLASSES}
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
                        className={`${ITEM_CLASSES} hover:text-red-300 focus-visible:text-red-300`}
                    >
                        <FiLogOut aria-hidden="true" />
                        Log out
                    </button>
                </div>
            )}
        </div>
    );
}

export default ProfileSettingsMenu;
