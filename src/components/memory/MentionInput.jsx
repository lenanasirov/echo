import { forwardRef, useId, useImperativeHandle, useRef, useState } from "react";

import UserAvatar from "../friends/UserAvatar";
import { filterMentionCandidates, getMentionQuery, insertMention } from "../../utils/comments";

/**
 * A one-line text box that suggests people while an @mention is typed:
 * ↑ ↓ to move, Enter or Tab to pick, Esc to close; Enter otherwise calls
 * onSubmit. `candidates` are the people who may be mentioned, loaded by
 * the parent (onFirstFocus is a good time). Other props go to the input.
 */
const MentionInput = forwardRef(function MentionInput({
    value,
    onChange,
    onSubmit,
    onEscape,
    onFirstFocus,
    candidates = [],
    className = "",
    ...inputProps
}, ref) {
    const inputRef = useRef(null);
    const listId = useId();
    const [caret, setCaret] = useState(null);
    const [active, setActive] = useState(0);
    const [closedAt, setClosedAt] = useState(null);
    const focusedOnce = useRef(false);

    useImperativeHandle(ref, () => inputRef.current);

    const mention = caret === null ? null : getMentionQuery(value, caret);
    const suggestions = mention && closedAt !== `${mention.start}:${value}`
        ? filterMentionCandidates(candidates, mention.query)
        : [];
    const open = suggestions.length > 0;
    const activeIndex = Math.min(active, suggestions.length - 1);

    const pick = (person) => {
        const next = insertMention(value, mention.start, caret, person.username);

        onChange(next.text);
        setCaret(next.caret);
        setActive(0);
        requestAnimationFrame(() => {
            inputRef.current?.focus();
            inputRef.current?.setSelectionRange(next.caret, next.caret);
        });
    };

    const handleKeyDown = (event) => {
        if (open) {
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                event.preventDefault();
                const step = event.key === "ArrowDown" ? 1 : -1;
                setActive((activeIndex + step + suggestions.length) % suggestions.length);
                return;
            }

            if (event.key === "Enter" || event.key === "Tab") {
                event.preventDefault();
                pick(suggestions[activeIndex]);
                return;
            }

            if (event.key === "Escape") {
                event.preventDefault();
                setClosedAt(`${mention.start}:${value}`);
                return;
            }
        }

        if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            onSubmit?.();
        } else if (event.key === "Escape") {
            onEscape?.();
        }
    };

    const trackCaret = (event) => setCaret(event.target.selectionStart);

    return (
        <div className="relative min-w-0 flex-1">
            <input
                {...inputProps}
                ref={inputRef}
                value={value}
                role="combobox"
                aria-autocomplete="list"
                aria-expanded={open}
                aria-controls={open ? listId : undefined}
                aria-activedescendant={open ? `${listId}-${activeIndex}` : undefined}
                onChange={(event) => {
                    onChange(event.target.value);
                    setCaret(event.target.selectionStart);
                    setActive(0);
                }}
                onKeyDown={handleKeyDown}
                onKeyUp={trackCaret}
                onClick={trackCaret}
                onFocus={(event) => {
                    trackCaret(event);

                    if (!focusedOnce.current) {
                        focusedOnce.current = true;
                        onFirstFocus?.();
                    }
                }}
                onBlur={() => setCaret(null)}
                className={className}
            />

            {open && (
                <ul
                    id={listId}
                    role="listbox"
                    aria-label="People to mention"
                    className="absolute bottom-full left-0 z-30 mb-3 w-64 max-w-[calc(100vw-3rem)] overflow-hidden rounded-2xl border border-white/10 bg-[#1B1B25] p-1 shadow-2xl shadow-black/50"
                >
                    {suggestions.map((person, index) => (
                        <li
                            key={person.id}
                            id={`${listId}-${index}`}
                            role="option"
                            aria-selected={index === activeIndex}
                            // Before the input's blur, so the pick lands.
                            onMouseDown={(event) => {
                                event.preventDefault();
                                pick(person);
                            }}
                            onMouseEnter={() => setActive(index)}
                            className={`flex cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm ${index === activeIndex ? "bg-white/10" : ""}`}
                        >
                            <UserAvatar user={person} size="xs" />
                            <span className="min-w-0">
                                <span className="block truncate font-medium text-white">{person.name || person.username}</span>
                                <span className="block truncate text-xs text-zinc-400">@{person.username}</span>
                            </span>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
});

export default MentionInput;
