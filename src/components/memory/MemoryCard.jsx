import { motion } from "framer-motion";
import { Link, useNavigate } from "react-router-dom";
import { FiLock } from "react-icons/fi";

import formatRelativeTime from "../../utils/formatRelativeTime";
import useImage from "../../hooks/useImage";
import UserAvatar from "../friends/UserAvatar";
import MemoryActions from "./MemoryActions";
import MoodSongStrip from "./MoodSongStrip";
import VibeAura from "./VibeAura";
import { useAuth } from "../../hooks/useAuth";
import { isMemoryOwner } from "../../utils/memoryUtils";
import { hasVibeAura } from "../../utils/vibes";

/**
 * An Echo on the Feed (issue #61), read top to bottom as one piece: who
 * posted it, where and when; the photo; their mood and song as one record;
 * their words, led by their name; then friends' vibes, the latest comment
 * and a comment box. A locked Echo shows only who posted it, a blurred
 * frame and their mood, until you post your own.
 */
function MemoryCard({ memory, isLocked = false }) {
    const navigate = useNavigate();

    const { user } = useAuth();
    const isOwnEcho = isMemoryOwner(memory, user);
    // A glowing card keeps its border on hover, so the two don't compete.
    const glows = !isLocked && hasVibeAura(memory);
    const { imageUrl, isLoading } = useImage(memory?.image);
    const caption = memory.caption?.trim();
    const details = [memory.location, formatRelativeTime(memory.createdAt)].filter(Boolean).join(" · ");

    const handleCardClick = () => {
        if (isLocked) {
            return;
        }

        navigate(`/memory/${memory.id}`);
    };

    const name = memory.user?.username ? (
        <Link
            to={`/u/${encodeURIComponent(memory.user.username)}`}
            onClick={(event) => event.stopPropagation()}
            className="transition hover:text-purple-300"
        >
            {memory.user.name}
        </Link>
    ) : (
        memory.user?.name
    );

    return (
        // The card lifts on hover together with its aura.
        <motion.div
            whileHover={{ y: -5 }}
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
        >
            <VibeAura memory={isLocked ? null : memory}>
                <article
                    onClick={handleCardClick}
                    className={`
                        cursor-pointer
                        overflow-hidden
                        rounded-3xl
                        border
                        border-white/10
                        bg-[#15151D]
                        bg-clip-padding
                        transition-all
                        duration-300
                        ${glows ? "" : "hover:border-purple-500/30 hover:shadow-xl hover:shadow-purple-500/10"}
                    `}
                >
                    {/* Who, where and when */}
                    <header className="flex min-w-0 items-center gap-3 px-4 py-3 sm:px-5">
                        <UserAvatar
                            user={memory.user}
                            size="sm"
                            className="shadow-lg shadow-purple-500/10"
                        />

                        <div className="min-w-0 leading-snug">
                            <h3 className="truncate font-semibold text-white">
                                {name}
                            </h3>
                            {details && (
                                <p className="truncate text-sm text-zinc-400">
                                    {details}
                                </p>
                            )}
                        </div>
                    </header>

                    {/* Photo */}
                    {isLoading ? (
                        <div className="flex h-72 items-center justify-center bg-black/20">
                            <div className="h-6 w-6 animate-spin rounded-full border-2 border-white/20 border-t-purple-500" />
                        </div>
                    ) : isLocked ? (
                        // Locked previews carry no image: the backend
                        // withholds it until the viewer posts.
                        <div className="relative flex h-72 items-center justify-center bg-linear-to-br from-purple-500/20 via-[#15151D] to-pink-500/20 px-6 text-center">
                            <div className="max-w-sm">
                                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-white/20 bg-black/30 text-white">
                                    <FiLock className="text-xl" />
                                </div>
                                <p className="mt-4 text-lg font-semibold text-white">
                                    Echo to unlock
                                </p>
                                <p className="mt-2 text-sm text-zinc-300">
                                    Create your Echo to see what your friends shared.
                                </p>
                                <button
                                    type="button"
                                    onClick={(event) => {
                                        event.stopPropagation();
                                        navigate("/create");
                                    }}
                                    className="mt-5 inline-flex items-center gap-2 rounded-full bg-linear-to-r from-purple-500 to-pink-500 px-5 py-2.5 text-sm font-medium text-white transition hover:scale-105"
                                >
                                    Create Echo
                                </button>
                            </div>
                        </div>
                    ) : imageUrl ? (
                        <div className="overflow-hidden">
                            <motion.img
                                src={imageUrl}
                                alt={caption || ""}
                                whileHover={{ scale: 1.03 }}
                                transition={{ duration: 0.25 }}
                                className="h-72 w-full object-cover"
                            />
                        </div>
                    ) : null}

                    <div className="flex flex-col gap-3 px-4 pb-4 pt-3 sm:px-5 sm:pb-5">
                        {/* Their mood and song, as one record */}
                        <MoodSongStrip memory={memory} />

                        {!isLocked && (
                            <>
                                {/* Their words, led by their name */}
                                {caption && (
                                    <p className="whitespace-pre-line wrap-break-word text-[15px] leading-relaxed text-zinc-100">
                                        <span className="font-semibold text-white">{name}</span>{" "}
                                        {caption}
                                    </p>
                                )}

                                {/* Who gave vibes, then React and Comment */}
                                <MemoryActions
                                    memory={memory}
                                    isOwnEcho={isOwnEcho}
                                    onComment={() => navigate(`/memory/${memory.id}#comment-input`)}
                                    onFeed
                                />
                            </>
                        )}
                    </div>
                </article>
            </VibeAura>
        </motion.div>
    );
}

export default MemoryCard;
