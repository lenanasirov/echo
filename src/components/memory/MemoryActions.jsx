import { FiMessageCircle } from "react-icons/fi";

import QuickComment from "./QuickComment";
import VibeButton from "./VibeButton";
import VibeSummary from "./VibeSummary";

/**
 * Under an Echo, read top to bottom like a conversation: one row with your
 * vibe (with the tray arrow) and who gave vibes on the left and comments,
 * with their count, on the right; then on the Feed (`onFeed`) the latest
 * comment with "View all N comments" and an "Add a comment…" box. You
 * can't react to your own Echo, so there the row starts with who gave
 * vibes ("No vibes yet" until someone reacts). `onComment` opens or
 * scrolls to the comments.
 */
function MemoryActions({ memory, isOwnEcho, onComment, onFeed = false, className = "" }) {
    const commentCount = memory?.commentCount ?? 0;
    const latest = onFeed ? memory?.latestComment : null;

    const openComments = (event) => {
        // Inside a card, a click would otherwise open the Echo.
        event.stopPropagation();
        onComment();
    };

    const commentButton = (
        <button
            type="button"
            onClick={openComments}
            aria-label={`Comment. ${commentCount} ${commentCount === 1 ? "comment" : "comments"}`}
            className="group flex h-10 shrink-0 items-center gap-1.5 rounded-full px-2 text-sm font-medium text-zinc-300 transition hover:bg-white/5 hover:text-white paper:text-zinc-600 paper:hover:bg-black/5 paper:hover:text-[#26263A] focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-500/50"
        >
            <FiMessageCircle aria-hidden="true" className="text-[1.4rem] transition group-hover:scale-110 motion-reduce:transition-none motion-reduce:group-hover:scale-100" />
            <span aria-hidden="true">{commentCount}</span>
        </button>
    );

    return (
        // A container, so the vibe button and line can fit themselves to
        // the row's width rather than the screen's.
        <div className={`@container ${className ?? ""}`}>
            <div className="-mr-2 mt-1 flex min-h-10 items-center gap-2">
                {!isOwnEcho && <VibeButton memory={memory} className="shrink-0" />}
                <VibeSummary memory={memory} showEmpty={isOwnEcho} />
                <div className="ml-auto shrink-0">{commentButton}</div>
            </div>

            {latest && (
                <button
                    type="button"
                    onClick={openComments}
                    className="group mt-2 block w-full text-left text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-500/50"
                >
                    <span className="line-clamp-2 text-zinc-300 paper:text-zinc-600">
                        <span className="font-semibold text-white paper:text-[#26263A]">{latest.user?.name}</span>{" "}
                        {latest.content}
                    </span>
                    {commentCount > 1 && (
                        <span className="mt-1 block text-zinc-500 group-hover:text-zinc-300 paper:group-hover:text-zinc-700">
                            View all {commentCount} comments
                        </span>
                    )}
                </button>
            )}

            {onFeed && <QuickComment memory={memory} />}
        </div>
    );
}

export default MemoryActions;
