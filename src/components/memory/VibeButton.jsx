import { useEffect, useId, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { FiCheck, FiChevronUp } from "react-icons/fi";

import { useAuth } from "../../hooks/useAuth";
import {
    removeMemoryVibe,
    selectVibeLoading,
    setMemoryVibe
} from "../../store/slices/memoriesSlice";
import { VIBES, getOneTapVibe, getVibe } from "../../utils/vibes";

// How long a press must last to open the tray instead of reacting.
const HOLD_MS = 450;
const COLUMNS = 4;

/** A vibe colour at some opacity, for tints. */
const tint = (color, alpha) => `${color}${Math.round(alpha * 255).toString(16).padStart(2, "0")}`;

/**
 * The tray of the 8 regular vibes. Arrow keys move (4 across), Enter or
 * Space picks, Escape closes. Picking your current vibe removes it.
 */
function VibeTray({ id, currentVibe, initialVibe, onPick, onClose }) {
    const itemRefs = useRef([]);
    const startIndex = Math.max(0, VIBES.findIndex((vibe) => vibe.id === (currentVibe ?? initialVibe)));
    const [activeIndex, setActiveIndex] = useState(startIndex);

    useEffect(() => {
        itemRefs.current[activeIndex]?.focus();
    }, [activeIndex]);

    const onKeyDown = (event) => {
        // Keys inside the tray never reach the card around it.
        event.stopPropagation();

        const moves = {
            ArrowRight: 1,
            ArrowLeft: -1,
            ArrowDown: COLUMNS,
            ArrowUp: -COLUMNS
        };

        if (event.key in moves) {
            event.preventDefault();
            setActiveIndex((index) => (index + moves[event.key] + VIBES.length) % VIBES.length);
        } else if (event.key === "Home") {
            event.preventDefault();
            setActiveIndex(0);
        } else if (event.key === "End") {
            event.preventDefault();
            setActiveIndex(VIBES.length - 1);
        } else if (event.key === "Escape") {
            event.preventDefault();
            onClose({ returnFocus: true });
        } else if (event.key === "Tab") {
            onClose({ returnFocus: false });
        }
    };

    return (
        <div
            id={id}
            role="menu"
            aria-label="Pick a vibe"
            onKeyDown={onKeyDown}
            onClick={(event) => event.stopPropagation()}
            className="absolute bottom-full left-0 z-30 mb-2 w-[18.5rem] max-w-[calc(100vw-5.5rem)] rounded-3xl border border-white/10 bg-[#1B1B25]/95 p-2 shadow-2xl shadow-black/50 backdrop-blur-xl"
        >
            <div className="grid grid-cols-4 gap-0.5 min-[400px]:gap-1">
                {VIBES.map((vibe, index) => {
                    const isCurrent = vibe.id === currentVibe;

                    return (
                        <button
                            key={vibe.id}
                            ref={(element) => { itemRefs.current[index] = element; }}
                            type="button"
                            role="menuitemradio"
                            aria-checked={isCurrent}
                            tabIndex={index === activeIndex ? 0 : -1}
                            onClick={() => onPick(vibe.id)}
                            onFocus={() => setActiveIndex(index)}
                            className="group relative flex min-w-0 flex-col items-center gap-1 rounded-2xl px-0.5 py-2 text-zinc-300 transition hover:bg-white/5 hover:text-white focus:outline-none focus-visible:bg-white/10 focus-visible:text-white"
                        >
                            <span
                                aria-hidden="true"
                                className="flex h-10 w-10 items-center justify-center rounded-full text-xl leading-none transition min-[400px]:h-11 min-[400px]:w-11 min-[400px]:text-2xl group-hover:scale-110 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                                style={{
                                    backgroundColor: tint(vibe.color, isCurrent ? 0.35 : 0.16),
                                    boxShadow: isCurrent ? `0 0 0 2px ${vibe.color}` : "none"
                                }}
                            >
                                {vibe.emoji}
                            </span>
                            <span className="max-w-full truncate text-[10px] font-medium leading-tight min-[400px]:text-[11px]">{vibe.label}</span>
                            {isCurrent && (
                                <FiCheck
                                    aria-hidden="true"
                                    className="absolute right-0.5 top-1 rounded-full bg-white p-0.5 text-[13px] text-black"
                                />
                            )}
                        </button>
                    );
                })}
            </div>
        </div>
    );
}

/**
 * React to a friend's Echo. One tap gives your last-used vibe (Love it
 * the first time); holding the button, or the arrow beside it, opens the
 * tray. When you already gave a vibe, the button shows it and one tap
 * removes it. Nothing on your own Echo: there, the summary line takes its
 * place.
 */
