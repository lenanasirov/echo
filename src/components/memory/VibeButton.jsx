import { useEffect, useId, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { FiCamera, FiCheck, FiChevronUp, FiUser } from "react-icons/fi";

import SnapReactionDialog from "./SnapReactionDialog";
import VibeSelfieDialog from "../profile/VibeSelfieDialog";
import { useAuth } from "../../hooks/useAuth";
import {
    removeMemoryVibe,
    selectVibeLoading,
    setMemoryVibe
} from "../../store/slices/memoriesSlice";
import { VIBES, getOneTapVibe, getVibe } from "../../utils/vibes";

// How long a press must last to open the tray instead of reacting.
const HOLD_MS = 450;
// With a mouse, resting on the button opens the tray, and leaving it (and
// the tray) closes it again, after these short pauses.
const HOVER_OPEN_MS = 400;
const HOVER_CLOSE_MS = 300;
const COLUMNS = 4;
// After the 8 vibes, the tray's two actions: snapping a reaction (a selfie
// taken now, with an extra vibe), and selfie mode for your vibe selfies.
const SNAP_INDEX = VIBES.length;
const SELFIES_INDEX = VIBES.length + 1;
const ITEM_COUNT = VIBES.length + 2;

/** Where an arrow key moves from `index`, over 2 rows of 4 and the actions. */
function moveInTray(index, key) {
    if (key === "ArrowRight") {
        return (index + 1) % ITEM_COUNT;
    }

    if (key === "ArrowLeft") {
        return (index - 1 + ITEM_COUNT) % ITEM_COUNT;
    }

    if (key === "ArrowDown") {
        if (index < COLUMNS) {
            return index + COLUMNS;
        }

        if (index < VIBES.length) {
            return index % COLUMNS < COLUMNS / 2 ? SNAP_INDEX : SELFIES_INDEX;
        }

        return index;
    }

    if (key === "ArrowUp") {
        if (index === SNAP_INDEX) {
            return COLUMNS;
        }

        if (index === SELFIES_INDEX) {
            return VIBES.length - 1;
        }

        return index >= COLUMNS ? index - COLUMNS : index;
    }

    return index;
}

/** A vibe colour at some opacity, for tints. */
const tint = (color, alpha) => `${color}${Math.round(alpha * 255).toString(16).padStart(2, "0")}`;

/**
 * The tray: the 8 regular vibes as emoji (or your vibe selfie for one),
 * then "Snap a reaction" and "My selfies". In selfie mode, tapping an
 * emoji opens its selfie instead of reacting, so it works on phones too.
 * Arrow keys move, Enter or Space picks, Escape closes. Picking your
 * current vibe removes it. Each vibe's name is its accessible name and,
 * on hover, its tooltip.
 */
function VibeTray({ id, currentVibe, initialVibe, selfies, autoFocus = true, onPress, onPick, onSnap, onSelfie, onClose }) {
    const itemRefs = useRef([]);
    const startIndex = Math.max(0, VIBES.findIndex((vibe) => vibe.id === (currentVibe ?? initialVibe)));
    const [activeIndex, setActiveIndex] = useState(startIndex);
    const [isSelfieMode, setIsSelfieMode] = useState(false);
    // Opened by hovering, the tray leaves focus where it is until you use
    // the keys in it.
    const shouldFocus = useRef(autoFocus);

    useEffect(() => {
        if (shouldFocus.current) {
            itemRefs.current[activeIndex]?.focus();
        }
    }, [activeIndex]);

    const onKeyDown = (event) => {
        // Keys inside the tray never reach the card around it.
        event.stopPropagation();
        shouldFocus.current = true;

        if (["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp"].includes(event.key)) {
            event.preventDefault();
            setActiveIndex((index) => moveInTray(index, event.key));
        } else if (event.key === "Home") {
            event.preventDefault();
            setActiveIndex(0);
        } else if (event.key === "End") {
            event.preventDefault();
            setActiveIndex(ITEM_COUNT - 1);
        } else if (event.key === "Escape") {
            event.preventDefault();

            if (isSelfieMode) {
                setIsSelfieMode(false);
            } else {
                onClose({ returnFocus: true });
            }
        } else if (event.key === "Tab") {
            onClose({ returnFocus: false });
        }
    };

    // A snapped reaction is your current vibe: its circle shows that emoji.
    const snapped = getVibe(currentVibe)?.extra ? getVibe(currentVibe) : null;
    const actionClass = "group relative flex min-w-0 flex-col items-center justify-center gap-1.5 rounded-2xl px-1 py-2 text-[11px] font-medium leading-tight transition focus:outline-none focus-visible:bg-white/10 focus-visible:text-white";
    const actionCircleClass = "relative flex h-11 w-11 items-center justify-center rounded-full transition min-[400px]:h-12 min-[400px]:w-12 group-hover:scale-110 motion-reduce:transition-none motion-reduce:group-hover:scale-100";

    return (
        <div
            id={id}
            role="menu"
            aria-label={isSelfieMode ? "Pick a vibe to set its selfie" : "Pick a vibe"}
            onKeyDown={onKeyDown}
            onPointerDown={onPress}
            onClick={(event) => event.stopPropagation()}
            className="absolute bottom-full left-0 z-30 mb-2 w-[16.5rem] max-w-[calc(100vw-5.5rem)] rounded-3xl border border-white/10 bg-[#1B1B25]/95 p-2 shadow-2xl shadow-black/50 backdrop-blur-xl"
        >
            {isSelfieMode && (
                <p aria-hidden="true" className="px-2 pb-1 pt-0.5 text-center text-xs text-zinc-400">
                    Tap an emoji to set its selfie
                </p>
            )}

            <div className="grid grid-cols-4 gap-0.5 min-[400px]:gap-1">
                {VIBES.map((vibe, index) => {
                    const isCurrent = vibe.id === currentVibe;
                    const selfieUrl = selfies[vibe.id];
                    const name = isSelfieMode
                        ? `${selfieUrl ? "Change" : "Take"} your ${vibe.label} selfie`
                        : vibe.label;

                    return (
                        <button
                            key={vibe.id}
                            ref={(element) => { itemRefs.current[index] = element; }}
                            type="button"
                            role={isSelfieMode ? "menuitem" : "menuitemradio"}
                            aria-checked={isSelfieMode ? undefined : isCurrent}
                            aria-label={name}
                            title={name}
                            tabIndex={index === activeIndex ? 0 : -1}
                            onClick={() => (isSelfieMode ? onSelfie(vibe.id) : onPick(vibe.id))}
                            onFocus={() => setActiveIndex(index)}
                            className="group relative flex min-w-0 items-center justify-center rounded-2xl py-2 transition focus:outline-none focus-visible:bg-white/10"
                        >
                            <span
                                aria-hidden="true"
                                className="relative flex h-11 w-11 items-center justify-center rounded-full text-2xl leading-none transition min-[400px]:h-12 min-[400px]:w-12 min-[400px]:text-[1.7rem] group-hover:scale-110 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                                style={{
                                    backgroundColor: tint(vibe.color, isCurrent && !isSelfieMode ? 0.35 : 0.16),
                                    boxShadow: (isCurrent && !isSelfieMode) || selfieUrl ? `0 0 0 2px ${vibe.color}` : "none"
                                }}
                            >
                                {selfieUrl ? (
                                    <>
                                        <img src={selfieUrl} alt="" draggable="false" className="h-full w-full rounded-full object-cover" />
                                        <span className="absolute -bottom-1 -right-1 text-sm leading-none min-[400px]:text-base">{vibe.emoji}</span>
                                    </>
                                ) : vibe.emoji}
                                {isSelfieMode && (
                                    <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full border-2 border-[#1B1B25] bg-purple-500 text-[10px] text-white">
                                        <FiCamera />
                                    </span>
                                )}
                            </span>
                            {isCurrent && !isSelfieMode && (
                                <FiCheck
                                    aria-hidden="true"
                                    className="absolute right-0.5 top-1 rounded-full bg-white p-0.5 text-[13px] text-black"
                                />
                            )}
                        </button>
                    );
                })}
            </div>

            <div className="mt-1 grid grid-cols-2 gap-1 border-t border-white/10 pt-1">
                <button
                    ref={(element) => { itemRefs.current[SNAP_INDEX] = element; }}
                    type="button"
                    role="menuitemradio"
                    aria-checked={Boolean(snapped)}
                    tabIndex={activeIndex === SNAP_INDEX ? 0 : -1}
                    onClick={onSnap}
                    onFocus={() => setActiveIndex(SNAP_INDEX)}
                    title="Take a selfie of your reaction right now"
                    className={`${actionClass} text-zinc-300 hover:bg-white/5 hover:text-white`}
                >
                    <span
                        aria-hidden="true"
                        className={`${actionCircleClass} ${snapped ? "text-2xl leading-none" : "border-2 border-dashed border-purple-400/60 bg-purple-500/10 text-lg text-purple-200"}`}
                        style={snapped ? { backgroundColor: tint(snapped.color, 0.35), boxShadow: `0 0 0 2px ${snapped.color}` } : undefined}
                    >
                        {snapped ? snapped.emoji : <FiCamera />}
                        {snapped && (
                            <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border-2 border-[#1B1B25] bg-purple-500 text-[10px] text-white">
                                <FiCamera />
                            </span>
                        )}
                    </span>
                    <span className="max-w-full truncate">Snap a reaction</span>
                    {snapped && <FiCheck aria-hidden="true" className="absolute right-1 top-1 rounded-full bg-white p-0.5 text-[13px] text-black" />}
                </button>

                <button
                    ref={(element) => { itemRefs.current[SELFIES_INDEX] = element; }}
                    type="button"
                    role="menuitemcheckbox"
                    aria-checked={isSelfieMode}
                    tabIndex={activeIndex === SELFIES_INDEX ? 0 : -1}
                    onClick={() => setIsSelfieMode((mode) => !mode)}
                    onFocus={() => setActiveIndex(SELFIES_INDEX)}
                    title={isSelfieMode ? "Back to reacting" : "Set a selfie for each emoji"}
                    className={`${actionClass} ${isSelfieMode ? "text-white" : "text-zinc-300 hover:bg-white/5 hover:text-white"}`}
                >
                    <span
                        aria-hidden="true"
                        className={`${actionCircleClass} text-lg ${isSelfieMode ? "bg-purple-500 text-white" : "border border-white/15 bg-white/5 text-zinc-200"}`}
                    >
                        {isSelfieMode ? <FiCheck /> : <FiUser />}
                    </span>
                    <span className="max-w-full truncate">{isSelfieMode ? "Done" : "My selfies"}</span>
                </button>
            </div>
        </div>
    );
}

/**
 * React to a friend's Echo. One tap gives your last-used vibe (Love it
 * the first time); holding the button, resting the mouse on it, or the
 * arrow beside it opens the tray. When you already gave a vibe, the button shows it and one tap
 * removes it. A pill in the Echo's action row: the emoji and "Vibe",
 * then the arrow; once you react it fills with your vibe's colour and
 * says which. Nothing on your own Echo.
 */
function VibeButton({ memory, className = "" }) {
    const dispatch = useDispatch();
    const { user, rememberLastVibe, vibeSelfies } = useAuth();
    const isSaving = useSelector((state) => selectVibeLoading(state, memory?.id));
    const trayId = useId();

    const [isOpen, setIsOpen] = useState(false);
    // The dialog opened from the tray: { type: "snap" } or
    // { type: "selfie", vibe }.
    const [dialog, setDialog] = useState(null);
    const [error, setError] = useState("");
    const [announcement, setAnnouncement] = useState("");
    const rootRef = useRef(null);
    const arrowRef = useRef(null);
    const holdTimer = useRef(null);
    const openedByHold = useRef(false);
    const hoverTimer = useRef(null);
    const [openedByHover, setOpenedByHover] = useState(false);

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

    useEffect(() => () => {
        clearTimeout(holdTimer.current);
        clearTimeout(hoverTimer.current);
    }, []);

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
        clearTimeout(hoverTimer.current);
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

    const openDialog = (next) => {
        clearTimeout(hoverTimer.current);
        setIsOpen(false);
        setError("");
        setAnnouncement("");
        setDialog(next);
    };

    const closeDialog = (message) => {
        setDialog(null);
        setAnnouncement(message ?? "");
        arrowRef.current?.focus();
    };

    const closeTray = ({ returnFocus }) => {
        setIsOpen(false);

        if (returnFocus) {
            arrowRef.current?.focus();
        }
    };

    const onHoverStart = (event) => {
        if (event.pointerType !== "mouse" || isSaving || dialog) {
            return;
        }

        clearTimeout(hoverTimer.current);

        if (!isOpen) {
            hoverTimer.current = setTimeout(() => {
                setOpenedByHover(true);
                setIsOpen(true);
            }, HOVER_OPEN_MS);
        }
    };

    const onHoverEnd = (event) => {
        if (event.pointerType !== "mouse") {
            return;
        }

        clearTimeout(hoverTimer.current);

        // A tray opened by a click or the keyboard stays until you close it.
        if (isOpen && openedByHover) {
            hoverTimer.current = setTimeout(() => setIsOpen(false), HOVER_CLOSE_MS);
        }
    };

    const startHold = (event) => {
        // Clicking reacts straight away; the hover pause doesn't open the
        // tray on top of it.
        clearTimeout(hoverTimer.current);

        if (event.button !== 0 || isSaving) {
            return;
        }

        openedByHold.current = false;
        clearTimeout(holdTimer.current);
        holdTimer.current = setTimeout(() => {
            openedByHold.current = true;
            setOpenedByHover(false);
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
        <div
            ref={rootRef}
            onPointerEnter={onHoverStart}
            onPointerLeave={onHoverEnd}
            // Small and quiet beside the faces: a soft tint of your vibe, not a
            // solid outline. With a mouse in a narrow row (the Feed on a
            // desktop) smaller still; touch keeps a finger-sized target.
            className={`relative flex h-9 items-center pointer-fine:@max-[30rem]:h-8 rounded-full border transition ${current ? "" : "border-white/10 bg-white/[0.03] paper:border-black/10 paper:bg-white/60"} ${className}`}
            style={current ? { backgroundColor: tint(current.color, 0.12), borderColor: tint(current.color, 0.4) } : undefined}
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
                className="group flex h-full select-none items-center gap-1.5 rounded-l-full pl-2 pr-2 pointer-fine:@max-[30rem]:pl-1.5 pointer-fine:@max-[30rem]:pr-1.5 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-500/50 disabled:cursor-wait [-webkit-touch-callout:none]"
            >
                {isSaving ? (
                    <span aria-hidden="true" className="flex h-6 w-6 items-center justify-center">
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/20 border-t-purple-400 paper:border-black/15" />
                    </span>
                ) : (
                    <span
                        aria-hidden="true"
                        className="text-[1.15rem] leading-none pointer-fine:@max-[30rem]:text-base transition group-hover:scale-110 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                    >
                        {shown.emoji}
                    </span>
                )}
                {/* In a narrow row (phones, the Feed on a desktop) the emoji
                    alone, so there's room for the faces and names */}
                <span
                    aria-hidden="true"
                    className={`text-sm font-medium @max-[30rem]:hidden ${current ? "text-white paper:text-[#26263A]" : "text-zinc-300 paper:text-zinc-600"}`}
                >
                    {current ? current.label : "Vibe"}
                </span>
            </button>

            <span
                aria-hidden="true"
                className={`h-4 w-px pointer-fine:@max-[30rem]:h-3.5 ${current ? "" : "bg-white/10 paper:bg-black/10"}`}
                style={current ? { backgroundColor: current.color, opacity: 0.3 } : undefined}
            />

            <button
                ref={arrowRef}
                type="button"
                onClick={(event) => {
                    event.stopPropagation();
                    clearTimeout(hoverTimer.current);

                    // Clicking the arrow of a tray hover opened keeps it open.
                    if (isOpen && openedByHover) {
                        setOpenedByHover(false);
                    } else {
                        setOpenedByHover(false);
                        setIsOpen(!isOpen);
                    }
                }}
                disabled={isSaving}
                aria-label="More vibes"
                aria-haspopup="menu"
                aria-expanded={isOpen}
                aria-controls={isOpen ? trayId : undefined}
                className="flex h-full w-7 items-center justify-center rounded-r-full text-sm pointer-fine:@max-[30rem]:w-6 pointer-fine:@max-[30rem]:text-xs text-zinc-400 transition hover:text-white paper:text-zinc-500 paper:hover:text-[#26263A] focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-500/50 disabled:cursor-wait"
            >
                <FiChevronUp aria-hidden="true" className={`transition ${isOpen ? "" : "rotate-180"}`} />
            </button>

            {isOpen && (
                <VibeTray
                    id={trayId}
                    currentVibe={memory.viewerVibe}
                    initialVibe={oneTap.id}
                    selfies={vibeSelfies ?? {}}
                    autoFocus={!openedByHover}
                    // Once you click inside (say, My selfies), it stays open.
                    onPress={() => setOpenedByHover(false)}
                    onPick={pick}
                    onSnap={() => openDialog({ type: "snap" })}
                    onSelfie={(vibe) => openDialog({ type: "selfie", vibe })}
                    onClose={closeTray}
                />
            )}

            {dialog?.type === "snap" && (
                <SnapReactionDialog memory={memory} onDone={closeDialog} />
            )}

            {dialog?.type === "selfie" && (
                <VibeSelfieDialog vibeId={dialog.vibe} onDone={closeDialog} />
            )}

            <p role="status" className="sr-only">
                {announcement}
            </p>

            {error && (
                <p role="alert" className="absolute left-0 top-full mt-1 whitespace-nowrap text-xs text-red-400">
                    {error}
                </p>
            )}
        </div>
    );
}

export default VibeButton;
