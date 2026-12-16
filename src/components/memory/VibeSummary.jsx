import { useRef, useState } from "react";

import UserAvatar from "../friends/UserAvatar";
import VibesPanel from "./VibesPanel";
import { useAuth } from "../../hooks/useAuth";
import { describeVibeSummary, getVibe } from "../../utils/vibes";

/**
 * The summary line under an Echo, e.g. "😂 Mostly Dying · Ana, Ben and 3
 * others", with the newest people's photos ringed in their vibe's colour.
 * Opens the full list. Nothing on locked Echoes; without vibes, nothing,
 * or "No vibes yet" with `showEmpty` (on your own Echo).
 */
function VibeSummary({ memory, showEmpty = false, className = "" }) {
    const { user } = useAuth();
    const buttonRef = useRef(null);
    const [isOpen, setIsOpen] = useState(false);

    const summary = memory && !memory.locked ? describeVibeSummary(memory, user?.id) : null;

    if (!summary) {
        return showEmpty && memory && !memory.locked ? (
            <p className={`py-1 text-sm text-zinc-500 ${className}`}>No vibes yet</p>
        ) : null;
    }

    const faces = (memory.recentVibers ?? []).slice(0, 3);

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
                className={`group flex min-w-0 max-w-full items-center gap-2.5 rounded-full py-1 pr-2 text-left text-sm text-zinc-400 transition hover:text-zinc-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-500/50 ${className}`}
            >
                <span className="flex shrink-0 -space-x-1.5">
                    {faces.map((viber) => (
                        <UserAvatar
                            key={viber.id}
                            user={viber}
                            size="mini"
                            className="border-2 border-[#15151D]"
                            style={{ boxShadow: `0 0 0 1.5px ${getVibe(viber.vibe)?.color ?? "#a855f7"}` }}
                        />
                    ))}
                </span>

                <span className="min-w-0 truncate">
                    <span className="font-medium text-zinc-200 group-hover:text-white">
                        <span aria-hidden="true">{summary.lead.emoji} </span>
                        {summary.lead.text}
                    </span>
                    <span aria-hidden="true"> · </span>
                    <span className="sr-only">, from </span>
                    {summary.people.map((part, index) => (part.strong ? (
                        <span key={index} className="font-medium text-zinc-200 group-hover:text-white">
                            {part.text}
                        </span>
                    ) : (
                        <span key={index}>{part.text}</span>
                    )))}
                </span>
            </button>

            <VibesPanel
                open={isOpen}
                memoryId={memory.id}
                vibeCount={memory.vibeCount}
                vibeCounts={memory.vibeCounts}
                onClose={() => {
                    setIsOpen(false);
                    buttonRef.current?.focus();
                }}
            />
        </>
    );
}

export default VibeSummary;