function VibeButton({ memory }) {
    const dispatch = useDispatch();
    const { user, rememberLastVibe } = useAuth();
    const isSaving = useSelector((state) => selectVibeLoading(state, memory?.id));
    const trayId = useId();

    const [isOpen, setIsOpen] = useState(false);
    const [error, setError] = useState("");
    const rootRef = useRef(null);
    const arrowRef = useRef(null);
    const holdTimer = useRef(null);
    const openedByHold = useRef(false);

    // A press outside closes the tray.
    useEffect(() => {
        if (!isOpen) {
            return undefined;
        }

        const onPointerDown = (event) => {
            if (!rootRef.current?.contains(event.target)) {
                setIsOpen(false);
            }
        };

        document.addEventListener("pointerdown", onPointerDown);
        return () => document.removeEventListener("pointerdown", onPointerDown);
    }, [isOpen]);

    useEffect(() => () => clearTimeout(holdTimer.current), []);

    if (!memory || memory.locked) {
        return null;
    }

    if (user && String(memory.user?.id) === String(user.id)) {
        return null;
    }

    const current = getVibe(memory.viewerVibe);
    const oneTap = getVibe(getOneTapVibe(user?.lastVibe));
    const shown = current ?? oneTap;

    const pick = async (vibeId) => {
        setIsOpen(false);
        setError("");

        try {
            if (vibeId === memory.viewerVibe) {
                await dispatch(removeMemoryVibe(memory.id)).unwrap();
            } else {
                const result = await dispatch(setMemoryVibe({ memoryId: memory.id, vibe: vibeId })).unwrap();
                rememberLastVibe?.(result.lastVibe);
            }
        } catch (saveError) {
            // A second tap while one is saving is skipped, not an error.
            if (saveError?.name !== "ConditionError") {
                setError(typeof saveError === "string" && saveError ? saveError : "Couldn't save your vibe.");
            }
        }
    };

    const closeTray = ({ returnFocus }) => {
        setIsOpen(false);

        if (returnFocus) {
            arrowRef.current?.focus();
        }
    };

    const startHold = (event) => {
        if (event.button !== 0 || isSaving) {
            return;
        }

        openedByHold.current = false;
        clearTimeout(holdTimer.current);
        holdTimer.current = setTimeout(() => {
            openedByHold.current = true;
            setIsOpen(true);
        }, HOLD_MS);
    };

    const endHold = () => clearTimeout(holdTimer.current);

    const onMainClick = (event) => {
        event.stopPropagation();

        if (openedByHold.current) {
            openedByHold.current = false;
            return;
        }

        if (!isSaving) {
            pick(shown.id);
        }
    };

    const label = current
        ? `Remove your vibe, ${current.label}`
        : `React with ${oneTap.label}`;

    return (
        <div ref={rootRef} className="relative flex items-center gap-2">
            <div
                className="flex items-center rounded-full border transition"
                style={current
                    ? { borderColor: tint(current.color, 0.5), backgroundColor: tint(current.color, 0.14) }
                    : { borderColor: "rgba(255,255,255,0.1)" }}
            >
                <button
                    type="button"
                    onClick={onMainClick}
                    onPointerDown={startHold}
                    onPointerUp={endHold}
                    onPointerLeave={endHold}
                    onPointerCancel={endHold}
                    // Holding on a phone would otherwise open the browser's menu.
                    onContextMenu={(event) => event.preventDefault()}
                    disabled={isSaving}
                    aria-label={label}
                    title={`${label}. Hold for more vibes.`}
                    className="group flex select-none items-center gap-2 rounded-l-full py-1.5 pl-3 pr-2 text-sm text-zinc-300 transition hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-500/50 disabled:cursor-wait [-webkit-touch-callout:none]"
                >
                    {isSaving ? (
                        <span
                            aria-hidden="true"
                            className="flex h-5 w-5 items-center justify-center"
                        >
                            <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/20 border-t-purple-400" />
                        </span>
                    ) : (
                        <span
                            aria-hidden="true"
                            className={`text-lg leading-none transition group-hover:scale-110 motion-reduce:transition-none motion-reduce:group-hover:scale-100 ${current ? "" : "opacity-70 grayscale-[0.4]"}`}
                        >
                            {shown.emoji}
                        </span>
                    )}
                    <span className={current ? "font-medium text-white" : ""}>
                        {current ? current.label : "React"}
                    </span>
                </button>

                <button
                    ref={arrowRef}
                    type="button"
                    onClick={(event) => {
                        event.stopPropagation();
                        setIsOpen((open) => !open);
                    }}
                    disabled={isSaving}
                    aria-label="More vibes"
                    aria-haspopup="menu"
                    aria-expanded={isOpen}
                    aria-controls={isOpen ? trayId : undefined}
                    className="flex h-8 w-7 items-center justify-center rounded-r-full border-l border-white/10 pr-1 text-zinc-500 transition hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-500/50 disabled:cursor-wait"
                >
                    <FiChevronUp aria-hidden="true" className={`transition ${isOpen ? "" : "rotate-180"}`} />
                </button>
            </div>

            {isOpen && (
                <VibeTray
                    id={trayId}
                    currentVibe={memory.viewerVibe}
                    initialVibe={oneTap.id}
                    onPick={pick}
                    onClose={closeTray}
                />
            )}

            {error && (
                <p role="alert" className="text-xs text-red-400">
                    {error}
                </p>
            )}
        </div>
    );
}

export default VibeButton;
