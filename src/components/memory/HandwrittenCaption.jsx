import { useEffect, useRef, useState } from "react";

// The handwriting's two sizes: one line at the full size, or, when that
// doesn't fit, two lines at a smaller size in the same space.
const ONE_LINE = "line-clamp-1 text-[min(11cqw,2.75rem)] leading-[1.2]";
const TWO_LINES = "line-clamp-2 text-[min(8.5cqw,2.125rem)] leading-[1.35]";

/**
 * A short caption handwritten on an Echo's print, in a space one line
 * tall. A caption too wide for one line at the full size is written
 * smaller, on two lines, so the print's bottom edge never grows. Whether
 * it fits is measured, so it works at any print width and in any script.
 */
function HandwrittenCaption({ text }) {
    const boxRef = useRef(null);
    const measureRef = useRef(null);
    const [isLong, setIsLong] = useState(false);

    useEffect(() => {
        const box = boxRef.current;
        const measure = measureRef.current;

        if (!box || !measure || typeof ResizeObserver === "undefined") {
            return undefined;
        }

        let active = true;
        const check = () => active && setIsLong(measure.offsetWidth > box.clientWidth);
        const observer = new ResizeObserver(check);
        observer.observe(box);
        // The handwriting font may arrive after the first measurement.
        document.fonts?.ready.then(check);

        return () => {
            active = false;
            observer.disconnect();
        };
    }, [text]);

    return (
        <div ref={boxRef} className="relative w-full min-w-0">
            {/* The caption on one line at the full size, unseen, to measure it */}
            <span
                ref={measureRef}
                aria-hidden="true"
                className="invisible absolute left-0 top-0 whitespace-nowrap px-[0.2em] font-hand text-[min(11cqw,2.75rem)] font-semibold"
            >
                {text}
            </span>
            {/* dir="auto": Hebrew reads right to left, punctuation too */}
            <p dir="auto" className={`max-w-full px-[0.2em] pb-[0.08em] text-center font-hand font-semibold wrap-anywhere text-[#26263A] ${isLong ? TWO_LINES : ONE_LINE}`}>
                {text}
            </p>
        </div>
    );
}

export default HandwrittenCaption;
