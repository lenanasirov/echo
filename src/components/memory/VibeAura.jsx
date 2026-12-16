import { useEffect, useRef, useState } from "react";

import { getAuraColors, getAuraStops, getAuraStrength, hasVibeAura } from "../../utils/vibes";

/**
 * The vibe aura: a soft glow rising from the bottom of an Echo's frame,
 * where its vibes are, in everyone's vibe colours side by side, each as
 * wide as its share. More vibes glow stronger and higher. The colours
 * drift slowly sideways while the Echo is on screen and stay still with
 * reduced motion. It sits behind the frame, so it never covers the
 * photo, buttons or text, and it's decorative: the vibes row says the
 * same in words. Locked Echoes and Echoes without vibes have none.
 *
 * `rounded` is the frame's corner class, so the glow follows its shape.
 */
function VibeAura({ memory, rounded = "rounded-3xl", className = "", children }) {
    const rootRef = useRef(null);
    const [isVisible, setIsVisible] = useState(false);

    const hasAura = hasVibeAura(memory);
    const stops = hasAura ? getAuraStops(getAuraColors(memory.vibeCounts)) : null;
    const strength = hasAura ? getAuraStrength(memory.vibeCount) : null;

    // Only auras on screen drift, so a long Feed doesn't keep repainting.
    useEffect(() => {
        const node = rootRef.current;

        if (!hasAura || !node || typeof IntersectionObserver === "undefined") {
            return undefined;
        }

        const observer = new IntersectionObserver(([entry]) => setIsVisible(entry.isIntersecting));
        observer.observe(node);

        return () => observer.disconnect();
    }, [hasAura]);

    return (
        <div ref={rootRef} className={`relative isolate ${className}`}>
            {stops && strength && (
                // Blurred as a whole, so the glow spreads softly past the
                // frame's sides and bottom. It fades out as it rises.
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -inset-x-2 -bottom-1 -z-10 blur-lg sm:blur-xl"
                    style={{ height: `${strength.reach * 100}%`, opacity: strength.opacity }}
                >
                    <div
                        className={`h-full w-full overflow-hidden ${rounded}`}
                        style={{
                            maskImage: "linear-gradient(to top, #000 15%, transparent)",
                            WebkitMaskImage: "linear-gradient(to top, #000 15%, transparent)"
                        }}
                    >
                        {/* The colours twice over, so drifting by one copy loops */}
                        <div
                            data-visible={isVisible ? "true" : "false"}
                            className="echo-aura-strip h-full w-[200%]"
                            style={{
                                backgroundImage: `linear-gradient(90deg, ${stops})`,
                                backgroundSize: "50% 100%",
                                backgroundRepeat: "repeat-x"
                            }}
                        />
                    </div>
                </div>
            )}

            {children}
        </div>
    );
}

export default VibeAura;
