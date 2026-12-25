import { useState } from "react";

import InstaxImage from "../common/InstaxImage";
import HandwrittenCaption from "./HandwrittenCaption";
import { getPrintCaption } from "../../utils/printCaption";
import { formatPrintDate } from "../../utils/echoGrid";
import { prefetchSwap } from "../../utils/instax/processImage";

// Sets the print's width: this times 3/4 (see the container below); on a
// wide card the print sits centred.
const MAX_HEIGHT = "min(42rem, 80vh)";

/**
 * An Echo's photo as one print, framed like an Instax Mini (see
 * src/utils/instax/frame.js), the same size and shape for every Echo: the
 * photo fills the 46 × 62 mm window, cropped from the centre; thin sides
 * and top, a deep bottom edge with
 * the caption handwritten on it when it's short enough (see
 * getPrintCaption), slightly rounded corners, on off-white paper; and the
 * selfie taken with it as a small inset in the top-left corner. Tapping
 * the inset swaps the two photos. `header`, when given, sits on the
 * print's top edge. Nothing else goes on the print: what belongs with the
 * Echo (its song, vibes and comments) goes in `below`, shown under the
 * print at its width. `date`, when given, is written by hand in grey
 * pencil on the bottom edge of a print without a caption. `alt` describes the main photo; `className` places
 * the print.
 */
function EchoPhoto({ image, selfie = null, caption = "", header = null, below = null, date = null, alt = "", className = "", maxHeight = MAX_HEIGHT }) {
    const [isSwapped, setIsSwapped] = useState(false);

    const big = isSwapped && selfie ? selfie : image;
    const small = isSwapped ? image : selfie;
    const written = getPrintCaption(caption);
    const day = written ? "" : formatPrintDate(date);

    return (
        <div className={className}>
            {/* The container is as wide as the print, so the frame's cqw
                sizes (its borders and corners) follow the print's width. */}
            <div className="@container mx-auto w-full" style={{ maxWidth: `calc(${maxHeight} * 0.75)` }}>
            <div className="instax-paper rounded-(--instax-radius) shadow-[0_10px_26px_rgba(0,0,0,0.45)]">
                {header ? (
                    <div className="flex h-(--instax-top) min-w-0 items-center gap-2 px-(--instax-side)">
                        {header}
                    </div>
                ) : (
                    <div aria-hidden="true" className="h-(--instax-top)" />
                )}

                <div className="px-(--instax-side)">
                    <div className="instax-window relative aspect-[46/62] rounded-[2px] bg-zinc-900">
                        <InstaxImage
                            src={big}
                            alt={isSwapped ? "Selfie" : alt}
                            draggable="false"
                            onLoad={() => prefetchSwap(image, selfie)}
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
                                className="absolute left-[3cqw] top-[3cqw] w-[23%] cursor-pointer overflow-hidden rounded-[1cqw] bg-zinc-900 shadow-[0_0_0_1.5px_#FFFFFD,0_6px_14px_rgba(0,0,0,0.4)] transition hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 focus-visible:ring-offset-4 focus-visible:ring-offset-black motion-reduce:transition-none motion-reduce:hover:scale-100"
                            >
                                <InstaxImage src={small} size="thumb" alt="" draggable="false" className="block aspect-[3/4] w-full object-cover" />
                            </button>
                        )}
                    </div>
                </div>

                {/* The print's deep bottom edge, with only the caption on
                    it, or without one the date in pencil */}
                <div className="flex h-(--instax-bottom) items-center justify-center px-[3cqw]">
                    {written ? <HandwrittenCaption text={written} /> : day && (
                        <p className="font-hand text-[min(6.5cqw,1.6rem)] font-semibold leading-none text-zinc-400">
                            {day}
                        </p>
                    )}
                </div>
            </div>

            {below}
            </div>
        </div>
    );
}

export default EchoPhoto;
