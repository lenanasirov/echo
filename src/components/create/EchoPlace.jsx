import { useEffect, useId, useRef, useState } from "react";
import { FiCheck, FiMapPin } from "react-icons/fi";

import { PLACE_LEVEL_INFO } from "../../hooks/useLocationSharing";

const LINK = "rounded-md font-medium text-purple-300 transition hover:text-purple-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-500/50";

// The choices, most exact first, as this Echo would show them.
const CHOICES = ["neighborhood", "city", "off"];

/**
 * The place a new Echo is posted from, as one quiet line under its caption,
 * with "Change" to pick how exact it is for this Echo: the neighborhood,
 * the city, or none. It starts from the user's setting (`level`);
 * `echoLocation` is useEchoLocation's for that level.
 */
function EchoPlace({ level, onLevelChange, echoLocation }) {
    const [isOpen, setIsOpen] = useState(false);
    const containerRef = useRef(null);
    const listId = useId();

    // Closes on Escape or a tap elsewhere
    useEffect(() => {
        if (!isOpen) {
            return undefined;
        }

        const onPointerDown = (event) => {
            if (!containerRef.current?.contains(event.target)) {
                setIsOpen(false);
            }
        };
        const onKeyDown = (event) => {
            if (event.key === "Escape") {
                setIsOpen(false);
            }
        };

        document.addEventListener("pointerdown", onPointerDown);
        document.addEventListener("keydown", onKeyDown);
        containerRef.current?.querySelector("[aria-checked=true]")?.focus();

        return () => {
            document.removeEventListener("pointerdown", onPointerDown);
            document.removeEventListener("keydown", onKeyDown);
        };
    }, [isOpen]);

    const choose = (next) => {
        setIsOpen(false);
        onLevelChange(next);
    };

    let text;
    let note = null;

    if (level === "off") {
        text = <span className="text-zinc-500">No location</span>;
    } else if (echoLocation.status === "finding") {
        text = <span className="text-zinc-500">Finding where you are...</span>;
    } else if (echoLocation.status === "found") {
        text = echoLocation.place
            ? <span className="min-w-0 truncate text-zinc-200"><span className="sr-only">Place: </span>{echoLocation.place}</span>
            : <span className="text-zinc-500">Couldn't name this place</span>;
    } else {
        text = (
            <>
                <span className="text-zinc-500">No location</span>
                <span aria-hidden="true" className="text-zinc-600">·</span>
                <button type="button" onClick={echoLocation.retry} className={LINK}>Try again</button>
            </>
        );
        note = <span className="text-amber-300">{echoLocation.message}</span>;
    }

    // What each choice would show: the name once known, else an example
    const describe = (choice) => {
        if (choice === "off") {
            return "Not on this Echo";
        }

        return echoLocation.names[choice] ?? PLACE_LEVEL_INFO[choice].example;
    };

    return (
        <div ref={containerRef} className="relative mt-3 px-1 text-sm">
            <div className="flex min-h-8 items-center gap-2">
                <FiMapPin aria-hidden="true" className="shrink-0 text-zinc-500" />
                <p aria-live="polite" className="flex min-w-0 items-center gap-2">{text}</p>
                <span aria-hidden="true" className="text-zinc-600">·</span>
                <button
                    type="button"
                    onClick={() => setIsOpen((open) => !open)}
                    aria-expanded={isOpen}
                    aria-controls={isOpen ? listId : undefined}
                    className={`shrink-0 ${LINK}`}
                >
                    {level === "off" ? "Add location" : "Change"}
                </button>
            </div>
            {note && <p className="mt-1">{note}</p>}

            {isOpen && (
                <div
                    id={listId}
                    role="radiogroup"
                    aria-label="Place on this Echo"
                    className="absolute left-0 top-full z-30 mt-1 w-64 max-w-full rounded-2xl border border-white/10 bg-[#1B1B24] p-1.5 shadow-2xl shadow-black/60"
                >
                    {CHOICES.map((choice) => (
                        <button
                            key={choice}
                            type="button"
                            role="radio"
                            aria-checked={level === choice}
                            onClick={() => choose(choice)}
                            className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition hover:bg-white/5 focus:outline-none focus-visible:bg-white/10"
                        >
                            <span className="min-w-0 flex-1">
                                <span className="block text-zinc-100">{choice === "off" ? "No location" : PLACE_LEVEL_INFO[choice].label}</span>
                                <span className="block truncate text-xs text-zinc-500">{describe(choice)}</span>
                            </span>
                            {level === choice && <FiCheck aria-hidden="true" className="shrink-0 text-purple-300" />}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}

export default EchoPlace;
