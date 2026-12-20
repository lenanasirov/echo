import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { FiCamera, FiX } from "react-icons/fi";

import UserAvatar from "../friends/UserAvatar";
import { useAuth } from "../../hooks/useAuth";
import { getMemoryVibers } from "../../services/memoryService";
import formatRelativeTime from "../../utils/formatRelativeTime";
import { getVibe, getVibeTabs } from "../../utils/vibes";

const errorMessage = (error) => error?.response?.data?.message || "Couldn't load vibes.";

/**
 * The list itself, for everyone or one vibe. It's mounted again for each
 * tab and each time the panel opens, so it starts fresh. `compact` rows
 * (on the Echo page) are smaller: the face, the name and the vibe's name.
 */
export function VibersList({ memoryId, vibe, onNavigate, compact = false }) {
    const { user } = useAuth();
    const [vibers, setVibers] = useState([]);
    const [nextCursor, setNextCursor] = useState(null);
    const [status, setStatus] = useState("loading");
    const [error, setError] = useState("");
    const [isLoadingMore, setIsLoadingMore] = useState(false);
    const [loadMoreError, setLoadMoreError] = useState("");
    // Where the last Load more's people start, to move focus there.
    const [firstNewIndex, setFirstNewIndex] = useState(null);
    const listRef = useRef(null);

    // Each first-page request; a retry makes a new one.
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        let isActive = true;

        getMemoryVibers(memoryId, { vibe }).then((page) => {
            if (isActive) {
                setVibers(page.vibers);
                setNextCursor(page.nextCursor);
                setStatus("ready");
            }
        }, (loadError) => {
            if (isActive) {
                setError(errorMessage(loadError));
                setStatus("error");
            }
        });

        return () => {
            isActive = false;
        };
    }, [memoryId, vibe, attempt]);

    // After Load more, focus the first new person so the list reads on.
    useEffect(() => {
        if (firstNewIndex !== null) {
            listRef.current?.querySelectorAll("a")[firstNewIndex]?.focus();
        }
    }, [firstNewIndex]);

    const retry = () => {
        setStatus("loading");
        setError("");
        setAttempt((current) => current + 1);
    };

    const loadMore = async () => {
        setIsLoadingMore(true);
        setLoadMoreError("");

        try {
            const page = await getMemoryVibers(memoryId, { vibe, before: nextCursor });
            if (page.vibers.length > 0) {
                setFirstNewIndex(vibers.length);
            }

            setVibers((current) => [...current, ...page.vibers]);
            setNextCursor(page.nextCursor);
        } catch (loadError) {
            setLoadMoreError(errorMessage(loadError));
        } finally {
            setIsLoadingMore(false);
        }
    };

    if (status === "loading") {
        return (
            <div aria-busy="true" className="p-2">
                <p className="sr-only" role="status">Loading vibes...</p>
                {[0, 1, 2].map((index) => (
                    <div key={index} aria-hidden="true" className="flex items-center gap-3 px-3 py-2.5">
                        <span className="h-10 w-10 shrink-0 animate-pulse rounded-full bg-white/10" />
                        <span className="flex-1 space-y-2">
                            <span className="block h-3 w-1/3 animate-pulse rounded bg-white/10" />
                            <span className="block h-3 w-1/4 animate-pulse rounded bg-white/5" />
                        </span>
                    </div>
                ))}
            </div>
        );
    }

    if (status === "error") {
        return (
            <div role="alert" className="px-5 py-10 text-center">
                <p className="text-sm text-red-400">{error}</p>
                <button
                    type="button"
                    onClick={retry}
                    className="mt-4 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm text-zinc-200 transition hover:border-purple-400/50 hover:text-white"
                >
                    Try again
                </button>
            </div>
        );
    }

    if (vibers.length === 0) {
        return (
            <div className="px-5 py-12 text-center">
                <span aria-hidden="true" className="text-2xl opacity-50 grayscale">🥰</span>
                <p className="mt-3 text-sm text-zinc-400">No vibes yet.</p>
            </div>
        );
    }

    return (
        <div className="p-2">
            <ul ref={listRef}>
                {vibers.map((viber) => {
                    const isYou = user && String(user.id) === String(viber.id);
                    const viberVibe = getVibe(viber.vibe);

                    return (
                        <li key={viber.id}>
                            <Link
                                to={isYou ? "/profile" : `/u/${encodeURIComponent(viber.username)}`}
                                onClick={onNavigate}
                                className={`group flex items-center gap-3 rounded-2xl px-3 transition hover:bg-white/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-500/50 ${compact ? "py-1.5" : "py-2.5"}`}
                            >
                                <span className="relative shrink-0">
                                    <UserAvatar
                                        user={viber}
                                        size={compact ? "xs" : "md"}
                                        style={viberVibe ? { boxShadow: `0 0 0 2px #15151D, 0 0 0 ${compact ? 3.5 : 4}px ${viberVibe.color}` } : undefined}
                                    />
                                    {viberVibe && (
                                        <span
                                            aria-hidden="true"
                                            title={viberVibe.label}
                                            className={`absolute flex items-center justify-center rounded-full bg-[#15151D] leading-none ${compact ? "-bottom-1 -right-1.5 h-5 w-5 text-xs" : "-bottom-1.5 -right-2 h-7 w-7 text-lg"}`}
                                        >
                                            {viberVibe.emoji}
                                        </span>
                                    )}
                                </span>
                                <span className="min-w-0 flex-1">
                                    <span className="block truncate font-medium text-white group-hover:text-purple-300">
                                        {viber.name}
                                        {isYou && <span className="ml-1.5 text-sm font-normal text-zinc-500">(you)</span>}
                                    </span>
                                    {!compact && <span className="block truncate text-sm text-zinc-500">@{viber.username}</span>}
                                </span>
                                <span className="flex shrink-0 flex-col items-end gap-0.5">
                                    {/* The emoji is on the photo; screen readers hear its name here. */}
                                    {viberVibe && (
                                        <span className="flex items-center">
                                            {viber.inTheMoment && (
                                                <FiCamera aria-hidden="true" title="Snapped" className="text-sm text-zinc-400" />
                                            )}
                                            {/* Shown in compact rows, in place of the time */}
                                            <span className={compact ? "ml-1 text-sm text-zinc-400" : "sr-only"}>
                                                {viberVibe.label}
                                                {viber.inTheMoment ? ", snapped" : ""}
                                            </span>
                                        </span>
                                    )}
                                    {viber.vibedAt && !compact && (
                                        <span className="text-xs text-zinc-500">
                                            {formatRelativeTime(viber.vibedAt)}
                                        </span>
                                    )}
                                </span>
                            </Link>
                        </li>
                    );
                })}
            </ul>

            {loadMoreError && (
                <p role="alert" className="px-3 pt-2 text-center text-sm text-red-400">
                    {loadMoreError}
                </p>
            )}

            {nextCursor && (
                <div className="p-2">
                    <button
                        type="button"
                        onClick={loadMore}
                        disabled={isLoadingMore}
                        className="w-full rounded-full border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-medium text-zinc-300 transition hover:border-purple-400/50 hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        {isLoadingMore ? "Loading..." : loadMoreError ? "Try again" : "Load more"}
                    </button>
                </div>
            )}
        </div>
    );
}

