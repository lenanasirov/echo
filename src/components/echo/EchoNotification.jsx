import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { FiCamera, FiX } from "react-icons/fi";
import { useLocation, useNavigate } from "react-router-dom";

// Pages it waits behind, until they're left: making an Echo (posting it
// closes the notification for good) and the full-screen ones.
const HIDDEN_ON = [/^\/create\/?$/, /^\/recap\//, /^\/welcome\/?$/, /^\/memory\/[^/]+\/edit\/?$/];

/** A tiny blank print, like the ones the Feed fills; a flame for the reminder. */
function BlankPrint({ isReminder }) {
    return (
        <span aria-hidden="true" className="relative mt-0.5 shrink-0">
            <span className="flex h-[4.25rem] w-[3.25rem] -rotate-6 flex-col rounded-[3px] bg-linear-to-b from-[#FFFFFD] to-[#F1EFEA] p-1.5 pb-3.5 shadow-lg shadow-black/50">
                <span className="flex flex-1 items-center justify-center rounded-[2px] border border-dashed border-zinc-400 bg-zinc-200 text-zinc-500">
                    <FiCamera size={17} />
                </span>
            </span>
            {isReminder && (
                <span className="absolute -bottom-1.5 -right-2 text-lg">🔥</span>
            )}
        </span>
    );
}

/**
 * "Time to Echo" (a new day) or the streak reminder, dropping down from
 * the bell in the top bar and scrolling away with it. It waits while
 * Create is open; posting today's Echo ends it (see useEchoNotification).
 */
function EchoNotification({ type, onClose }) {
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const reduceMotion = useReducedMotion();

    const isReminder = type === "reminder";
    const isHidden = !type || HIDDEN_ON.some((pattern) => pattern.test(pathname));

    const handleCreateEcho = () => {
        onClose();
        navigate("/create");
    };

    return (
        <AnimatePresence>
            {!isHidden && (
                // Lined up with the top bar's content, so it hangs under the bell.
                <motion.div
                    key="echo-notification"
                    initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                    transition={{ duration: 0.2, ease: "easeOut" }}
                    className="pointer-events-none absolute inset-x-0 top-[4.25rem] z-50 md:top-[5rem]"
                >
                    <div className="mx-auto flex max-w-7xl justify-end px-3 sm:px-5 md:px-8">
                        <div
                            role="status"
                            className="pointer-events-auto relative w-full max-w-sm rounded-2xl border border-white/10 bg-[#17171F] p-4 shadow-2xl shadow-black/70"
                        >
                            {/* Points up at the bell */}
                            <span aria-hidden="true" className="absolute -top-[7px] right-[1.1rem] h-3 w-3 rotate-45 border-l border-t border-white/10 bg-[#17171F] md:right-[4.1rem]" />

                            <div className="flex items-start gap-3.5">
                                <BlankPrint isReminder={isReminder} />

                                <div className="min-w-0 flex-1">
                                    <h2 className="font-semibold text-white">
                                        {isReminder ? "Don't lose your streak" : "Time to Echo"}
                                    </h2>
                                    <p className="mt-0.5 text-sm leading-snug text-zinc-400">
                                        {isReminder
                                            ? "Today's Echo is still waiting for you."
                                            : "Capture today's moment and give it a soundtrack."}
                                    </p>
                                </div>

                                <button
                                    type="button"
                                    onClick={onClose}
                                    aria-label="Close"
                                    className="-mr-1.5 -mt-1.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-zinc-500 transition hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-400"
                                >
                                    <FiX aria-hidden="true" />
                                </button>
                            </div>

                            <div className="mt-3.5 flex justify-end gap-2">
                                <button
                                    type="button"
                                    onClick={onClose}
                                    className="rounded-full px-4 py-2 text-sm font-medium text-zinc-400 transition hover:bg-white/5 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-400"
                                >
                                    Later
                                </button>
                                <button
                                    type="button"
                                    onClick={handleCreateEcho}
                                    className="rounded-full bg-linear-to-r from-purple-500 to-pink-500 px-5 py-2 text-sm font-semibold text-white transition hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#17171F]"
                                >
                                    Create Echo
                                </button>
                            </div>
                        </div>
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}

export default EchoNotification;
