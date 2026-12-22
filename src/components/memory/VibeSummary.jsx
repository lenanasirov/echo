import { useRef, useState } from "react";

import UserAvatar from "../friends/UserAvatar";
import VibesPanel from "./VibesPanel";
import { useAuth } from "../../hooks/useAuth";
import { VIBES, describeVibeSummary, describeVibersShort, getVibe } from "../../utils/vibes";

// Stand-ins for the faces on your own Echo before anyone reacts.
const WAITING = VIBES.slice(0, 3);

/**
 * An Echo without vibes: dashed circles where the faces go, each with a
 * faint vibe, and a line of text ("Waiting for vibes" by default).
 */
export function WaitingForVibes({ text = "Waiting for vibes", className = "" }) {
    return (
        <p className={`flex min-w-0 items-center gap-2 py-1 text-sm text-zinc-400 paper:text-zinc-600 ${className}`}>
            <span aria-hidden="true" className="flex shrink-0 items-center pr-1">
                {WAITING.map((vibe, index) => (
                    <span
                        key={vibe.id}
                        className={`flex h-7 w-7 items-center justify-center rounded-full border-[1.5px] border-dashed border-white/25 bg-[#15151D] text-xs paper:border-zinc-400/70 paper:bg-[#F6F5F1] ${index > 0 ? "-ml-2" : ""}`}
                        style={{ zIndex: WAITING.length - index }}
                    >
                        <span className="opacity-60 grayscale-[35%]">{vibe.emoji}</span>
                    </span>
                ))}
            </span>
            <span className="truncate">{text}</span>
        </p>
    );
}

/**
 * The vibes line under an Echo: the newest 3 people's faces, overlapping,
 * each ringed in its vibe's colour and wearing its emoji, then "Ana, Ben
 * and 3 others" ("Ana and 4 others" for three or more, or in a narrow row). Screen readers hear "Mostly Dying, from Ana, Ben and 3
 * others". Opens the full list. Nothing on locked Echoes; without vibes,
 * nothing, or with `showEmpty` (on your own Echo) the same line waiting:
 * dashed circles where the faces go, each with a faint vibe, and
 * "Waiting for vibes".
 */
function VibeSummary({ memory, showEmpty = false, className = "" }) {
    const { user } = useAuth();
    const buttonRef = useRef(null);
    const [isOpen, setIsOpen] = useState(false);

    const summary = memory && !memory.locked ? describeVibeSummary(memory, user?.id) : null;

    if (!summary) {
        return showEmpty && memory && !memory.locked ? (
            <WaitingForVibes className={className} />
        ) : null;
    }

    const faces = (memory.recentVibers ?? []).slice(0, 3);
    const short = describeVibersShort(memory.recentVibers, memory.vibeCount, user?.id);
    // Three or more names never fit beside the button, so "Ana +3" shows
    // on every screen; one or two are written out where the row has room.
    const alwaysShort = short && short.more >= 2;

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
                className={`group flex min-w-0 max-w-full items-center gap-2 rounded-full py-1 pr-2 text-left text-sm text-zinc-400 transition hover:text-zinc-200 paper:text-zinc-600 paper:hover:text-[#26263A] focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-500/50 ${className}`}
            >
                {/* Overlapping faces, each wearing its vibe's emoji. Earlier
                    faces sit on top, so every emoji stays visible. */}
                <span aria-hidden="true" className="flex shrink-0 items-center pb-0.5 pr-1">
                    {faces.map((viber, index) => {
                        const vibe = getVibe(viber.vibe);

                        return (
                            <span
                                key={viber.id}
                                className={`relative ${index > 0 ? "-ml-2" : ""}`}
                                style={{ zIndex: faces.length - index }}
                            >
                                <UserAvatar
                                    user={viber}
                                    size="tab"
                                    className="border-2 border-[#15151D] paper:border-[#F6F5F1]"
                                    style={{ boxShadow: `0 0 0 1.5px ${vibe?.color ?? "#a855f7"}` }}
                                />
                                {vibe && (
                                    <span className="absolute -bottom-1 -right-1.5 flex h-[1.125rem] w-[1.125rem] items-center justify-center rounded-full bg-[#15151D] text-xs leading-none paper:bg-[#F6F5F1]">
                                        {vibe.emoji}
                                    </span>
                                )}
                            </span>
                        );
                    })}
                </span>

                {/* The newest name and a count ("Ana and 3 others") for three or more
                    people, or in a narrow row (phones); on the narrowest
                    phones only the faces. Screen readers always hear the
                    full names. */}
                {short && (
                    <span aria-hidden="true" className={`flex min-w-0 pr-0.5 leading-tight max-[359px]:hidden ${alwaysShort ? "" : "@min-[26rem]:hidden"}`}>
                        {/* A long name gives way, never the count. The bit of
                            padding is slack, so browser zoom rounding can't
                            cut a short name like "xxx". */}
                        <span className="truncate font-medium text-zinc-200 group-hover:text-white paper:text-[#26263A] paper:group-hover:text-black">
                            {short.name}
                        </span>
                        {short.more > 0 && (
                            <span className="shrink-0 whitespace-pre">
                                {` and ${short.more} ${short.more === 1 ? "other" : "others"}`}
                            </span>
                        )}
                    </span>
                )}
                <span className={`line-clamp-2 min-w-0 leading-tight ${alwaysShort ? "sr-only" : "@max-[26rem]:sr-only"}`}>
                    <span className="sr-only">{summary.lead.text}, from </span>
                    {summary.people.map((part, index) => (part.strong ? (
                        <span key={index} className="font-medium text-zinc-200 group-hover:text-white paper:text-[#26263A] paper:group-hover:text-black">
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
