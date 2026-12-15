import { useEffect, useId, useRef, useState } from "react";
import { FiCheck, FiChevronDown } from "react-icons/fi";

import { MOOD_GROUPS, MOODS } from "../../utils/moods";

/**
 * The mood as a dropdown: the chosen mood on a button, and the 18 moods
 * grouped under Bright, Mellow and Heavy in a list below it. Arrow keys,
 * Home and End move, Enter or Space picks, Escape closes, and typing a
 * letter jumps to the next mood starting with it. `value` and `onChange`
 * use the mood's ID.
 */
function MoodSelect({ value, onChange }) {
    const id = useId();
    const labelId = `${id}-label`;
    const buttonId = `${id}-button`;
    const optionId = (index) => `${id}-option-${index}`;

    const wrapperRef = useRef(null);
    const buttonRef = useRef(null);
    const listRef = useRef(null);

    const [isOpen, setIsOpen] = useState(false);
    const [activeIndex, setActiveIndex] = useState(0);

    const selectedIndex = MOODS.findIndex((mood) => mood.id === value);
    const selected = MOODS[selectedIndex] ?? null;

    const open = () => {
        setActiveIndex(Math.max(0, selectedIndex));
        setIsOpen(true);
    };

    const close = (returnFocus = true) => {
        setIsOpen(false);

        if (returnFocus) {
            buttonRef.current?.focus();
        }
    };

    const choose = (index) => {
        onChange(MOODS[index].id);
        close();
    };

    // Focus the list when it opens, and keep the active mood in view.
    useEffect(() => {
        if (isOpen) {
            listRef.current?.focus();
        }
    }, [isOpen]);

    useEffect(() => {
        if (isOpen) {
            document.getElementById(optionId(activeIndex))?.scrollIntoView({ block: "nearest" });
        }
        // optionId only depends on the stable id.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isOpen, activeIndex]);

    // A click outside closes the list, leaving focus where it went.
    useEffect(() => {
        if (!isOpen) {
            return undefined;
        }

        const onPointerDown = (event) => {
            if (!wrapperRef.current?.contains(event.target)) {
                setIsOpen(false);
            }
        };

        document.addEventListener("pointerdown", onPointerDown);
        return () => document.removeEventListener("pointerdown", onPointerDown);
    }, [isOpen]);

    const handleButtonKeyDown = (event) => {
        if (["ArrowDown", "ArrowUp", "Enter", " "].includes(event.key)) {
            event.preventDefault();
            open();
        }
    };

    const handleListKeyDown = (event) => {
        const last = MOODS.length - 1;
        const moves = {
            ArrowDown: Math.min(last, activeIndex + 1),
            ArrowUp: Math.max(0, activeIndex - 1),
            Home: 0,
            End: last
        };

        if (event.key in moves) {
            event.preventDefault();
            setActiveIndex(moves[event.key]);
        } else if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            choose(activeIndex);
        } else if (event.key === "Escape") {
            event.preventDefault();
            close();
        } else if (event.key === "Tab") {
            close(false);
        } else if (/^[a-z]$/i.test(event.key)) {
            // The next mood starting with this letter, after the active one.
            const letter = event.key.toLowerCase();
            const order = [...MOODS.keys()].map((offset) => (activeIndex + 1 + offset) % MOODS.length);
            const match = order.find((index) => MOODS[index].label.toLowerCase().startsWith(letter));

            if (match !== undefined) {
                setActiveIndex(match);
            }
        }
    };

    return (
        <div ref={wrapperRef} className="relative">
            <p id={labelId} className="text-sm text-zinc-400">Mood</p>

            <button
                ref={buttonRef}
                id={buttonId}
                type="button"
                aria-haspopup="listbox"
                aria-expanded={isOpen}
                aria-labelledby={`${labelId} ${buttonId}`}
                onClick={() => (isOpen ? close() : open())}
                onKeyDown={handleButtonKeyDown}
                className={`mt-3 flex w-full items-center gap-3 rounded-2xl border bg-[#1C1C24] px-4 py-3 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 ${isOpen ? "border-purple-500" : "border-white/10 hover:border-purple-500/60"}`}
            >
                {selected ? (
                    <>
                        <span aria-hidden="true" className="text-xl leading-none">{selected.emoji}</span>
                        <span className="flex-1 text-white">{selected.label}</span>
                    </>
                ) : (
                    <span className="flex-1 text-zinc-500">Pick a mood</span>
                )}
                <FiChevronDown aria-hidden="true" className={`text-zinc-400 transition ${isOpen ? "rotate-180" : ""}`} />
            </button>

            {isOpen && (
                <ul
                    ref={listRef}
                    role="listbox"
                    tabIndex={-1}
                    aria-labelledby={labelId}
                    aria-activedescendant={optionId(activeIndex)}
                    onKeyDown={handleListKeyDown}
                    className="absolute left-0 right-0 top-full z-30 mt-2 max-h-80 overflow-y-auto rounded-2xl [scrollbar-color:rgb(255_255_255/0.2)_transparent] [scrollbar-width:thin] border border-white/10 bg-[#15151D] p-2 shadow-2xl shadow-black/50 focus:outline-none"
                >
                    {MOOD_GROUPS.map((group) => (
                        <li key={group.id} role="presentation">
                            <p id={`${id}-${group.id}`} className="px-3 pb-1 pt-2 text-xs font-medium uppercase tracking-[0.15em] text-zinc-500">
                                {group.label}
                            </p>

                            <ul role="group" aria-labelledby={`${id}-${group.id}`}>
                                {MOODS.map((mood, index) => (mood.group !== group.id ? null : (
                                    <li
                                        key={mood.id}
                                        id={optionId(index)}
                                        role="option"
                                        aria-selected={mood.id === value}
                                        onClick={() => choose(index)}
                                        onPointerMove={() => setActiveIndex(index)}
                                        className={`flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-sm ${index === activeIndex ? "bg-white/10 text-white" : "text-zinc-300"}`}
                                    >
                                        <span aria-hidden="true" className="text-lg leading-none">{mood.emoji}</span>
                                        <span className="flex-1">{mood.label}</span>
                                        {mood.id === value && <FiCheck aria-hidden="true" className="text-purple-300" />}
                                    </li>
                                )))}
                            </ul>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}

export default MoodSelect;
