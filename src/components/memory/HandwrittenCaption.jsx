import { useEffect, useRef, useState } from "react";

// One line, at the full size or shrunk just enough to fit; or, when even
// the smallest size is too wide, two lines at that size in the same space.
const FULL_SIZE = "min(11cqw, 2.75rem)";
const SMALLEST_SCALE = 7 / 11;
const ONE_LINE = "line-clamp-1 leading-[1.2]";
const TWO_LINES = "line-clamp-2 leading-[1.3]";

/**
 * A short caption handwritten on an Echo's print, in a space one line
 * tall. A caption too wide for one line at the full size is written only
 * as much smaller as it needs, so captions of a similar length look alike;
 * a long one goes on two lines, so the print's bottom edge never grows.
 * Its width is measured, so it works at any print width and in any script.
 */
function HandwrittenCaption({ text }) {
    const boxRef = useRef(null);
    const measureRef = useRef(null);
    // How wide the space is, next to the caption at the full size
    const [fit, setFit] = useState(1);

    useEffect(() => {
        const box = boxRef.current;
        const measure = measureRef.current;

        if (!box || !measure || typeof ResizeObserver === "undefined") {
            return undefined;
        }

        let active = true;
        const check = () => {
            if (active && measure.offsetWidth > 0) {
                setFit(box.clientWidth / measure.offsetWidth);
            }
        };
        const observer = new ResizeObserver(check);
        observer.observe(box);
        // The handwriting font may arrive after the first measurement.
        document.fonts?.ready.then(check);

        return () => {
            active = false;
            observer.disconnect();
        };
    }, [text]);

    const isLong = fit < SMALLEST_SCALE;
    // A hair under the exact fit, so rounding can't cut off the last letter
    const scale = fit >= 1 ? 1 : Math.max(fit * 0.99, SMALLEST_SCALE);

    return (
        <div ref={boxRef} className="relative w-full min-w-0">
            {/* The caption on one line at the full size, unseen, to measure it */}
            <span
                ref={measureRef}
                aria-hidden="true"
                className="invisible absolute left-0 top-0 whitespace-nowrap px-[0.2em] font-hand font-semibold"
                style={{ fontSize: FULL_SIZE }}
            >
                {text}
            </span>
            {/* dir="auto": Hebrew reads right to left, punctuation too */}
            <p
                dir="auto"
                className={`max-w-full px-[0.2em] pb-[0.08em] text-center font-hand font-semibold wrap-anywhere text-[#26263A] ${isLong ? TWO_LINES : ONE_LINE}`}
                style={{ fontSize: `calc(${FULL_SIZE} * ${scale})` }}
            >
                {text}
            </p>
        </div>
    );
}

export default HandwrittenCaption;
