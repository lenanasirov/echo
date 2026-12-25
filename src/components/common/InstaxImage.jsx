import { useEffect, useRef, useState } from "react";

import useInstaxImage from "../../hooks/useInstaxImage";
import { INSTAX_SIZES } from "../../utils/instax/processImage";

// Copies already shown once on this visit appear at once when shown again
// (a remount, or swapping the selfie back), without fading in again.
const shown = new Set();

// How far ahead of the screen a lazy photo's copy starts being made.
const AHEAD = "600px";

/**
 * A person's photo with the Instax look: an <img> showing the photo's
 * Instax copy (the uploaded photo stays as it is). Until the copy is
 * ready the image is invisible, so whatever sits behind it (the dark
 * placeholder) shows; then it fades in, at once with reduced motion.
 * `size` is "print" for big photos or "thumb" for small ones. Other props
 * go to the <img>; with loading="lazy" the copy is made only once the
 * photo comes near the screen. Never for album covers or profile photos.
 */
function InstaxImage({ src, size = "print", className = "", onLoad, ...props }) {
    const imageRef = useRef(null);
    const isLazy = props.loading === "lazy";
    // Without IntersectionObserver, every copy is made straight away.
    const [isNear, setIsNear] = useState(!isLazy || typeof IntersectionObserver === "undefined");

    useEffect(() => {
        if (isNear) {
            return undefined;
        }

        const observer = new IntersectionObserver(
            (entries) => {
                if (entries.some((entry) => entry.isIntersecting)) {
                    setIsNear(true);
                    observer.disconnect();
                }
            },
            { rootMargin: AHEAD }
        );

        observer.observe(imageRef.current);

        return () => observer.disconnect();
    }, [isNear]);

    const copy = useInstaxImage(src, INSTAX_SIZES[size] ?? INSTAX_SIZES.print, isNear);
    const [loaded, setLoaded] = useState(null);
    const isVisible = Boolean(copy) && (loaded === copy || shown.has(copy));

    return (
        <img
            {...props}
            ref={imageRef}
            src={copy || undefined}
            onLoad={(event) => {
                shown.add(copy);
                setLoaded(copy);
                onLoad?.(event);
            }}
            className={`${className} transition-opacity duration-300 ease-out motion-reduce:transition-none ${isVisible ? "opacity-100" : "opacity-0"}`}
        />
    );
}

export default InstaxImage;
