import { useEffect, useRef, useState } from "react";

/**
 * A caption too long to handwrite on the print (see getPrintCaption),
 * shown under it: at most three lines, ending in "…", so a long caption
 * doesn't stretch the card. Screen readers still read all of it. `name`,
 * when given, leads it in bold. With `expandable` (the Echo page), a
 * "more" button shows when the caption is cut, and opens the rest.
 */
function LongCaption({ text, name = null, className = "", expandable = false }) {
    const textRef = useRef(null);
    const [isOpen, setIsOpen] = useState(false);
    const [isCut, setIsCut] = useState(false);

    useEffect(() => {
        const element = textRef.current;

        if (!expandable || !element || typeof ResizeObserver === "undefined") {
            return undefined;
        }

        // Cut when the clamped text is taller than the three lines shown.
        const observer = new ResizeObserver(() => {
            setIsCut(element.scrollHeight > element.clientHeight + 1);
        });
        observer.observe(element);

        return () => observer.disconnect();
    }, [expandable, text]);

    return (
        <div className="min-w-0">
            <p ref={textRef} className={`whitespace-pre-line wrap-break-word ${isOpen ? "" : "line-clamp-3"} ${className}`}>
                {name && <span className="font-semibold text-white">{name} </span>}
                {text}
            </p>
            {expandable && (isCut || isOpen) && (
                <button
                    type="button"
                    onClick={(event) => {
                        event.stopPropagation();
                        setIsOpen((open) => !open);
                    }}
                    aria-expanded={isOpen}
                    className="mt-0.5 rounded-sm px-1 text-sm font-semibold text-zinc-400 transition hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-400"
                >
                    {isOpen ? "less" : "more"}
                </button>
            )}
        </div>
    );
}

export default LongCaption;
