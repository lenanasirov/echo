import { motion } from "framer-motion";
import { Link, useNavigate } from "react-router-dom";

import formatRelativeTime from "../../utils/formatRelativeTime";
import useImage from "../../hooks/useImage";
import UserAvatar from "../friends/UserAvatar";
import PrintDetails from "./PrintDetails";
import MemoryActions from "./MemoryActions";
import MoodSongStrip from "./MoodSongStrip";
import EchoPhoto from "./EchoPhoto";
import LongCaption from "./LongCaption";
import LockedPrint from "./LockedPrint";
import VibeAura from "./VibeAura";
import { useAuth } from "../../hooks/useAuth";
import { isMemoryOwner } from "../../utils/memoryUtils";
import { hasVibeAura } from "../../utils/vibes";
import { getPrintCaption } from "../../utils/printCaption";

/**
 * An Echo on the Feed (issue #61), read top to bottom: who posted it,
 * where and when; the photo; their mood and song as one record; their
 * words, led by their name; then friends' vibes, the latest comment and a
 * comment box. With a photo the Echo is a print holding only who and when,
 * the photo and a short caption; the rest sits under it. A locked Echo
 * shows only who posted it, an undeveloped print and their mood, until
 * you post your own.
 */
function MemoryCard({ memory, isLocked = false }) {
    const navigate = useNavigate();

    const { user } = useAuth();
    const isOwnEcho = isMemoryOwner(memory, user);
    // A glowing card keeps its border on hover, so the two don't compete.
    const glows = !isLocked && hasVibeAura(memory);
    const { imageUrl, isLoading } = useImage(memory?.image);
    const caption = memory.caption?.trim();
    // A short caption is handwritten on the print instead.
    const isWritten = Boolean(imageUrl) && Boolean(getPrintCaption(caption));
    const time = formatRelativeTime(memory.createdAt);
    const details = [memory.location, time].filter(Boolean).join(" · ");

    const handleCardClick = () => {
        if (isLocked) {
            return;
        }

        navigate(`/memory/${memory.id}`);
    };

    // With a photo, who posted it is written on the print's top edge. A
    // locked Echo is a print too, one that hasn't developed yet.
    const isOnPrint = !isLoading && (isLocked || Boolean(imageUrl));

    const name = memory.user?.username ? (
        <Link
            to={`/u/${encodeURIComponent(memory.user.username)}`}
            onClick={(event) => event.stopPropagation()}
            className={`transition ${isOnPrint ? "hover:text-purple-700" : "hover:text-purple-300"}`}
        >
            {memory.user.name}
        </Link>
    ) : (
        memory.user?.name
    );

    const who = (
        <>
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
        </>
    );

    // Their mood and song, then their words and friends' vibes: under the
    // print at its width, or in the card when there's no photo.
    const belowPrint = (
        <div className={`flex flex-col gap-3 ${isOnPrint ? "px-1 pt-4" : "px-4 pb-4 pt-3 sm:px-5 sm:pb-5"}`}>
            {/* Their mood and song, as one record */}
            <MoodSongStrip memory={memory} />

            {!isLocked && (
                <>
                    {/* Their words, led by their name, when they
                        weren't handwritten on the print */}
                    {caption && !isWritten && (
                        <LongCaption text={caption} name={name} className="text-[15px] leading-relaxed text-zinc-100" />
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
    );

    return (
        // The card lifts on hover together with its aura.
        <motion.div
            whileHover={{ y: -5 }}
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
        >
            {/* A print shows its vibes in its vibes row, without the glow */}
            <VibeAura memory={isOnPrint ? null : memory}>
                <article
                    onClick={handleCardClick}
                    className={isOnPrint ? (isLocked ? "" : "cursor-pointer") : `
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
                    {/* Who, where and when; on the print when there's a photo */}
                    {!isOnPrint && (
                        <header className="flex min-w-0 items-center gap-3 px-4 py-3 sm:px-5">
                            {who}
                        </header>
                    )}

                    {/* Photo */}
                    {isLoading ? (
                        <div className="flex h-72 items-center justify-center bg-black/20">
                            <div className="h-6 w-6 animate-spin rounded-full border-2 border-white/20 border-t-purple-500" />
                        </div>
                    ) : isLocked ? (
                        // Locked previews carry no image: the backend
                        // withholds it until the viewer posts.
                        <LockedPrint
                            memory={memory}
                            name={name}
                            place={memory.location}
                            time={time}
                            onCreate={() => navigate("/create")}
                            below={belowPrint}
                        />
                    ) : imageUrl ? (
                        // The whole Echo as one print
                        <EchoPhoto
                            image={imageUrl}
                            date={memory.createdAt}
                            selfie={memory.selfie}
                            caption={caption}
                            header={
                                <header className="flex min-w-0 flex-1 items-center gap-2">
                                    <UserAvatar user={memory.user} size="xs" className="size-[min(9cqw,2.5rem)]!" />
                                    <h3 className="min-w-0 max-w-[55%] shrink-0 truncate text-sm font-semibold text-[#26263A]">{name}</h3>
                                    <PrintDetails place={memory.location} time={time} />
                                </header>
                            }
                            alt={caption || ""}
                            below={belowPrint}
                        />
                    ) : null}

                    {/* In the card without a photo */}
                    {!isLoading && !isOnPrint && belowPrint}
                </article>
            </VibeAura>
        </motion.div>
    );
}

export default MemoryCard;
