import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { FiChevronLeft, FiChevronRight, FiX } from "react-icons/fi";

import RecapCard from "./RecapCard";

const SWIPE_DISTANCE = 50;

// A soft glow behind each card, so moving between cards is visible even
// when the content is similar.
const GLOWS = [
    "from-purple-600/40",
    "from-pink-600/35",
    "from-indigo-600/40",
    "from-fuchsia-600/35"
];

/** Soft pools of the aura's colours, for a backdrop; hex colours. */
function describeBackdropTint(colors = []) {
    const spots = ["30% 35%", "70% 60%", "45% 80%"];
    const pools = colors.slice(0, 3).map((color, i) => `radial-gradient(ellipse at ${spots[i]}, ${color}66, transparent 60%)`);

    return pools.length > 0 ? pools.join(", ") : "none";
}

/**
 * Shows the Sound Journey cards one at a time. Tap the right or left part
 * of the screen, swipe, or use the arrow keys; Escape closes. Cards never
 * advance on their own.
 */
function RecapViewer({ cards, year, onClose, initialIndex = 0 }) {
    const [index, setIndex] = useState(() => Math.min(Math.max(initialIndex, 0), cards.length - 1));
    const [direction, setDirection] = useState(1);
    const reduceMotion = useReducedMotion();
    const pointerStart = useRef(null);

    const goTo = useCallback((nextIndex) => {
        if (nextIndex < 0 || nextIndex >= cards.length) {
            return;
        }

        setDirection(nextIndex > index ? 1 : -1);
        setIndex(nextIndex);
    }, [cards.length, index]);

    const next = useCallback(() => goTo(index + 1), [goTo, index]);
    const previous = useCallback(() => goTo(index - 1), [goTo, index]);

    useEffect(() => {
        const handleKeyDown = (event) => {
            if (event.key === "ArrowRight") {
                event.preventDefault();
                next();
            } else if (event.key === "ArrowLeft") {
                event.preventDefault();
                previous();
            } else if (event.key === "Escape") {
                event.preventDefault();
                onClose();
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [next, previous, onClose]);

    // A swipe moves by its direction; a tap on the left third goes back and
    // anywhere else goes forward. Buttons and links inside a card keep
    // their own clicks.
    const handlePointerDown = (event) => {
        if (event.target.closest("a, button")) {
            pointerStart.current = null;
            return;
        }

        pointerStart.current = { x: event.clientX, y: event.clientY };
    };

    const handlePointerUp = (event) => {
        const start = pointerStart.current;
        pointerStart.current = null;

        if (!start) {
            return;
        }

        const dx = event.clientX - start.x;
        const dy = event.clientY - start.y;

        if (Math.abs(dx) > SWIPE_DISTANCE && Math.abs(dx) > Math.abs(dy)) {
            if (dx < 0) {
                next();
            } else {
                previous();
            }
            return;
        }

        if (Math.abs(dx) < 10 && Math.abs(dy) < 10) {
            const { left, width } = event.currentTarget.getBoundingClientRect();

            if (event.clientX - left < width / 3) {
                previous();
            } else {
                next();
            }
        }
    };

    const card = cards[index];
    const variants = reduceMotion
        ? {
            enter: { opacity: 0 },
            center: { opacity: 1 },
            exit: { opacity: 0 }
        }
        : {
            enter: (dir) => ({ opacity: 0, x: dir * 60 }),
            center: { opacity: 1, x: 0 },
            exit: (dir) => ({ opacity: 0, x: dir * -60 })
        };

    return (
        <div
            className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-[#0B0B10] text-white"
            role="dialog"
            aria-modal="true"
            aria-label={`Your ${year} Sound Journey`}
        >
            <div
                className={`pointer-events-none absolute inset-0 bg-radial-[at_50%_0%] ${GLOWS[index % GLOWS.length]} to-transparent to-70% transition-colors duration-700`}
                aria-hidden="true"
            />

            {/* A card's own backdrop over the whole screen, fading in and
                out with it: the biggest aura's photo, blurred and dimmed,
                tinted with its vibes' colours. */}
            <AnimatePresence initial={false}>
                {card.backdrop && (
                    <motion.div
                        key={card.id}
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 overflow-hidden"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: reduceMotion ? 0.2 : 0.6 }}
                    >
                        {card.backdrop.url && (
                            <img
                                src={card.backdrop.url}
                                alt=""
                                draggable={false}
                                className="absolute inset-0 h-full w-full scale-125 object-cover opacity-50 blur-3xl"
                            />
                        )}
                        <div className="absolute inset-0" style={{ background: describeBackdropTint(card.backdrop.colors) }} />
                        <div className="absolute inset-0 bg-linear-to-b from-[#0B0B10]/70 via-[#0B0B10]/35 to-[#0B0B10]/85" />
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Progress and close */}
            <div className="relative z-10 px-4 pt-4 sm:px-6">
                <div className="mx-auto flex max-w-xl gap-1.5" aria-hidden="true">
                    {cards.map((item, itemIndex) => (
                        <div key={item.id} className="h-1 flex-1 overflow-hidden rounded-full bg-white/15">
                            <div
                                className={`h-full rounded-full bg-white transition-all duration-300 ${
                                    itemIndex <= index ? "w-full" : "w-0"
                                }`}
                            />
                        </div>
                    ))}
                </div>

                <div className="mx-auto mt-3 flex max-w-xl items-center justify-between">
                    <p className="text-sm text-zinc-400" aria-live="polite">
                        {index + 1} of {cards.length}
                    </p>
                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-full p-2 text-zinc-300 transition hover:bg-white/10 hover:text-white"
                        aria-label="Close Sound Journey"
                    >
                        <FiX className="h-6 w-6" />
                    </button>
                </div>
            </div>

            {/* Card. On a short screen a tall card scrolls here instead of
                running into the buttons below. */}
            <div
                className="relative z-0 flex min-h-0 flex-1 cursor-pointer touch-pan-y select-none overflow-y-auto px-6 py-4"
                onPointerDown={handlePointerDown}
                onPointerUp={handlePointerUp}
                onPointerCancel={() => {
                    pointerStart.current = null;
                }}
            >
                <AnimatePresence mode="wait" custom={direction} initial={false}>
                    <motion.section
                        key={card.id}
                        custom={direction}
                        variants={variants}
                        initial="enter"
                        animate="center"
                        exit="exit"
                        transition={{ duration: reduceMotion ? 0.2 : 0.35, ease: "easeOut" }}
                        // Auto margins centre the card, and keep its top
                        // reachable when it's taller than the space.
                        className="m-auto w-full max-w-md text-center"
                        aria-roledescription="card"
                        aria-label={`${index + 1} of ${cards.length}`}
                    >
                        <RecapCard card={card} onClose={onClose} onRestart={() => goTo(0)} />
                    </motion.section>
                </AnimatePresence>
            </div>

            {/* Buttons for keyboard and screen reader users */}
            <div className="relative z-10 flex justify-center gap-4 pb-6 pt-3">
                <button
                    type="button"
                    onClick={previous}
                    disabled={index === 0}
                    className="rounded-full border border-white/10 bg-white/5 p-3 text-white transition hover:bg-white/10 disabled:opacity-30"
                    aria-label="Previous card"
                >
                    <FiChevronLeft className="h-5 w-5" />
                </button>
                <button
                    type="button"
                    onClick={next}
                    disabled={index === cards.length - 1}
                    className="rounded-full border border-white/10 bg-white/5 p-3 text-white transition hover:bg-white/10 disabled:opacity-30"
                    aria-label="Next card"
                >
                    <FiChevronRight className="h-5 w-5" />
                </button>
            </div>
        </div>
    );
}

export default RecapViewer;
