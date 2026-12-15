import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { FiX } from "react-icons/fi";

import UserAvatar from "../friends/UserAvatar";

/**
 * Your friends, in a dialog over the profile. Each links to their
 * profile; "Manage friends" goes to the Friends page. Escape and the
 * backdrop close it, and focus goes back to what opened it.
 */
function FriendsListDialog({ open, friends = [], isLoading = false, onClose }) {
    const titleId = useId();
    const closeRef = useRef(null);

    useEffect(() => {
        if (!open) {
            return undefined;
        }

        const opener = document.activeElement;
        closeRef.current?.focus();

        const onKeyDown = (event) => {
            if (event.key === "Escape") {
                onClose();
            }
        };

        document.addEventListener("keydown", onKeyDown);
        return () => {
            document.removeEventListener("keydown", onKeyDown);
            opener?.focus?.();
        };
    }, [open, onClose]);

    return createPortal(
        <AnimatePresence>
            {open && (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.15 }}
                    className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:px-5"
                    onClick={onClose}
                >
                    <motion.div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby={titleId}
                        initial={{ opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 16 }}
                        transition={{ duration: 0.18 }}
                        onClick={(event) => event.stopPropagation()}
                        className="flex max-h-[80vh] w-full flex-col rounded-t-3xl border border-white/10 bg-[#15151D] shadow-2xl shadow-black/40 sm:max-w-md sm:rounded-3xl"
                    >
                        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
                            <h2 id={titleId} className="text-lg font-semibold text-white">
                                Friends
                                {friends.length > 0 && (
                                    <span className="ml-2 text-sm font-normal text-zinc-500">{friends.length}</span>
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

                        <div className="min-h-0 flex-1 overflow-y-auto p-2">
                            {friends.length > 0 ? (
                                <ul>
                                    {friends.map((friend) => (
                                        <li key={friend.id}>
                                            <Link
                                                to={`/u/${encodeURIComponent(friend.username)}`}
                                                onClick={onClose}
                                                className="group flex items-center gap-3 rounded-2xl px-3 py-2.5 transition hover:bg-white/5"
                                            >
                                                <UserAvatar user={friend} size="sm" />
                                                <span className="min-w-0">
                                                    <span className="block truncate font-medium text-white group-hover:text-purple-300">
                                                        {friend.name}
                                                    </span>
                                                    <span className="block truncate text-sm text-zinc-500">
                                                        @{friend.username}
                                                    </span>
                                                </span>
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            ) : (
                                <p className="px-3 py-8 text-center text-sm text-zinc-500">
                                    {isLoading ? "Loading friends..." : "No friends yet."}
                                </p>
                            )}
                        </div>

                        <div className="border-t border-white/10 p-3">
                            <Link
                                to="/friends"
                                onClick={onClose}
                                className="block rounded-full border border-white/10 bg-white/5 px-4 py-2.5 text-center text-sm font-medium text-zinc-300 transition hover:border-purple-400/50 hover:text-white"
                            >
                                {friends.length > 0 ? "Manage friends" : "Find friends"}
                            </Link>
                        </div>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>,
        document.body
    );
}

export default FriendsListDialog;
