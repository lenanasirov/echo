import { useRef, useState } from "react";

import UserAvatar from "../friends/UserAvatar";
import LikersPanel from "./LikersPanel";
import { useAuth } from "../../hooks/useAuth";
import { describeLikedBy } from "../../utils/likes";

/**
 * "Liked by Ana and 2 others" with the newest likers' photos overlapping.
 * Opens the full list. Shows nothing on locked Echoes or without likes.
 */
function LikedBy({ memory, className = "" }) {
    const { user } = useAuth();
    const buttonRef = useRef(null);
    const [isOpen, setIsOpen] = useState(false);

    const recentLikers = memory?.recentLikers ?? [];
    const parts = describeLikedBy(recentLikers, memory?.likes, user?.id);

    if (!memory || memory.locked || parts.length === 0) {
        return null;
    }

    return (
        <>
            <button
                ref={buttonRef}
                type="button"
                aria-haspopup="dialog"
                onClick={(event) => {
                    // Inside a card, a click would otherwise open the Echo.
                    event.stopPropagation();
                    setIsOpen(true);
                }}
                className={`group flex max-w-full items-center gap-2.5 rounded-full py-1 pr-2 text-left text-sm text-zinc-400 transition hover:text-zinc-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-500/50 ${className}`}
            >
                <span className="flex shrink-0 -space-x-2">
                    {recentLikers.map((liker) => (
                        <UserAvatar
                            key={liker.id}
                            user={liker}
                            size="mini"
                            className="ring-2 ring-[#15151D]"
                        />
                    ))}
                </span>

                <span className="min-w-0 truncate">
                    {parts.map((part, index) => (part.strong ? (
                        <span key={index} className="font-medium text-zinc-200 group-hover:text-white">
                            {part.text}
                        </span>
                    ) : (
                        <span key={index}>{part.text}</span>
                    )))}
                </span>
            </button>

            <LikersPanel
                open={isOpen}
                memoryId={memory.id}
                likeCount={memory.likes}
                onClose={() => {
                    setIsOpen(false);
                    buttonRef.current?.focus();
                }}
            />
        </>
    );
}

export default LikedBy;
