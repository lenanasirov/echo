import { useLayoutEffect, useRef, useState } from "react";

/**
 * Shows its content at its own size, scaled down (never up) when it is
 * taller than the wrapper's max-height, so it fits whole. With no
 * max-height (max-h-none), the content shows as it is. The wrapper takes
 * the scaled size, so the layout around it follows.
 */
function ScaleToFit({ className = "", innerClassName = "", children }) {
    const outerRef = useRef(null);
    const innerRef = useRef(null);
    const [fit, setFit] = useState(null);

    useLayoutEffect(() => {
        const outer = outerRef.current;
        const inner = innerRef.current;

        if (!outer || !inner) {
            return undefined;
        }

        const update = () => {
            const maxHeight = parseFloat(getComputedStyle(outer).maxHeight);
            const width = inner.offsetWidth;
            const height = inner.offsetHeight;

            if (!Number.isFinite(maxHeight) || height <= maxHeight || height === 0) {
                setFit(null);
                return;
            }

            const scale = maxHeight / height;
            setFit({ scale, width: width * scale, height: maxHeight });
        };

        update();
        const observer = new ResizeObserver(update);
        observer.observe(inner);
        window.addEventListener("resize", update);

        return () => {
            observer.disconnect();
            window.removeEventListener("resize", update);
        };
    }, []);

    return (
        <div
            ref={outerRef}
            className={className}
            style={fit ? { width: fit.width, height: fit.height } : undefined}
        >
            <div
                ref={innerRef}
                className={innerClassName}
                style={fit ? { transform: `scale(${fit.scale})`, transformOrigin: "top left" } : undefined}
            >
                {children}
            </div>
        </div>
    );
}

export default ScaleToFit;
