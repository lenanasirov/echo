import { motion, useReducedMotion } from "framer-motion";

import CommentsSection from "./CommentsSection";
import { VibersList } from "./VibesPanel";
import { WaitingForVibes } from "./VibeSummary";
import { useAuth } from "../../hooks/useAuth";

const TABS = [
    { id: "comments", label: "Comments" },
    { id: "vibes", label: "Vibes" }
];

/**
 * Beside the print on the Echo page: who sent which vibe, then the
 * comments and the box to add one. On a computer both show, one under the
 * other, no taller than the screen, the comments scrolling inside; on a
 * phone it's a sheet under the print, with a tab for each.
 * `tab` and `onTab` say which tab is shown on a phone.
 */
function EchoTalk({ memory, tab, onTab, className = "" }) {
    const reduceMotion = useReducedMotion();
    const { user } = useAuth();
    const isOwnEcho = Boolean(user) && memory.user?.id === user.id;
    const vibeCount = memory.vibeCount ?? 0;
    const commentCount = memory.commentCount ?? memory.comments?.length ?? 0;
    const counts = { comments: commentCount, vibes: vibeCount };

    return (
        <motion.section
            aria-label="Vibes and comments"
            initial={reduceMotion ? false : { opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15, duration: 0.4, ease: "easeOut" }}
            className={`rounded-[1.75rem] border border-white/10 bg-[#15151D] px-4 pb-5 pt-2.5 shadow-[0_-16px_40px_rgba(0,0,0,0.45)] sm:px-5 lg:flex lg:max-h-[calc(100dvh-3rem)] lg:flex-col lg:pt-5 ${className}`}
        >
            {/* A phone's sheet: a handle, then a tab each */}
            <div className="lg:hidden">
                <span aria-hidden="true" className="mx-auto mb-3 block h-1 w-10 rounded-full bg-white/20" />
                <div className="mb-4 flex gap-6 border-b border-white/10 text-sm">
                    {TABS.map(({ id, label }) => (
                        <button
                            key={id}
                            type="button"
                            aria-pressed={tab === id}
                            onClick={() => onTab(id)}
                            className={`-mb-px border-b-2 pb-2.5 font-medium transition focus:outline-none focus-visible:text-white ${tab === id ? "border-white text-white" : "border-transparent text-zinc-500 hover:text-zinc-300"}`}
                        >
                            {label} <span className={tab === id ? "text-zinc-300" : ""}>{counts[id]}</span>
                        </button>
                    ))}
                </div>
            </div>

            {/* Who sent which vibe */}
            <div className={`lg:shrink-0 ${tab === "vibes" ? "" : "hidden lg:block"}`}>
                <h2 className="sr-only text-xs font-semibold uppercase tracking-[0.08em] text-zinc-400 lg:not-sr-only">
                    Vibes{vibeCount > 0 ? ` · ${vibeCount}` : ""}
                </h2>
                {vibeCount > 0 ? (
                    <div className="quiet-scrollbar -mx-3 lg:max-h-40 lg:overflow-y-auto">
                        {/* Fetched again when the vibes change */}
                        <VibersList
                            key={JSON.stringify(memory.vibeCounts ?? {})}
                            memoryId={memory.id}
                            compact
                        />
                    </div>
                ) : isOwnEcho ? (
                    // The print already says it's waiting for vibes.
                    <p className="py-2 text-sm text-zinc-500 lg:mt-1">
                        Your friends' vibes will show up here.
                    </p>
                ) : (
                    // On a friend's Echo, you can be first.
                    <WaitingForVibes
                        text="Be the first to send a vibe"
                        className="mt-2 lg:mt-3"
                    />
                )}
                <div aria-hidden="true" className="my-4 hidden h-px bg-white/10 lg:block" />
            </div>

            {/* The comments, then the box to add one */}
            <div className={`min-h-0 flex-1 flex-col ${tab === "comments" ? "flex" : "hidden lg:flex"}`}>
                <CommentsSection memory={memory} inPanel />
            </div>
        </motion.section>
    );
}

export default EchoTalk;
