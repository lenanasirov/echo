import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { FiHeart, FiX } from "react-icons/fi";

import UserAvatar from "../friends/UserAvatar";
import { useAuth } from "../../hooks/useAuth";
import { getMemoryLikers } from "../../services/memoryService";
import formatRelativeTime from "../../utils/formatRelativeTime";

const errorMessage = (error) => error?.response?.data?.message || "Couldn't load likes.";

/** The list itself, mounted each time the panel opens so it starts fresh. */
function LikersList({ memoryId, onNavigate }) {
    const { user } = useAuth();
    const [likers, setLikers] = useState([]);
    const [nextCursor, setNextCursor] = useState(null);
    const [status, setStatus] = useState("loading");
    const [error, setError] = useState("");
    const [isLoadingMore, setIsLoadingMore] = useState(false);
    const [loadMoreError, setLoadMoreError] = useState("");
    // Where the last Load more's likers start, to move focus there.
    const [firstNewIndex, setFirstNewIndex] = useState(null);
    const listRef = useRef(null);

    // Each first-page request; a retry makes a new one.
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        let isActive = true;

        getMemoryLikers(memoryId).then((page) => {
            if (isActive) {
                setLikers(page.likers);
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
    }, [memoryId, attempt]);

    // After Load more, focus the first new liker so the list reads on.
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
            const page = await getMemoryLikers(memoryId, nextCursor);
            if (page.likers.length > 0) {
                setFirstNewIndex(likers.length);
            }

            setLikers((current) => [...current, ...page.likers]);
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
                <p className="sr-only" role="status">Loading likes...</p>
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

    if (likers.length === 0) {
        return (
            <div className="px-5 py-12 text-center">
                <FiHeart aria-hidden="true" className="mx-auto text-2xl text-zinc-600" />
                <p className="mt-3 text-sm text-zinc-400">No likes yet.</p>
            </div>
        );
    }

    return (
        <div className="p-2">
            <ul ref={listRef}>
                {likers.map((liker) => {
                    const isYou = user && String(user.id) === String(liker.id);

                    return (
                        <li key={liker.id}>
                            <Link
                                to={isYou ? "/profile" : `/u/${encodeURIComponent(liker.username)}`}
                                onClick={onNavigate}
                                className="group flex items-center gap-3 rounded-2xl px-3 py-2.5 transition hover:bg-white/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-500/50"
                            >
                                <UserAvatar user={liker} size="sm" />
                                <span className="min-w-0 flex-1">
                                    <span className="block truncate font-medium text-white group-hover:text-purple-300">
                                        {liker.name}
                                        {isYou && <span className="ml-1.5 text-sm font-normal text-zinc-500">(you)</span>}
                                    </span>
                                    <span className="block truncate text-sm text-zinc-500">@{liker.username}</span>
                                </span>
                                {liker.likedAt && (
                                    <span className="shrink-0 text-xs text-zinc-500">
                                        {formatRelativeTime(liker.likedAt)}
                                    </span>
                                )}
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

const isWide = () => typeof window !== "undefined" && window.matchMedia?.("(min-width: 640px)").matches;

/**
 * Everyone who liked an Echo, newest first: a panel from the right on
 * desktop and a sheet from the bottom on phones. Escape, the backdrop and
 * the close button close it.
 */
function LikersPanel({ open, memoryId, likeCount = 0, onClose }) {
    const titleId = useId();
    const closeRef = useRef(null);
    const reduceMotion = useReducedMotion();
    const hidden = reduceMotion ? {} : isWide() ? { x: 40 } : { y: 40 };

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
                        onClose();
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
                        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
                            <h2 id={titleId} className="text-lg font-semibold text-white">
                                Likes
                                {likeCount > 0 && (
                                    <span className="ml-2 text-sm font-normal text-zinc-500">{likeCount}</span>
                                )}
                            </h2>
                            <button
                                ref={closeRef}
                                type="button"
                                onClick={onClose}
                                aria-label="Close"
                                className="flex h-9 w-9 items-center justify-center rounded-full text-zinc-400 transition hover:bg-white/5 hover:text-white"
                            >
                                <FiX size={18} aria-hidden="true" />
                            </button>
                        </div>

                        <div className="min-h-0 flex-1 overflow-y-auto">
                            <LikersList memoryId={memoryId} onNavigate={onClose} />
                        </div>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>,
        document.body
    );
}

export default LikersPanel;
