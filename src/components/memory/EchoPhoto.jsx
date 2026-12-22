import { useState } from "react";

import { getPrintCaption } from "../../utils/printCaption";

// Shown between 3:4 (tall) and 4:3 (wide): new Echoes are 3:4, older ones
// keep their own shape within that range.
const TALL = 3 / 4;
const WIDE = 4 / 3;

// The tallest the print gets; it keeps its shape, so on a wide card it
// sits centred.
const MAX_HEIGHT = "min(42rem, 80vh)";

/**
 * An Echo's photo as one print: a white border, a deeper bottom edge with
 * the caption handwritten on it when it's short enough (see
 * getPrintCaption), and the selfie taken with it as a small inset in the
 * top-left corner. Tapping the inset swaps the two photos. `header`, when
 * given, sits on the print's thin top edge; `footer` is handwritten under
 * the caption, in grey; `children` are printed at the bottom, under both.
 * `alt` describes the main photo; `className` places the print. With
 * `deepEdge`, the bottom edge is deep even without a caption, like a
 * Polaroid (before the caption is written).
 */
function EchoPhoto({ image, selfie = null, caption = "", header = null, footer = null, children = null, alt = "", className = "", maxHeight = MAX_HEIGHT, deepEdge = false }) {
    const [isSwapped, setIsSwapped] = useState(false);
    const [ratio, setRatio] = useState(selfie ? TALL : WIDE);

    const big = isSwapped && selfie ? selfie : image;
    const small = isSwapped ? image : selfie;
    const written = getPrintCaption(caption);

    return (
        <div className={className}>
            <div
                className="@container mx-auto w-full rounded-[4px] bg-linear-to-b from-[#FFFFFD] to-[#F1EFEA] shadow-[0_10px_26px_rgba(0,0,0,0.45)]"
                style={{ maxWidth: `calc(${maxHeight} * ${ratio})` }}
            >
                {header && (
                    <div className="flex min-w-0 items-center gap-2 px-[3.5cqw] py-[min(2cqw,0.5rem)]">
                        {header}
                    </div>
                )}

                <div className={`px-[3.5cqw] ${header ? "" : "pt-[3.5cqw]"}`}>
                    <div className="relative" style={{ aspectRatio: ratio }}>
                        <img
                            src={big}
                            alt={isSwapped ? "Selfie" : alt}
                            draggable="false"
                            onLoad={(event) => {
                                if (!isSwapped) {
                                    const { naturalWidth, naturalHeight } = event.currentTarget;
                                    setRatio(Math.min(WIDE, Math.max(TALL, naturalWidth / naturalHeight)));
                                }
                            }}
                            className="block h-full w-full rounded-[2px] bg-zinc-900 object-cover"
                        />

                        {small && (
                            <button
                                type="button"
                                onClick={(event) => {
                                    // Inside a card, a tap would otherwise open the Echo.
                                    event.stopPropagation();
                                    setIsSwapped((swapped) => !swapped);
                                }}
                                aria-label={isSwapped ? "Show the main photo big" : "Show the selfie big"}
                                aria-pressed={isSwapped}
                                className="absolute left-[3cqw] top-[3cqw] w-[23%] cursor-pointer overflow-hidden rounded-[2.5cqw] shadow-[0_0_0_3px_#FFFFFD,0_8px_18px_rgba(0,0,0,0.45)] transition hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 focus-visible:ring-offset-4 focus-visible:ring-offset-black motion-reduce:transition-none motion-reduce:hover:scale-100"
                            >
                                <img src={small} alt="" draggable="false" className="block aspect-[3/4] w-full object-cover" />
                            </button>
                        )}
                    </div>
                </div>

                {/* The print's deep bottom edge, with the caption on it */}
                <div className={`flex flex-col items-center justify-center px-[4cqw] ${written || footer || deepEdge ? "min-h-[min(22cqw,7rem)] py-[min(2.5cqw,0.75rem)]" : children ? "h-2" : "h-[min(9cqw,3rem)]"}`}>
                    {written && (
                        // dir="auto": Hebrew reads right to left, punctuation too
                        <p dir="auto" className="line-clamp-2 px-[0.2em] pb-[0.12em] text-center font-hand text-[min(8cqw,2rem)] font-semibold leading-[1.25] max-w-full wrap-anywhere text-[#26263A]">
                            {written}
                        </p>
                    )}
                    {footer && (
                        <p className="max-w-full truncate px-[0.2em] font-hand text-[min(5.5cqw,1.4rem)] font-semibold leading-tight text-zinc-500">
                            {footer}
                        </p>
                    )}
                </div>

                {children && <div className="px-[3.5cqw]">{children}</div>}
            </div>
        </div>
    );
}

export default EchoPhoto;