/**
 * Tabs for everyone and each vibe given, e.g. "All 12 · ⚡ 5 · 🌀 4".
 * Arrow keys, Home and End move between them.
 */
function VibeTabs({ tabs, total, selected, panelId, onSelect }) {
    const options = [{ id: null, text: `All ${total}`, label: `All, ${total}` }, ...tabs.map((tab) => ({
        id: tab.vibe.id,
        text: `${tab.vibe.emoji} ${tab.count}`,
        label: `${tab.vibe.label}, ${tab.count}`
    }))];
    const tabRefs = useRef([]);
    const selectedIndex = Math.max(0, options.findIndex((option) => option.id === selected));

    const onKeyDown = (event) => {
        const last = options.length - 1;
        const next = {
            ArrowRight: selectedIndex === last ? 0 : selectedIndex + 1,
            ArrowLeft: selectedIndex === 0 ? last : selectedIndex - 1,
            Home: 0,
            End: last
        }[event.key];

        if (next !== undefined) {
            event.preventDefault();
            onSelect(options[next].id);
            tabRefs.current[next]?.focus();
        }
    };

    return (
        <div
            role="tablist"
            aria-label="Vibes"
            onKeyDown={onKeyDown}
            className="flex gap-2 overflow-x-auto border-b border-white/10 px-5 py-3 [scrollbar-width:none]"
        >
            {options.map((option, index) => {
                const isSelected = index === selectedIndex;

                return (
                    <button
                        key={option.id ?? "all"}
                        ref={(element) => { tabRefs.current[index] = element; }}
                        type="button"
                        role="tab"
                        aria-selected={isSelected}
                        aria-controls={panelId}
                        aria-label={option.label}
                        tabIndex={isSelected ? 0 : -1}
                        onClick={() => onSelect(option.id)}
                        className={`shrink-0 rounded-full border px-3 py-1.5 text-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-500/50 ${isSelected
                            ? "border-purple-400/50 bg-purple-500/15 font-medium text-white"
                            : "border-white/10 text-zinc-400 hover:border-white/20 hover:text-white"}`}
                    >
                        {option.text}
                    </button>
                );
            })}
        </div>
    );
}

const isWide = () => typeof window !== "undefined" && window.matchMedia?.("(min-width: 640px)").matches;

/**
 * Everyone who gave an Echo a vibe, newest first, with a tab for each
 * vibe: a panel from the right on desktop and a sheet from the bottom on
 * phones. Escape, the backdrop and the close button close it.
 */
function VibesPanel({ open, memoryId, vibeCount = 0, vibeCounts = {}, onClose }) {
    const titleId = useId();
    const panelId = useId();
    const closeRef = useRef(null);
    const reduceMotion = useReducedMotion();
    const hidden = reduceMotion ? {} : isWide() ? { x: 40 } : { y: 40 };
    const [selectedVibe, setSelectedVibe] = useState(null);
    const tabs = getVibeTabs(vibeCounts);
    // A vibe nobody has any more shows everyone instead.
    const shownVibe = tabs.some((tab) => tab.vibe.id === selectedVibe) ? selectedVibe : null;

    useEffect(() => {
        if (!open) {
            return undefined;
        }

        closeRef.current?.focus();

        const onKeyDown = (event) => {
            if (event.key === "Escape") {
                onClose();
            }
        };

        document.addEventListener("keydown", onKeyDown);
        return () => document.removeEventListener("keydown", onKeyDown);
    }, [open, onClose]);

    const close = () => {
        setSelectedVibe(null);
        onClose();
    };

    return createPortal(
        <AnimatePresence>
            {open && (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.15 }}
                    className="fixed inset-0 z-50 flex items-end bg-black/60 backdrop-blur-sm sm:items-stretch sm:justify-end"
                    onClick={(event) => {
                        event.stopPropagation();
                        close();
                    }}
                >
                    <motion.div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby={titleId}
                        initial={{ opacity: 0, ...hidden }}
                        animate={{ opacity: 1, x: 0, y: 0 }}
                        exit={{ opacity: 0, ...hidden }}
                        transition={{ duration: 0.2, ease: "easeOut" }}
                        onClick={(event) => event.stopPropagation()}
                        className="flex max-h-[80vh] w-full flex-col rounded-t-3xl border border-white/10 bg-[#15151D] shadow-2xl shadow-black/40 sm:max-h-none sm:max-w-sm sm:rounded-none sm:rounded-l-3xl sm:border-y-0 sm:border-r-0"
                    >
                        <div className="flex items-center justify-between px-5 py-4">
                            <h2 id={titleId} className="text-lg font-semibold text-white">
                                Vibes
                                {vibeCount > 0 && (
                                    <span className="ml-2 text-sm font-normal text-zinc-500">{vibeCount}</span>
                                )}
                            </h2>
                            <button
                                ref={closeRef}
                                type="button"
                                onClick={close}
                                aria-label="Close"
                                className="flex h-9 w-9 items-center justify-center rounded-full text-zinc-400 transition hover:bg-white/5 hover:text-white"
                            >
                                <FiX size={18} aria-hidden="true" />
                            </button>
                        </div>

                        {tabs.length > 1 ? (
                            <VibeTabs
                                tabs={tabs}
                                total={vibeCount}
                                selected={shownVibe}
                                panelId={panelId}
                                onSelect={setSelectedVibe}
                            />
                        ) : (
                            <div className="border-b border-white/10" />
                        )}

                        <div
                            id={panelId}
                            role={tabs.length > 1 ? "tabpanel" : undefined}
                            className="min-h-0 flex-1 overflow-y-auto"
                        >
                            <VibersList
                                key={shownVibe ?? "all"}
                                memoryId={memoryId}
                                vibe={shownVibe}
                                onNavigate={close}
                            />
                        </div>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>,
        document.body
    );
}

export default VibesPanel;
