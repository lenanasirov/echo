import { useEffect, useId, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";

import logo from "../../assets/logo/echo-logo.png";
import {
    ECHO_LIFTS,
    ECHO_PEN,
    flattenPath,
    INK_SOFTNESS,
    inkedParts,
    LOGO_SIZE,
    nearestLength,
    penProgress,
    pointAt,
    revealTimes,
    splashTimeline
} from "../../utils/splash";

const { width: W, height: H } = LOGO_SIZE;

// Give up on the splash if the logo hasn't loaded by then, so a slow
// connection never keeps the app waiting.
const LOAD_TIMEOUT = 2500;

// On the way out the logo goes first, then the backdrop, so the logo
// never hangs half-faded over the app.
const LOGO_EXIT = 200;
const BACKDROP_DELAY = 180;

// The two "echo" copies that ripple out, a moment apart.
const ECHO_STAGGER = 170;

// The ink is worked out on a grid this many times smaller than the logo:
// plenty for the soft edge of the ink (the letters' own edges come from
// the full-size logo).
const GRID = 4;

// A pixel counts as part of the logo from this opacity (0 to 255) up.
const INK_ALPHA = 10;

/**
 * Everything the writing needs, worked out once: the logo's pixels on a
 * small grid, when the pen reaches each one, and where the pen lifts.
 * Null if the browser can't read the image or the line.
 */
function prepareInk(image) {
    try {
        const width = Math.ceil(W / GRID);
        const height = Math.ceil(H / GRID);
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext("2d", { willReadFrequently: true });
        context.drawImage(image, 0, 0, width, height);
        const { data } = context.getImageData(0, 0, width, height);

        const ink = new Uint8Array(width * height);
        const alpha = new Float32Array(width * height);

        for (let index = 0; index < ink.length; index += 1) {
            alpha[index] = data[index * 4 + 3] / 255;
            ink[index] = data[index * 4 + 3] >= INK_ALPHA ? 1 : 0;
        }

        // Points along the pen's line, then where it lifts
        const samples = flattenPath(ECHO_PEN.d, GRID);
        const total = samples.at(-1).length;

        let after = 0;
        const lifts = ECHO_LIFTS.map(({ from, to }) => {
            const start = nearestLength(samples, from, after);
            after = nearestLength(samples, to, start);
            return [start, after];
        });

        const parts = inkedParts(total, lifts);
        const seeds = samples
            .filter(({ length }) => parts.some(([start, end]) => length >= start && length <= end))
            .map(({ x, y, length }) => ({ x: x / GRID, y: y / GRID, time: length / total }));

        return { width, height, alpha, times: revealTimes(width, height, ink, seeds), samples, total, lifts };
    } catch {
        return null;
    }
}

/**
 * The opening animation: "Echo" written by hand in one continuous line,
 * a glowing pen tip leading it (E, c, h, o), then the logo springs, two
 * soft echoes of it ripple out, and the splash fades away. The logo is
 * the real raster image: each of its pixels appears as the pen reaches it
 * (see src/utils/splash.js), so it keeps its gloss and colours.
 *
 * `durationMs` is how long the writing takes; `onDone` runs once the
 * splash has gone. A click, Escape, Enter or Space skips to the end. With
 * reduced motion the logo shows at once and fades quickly. `backdrop` is
 * the colour behind the logo (any CSS colour, "transparent" too).
 * `showMaskGuide` draws the pen's line (lifts dashed) over a faint logo,
 * and keeps the splash up until clicked, for lining the line up with the
 * letters.
 */
function EchoSplash({ onDone, durationMs = 1100, showMaskGuide = false, backdrop = "#0B0B10" }) {
    const reduceMotion = Boolean(useReducedMotion());
    const nibId = `echo-splash-nib-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
    const onDoneRef = useRef(onDone);
    const imageRef = useRef(null);
    const canvasRef = useRef(null);
    const nibRef = useRef(null);
    // loading → playing → out (fading away) → done
    const [phase, setPhase] = useState("loading");

    const timeline = splashTimeline(durationMs, reduceMotion);
    const animate = phase !== "loading" && !reduceMotion;

    useEffect(() => {
        onDoneRef.current = onDone;
    }, [onDone]);

    // Start once the logo is ready to draw.
    useEffect(() => {
        let active = true;
        const image = new Image();
        image.src = logo;

        const timeout = setTimeout(() => active && setPhase("done"), LOAD_TIMEOUT);
        const ready = image.decode ? image.decode() : Promise.resolve();

        ready
            .then(() => {
                if (active) {
                    imageRef.current = image;
                    setPhase((current) => (current === "loading" ? "playing" : current));
                }
            })
            .catch(() => active && setPhase("done"))
            .finally(() => clearTimeout(timeout));

        return () => {
            active = false;
            clearTimeout(timeout);
        };
    }, []);

    // Write: move the pen along its line, frame by frame; every pixel of
    // the logo it has reached shows, with a soft edge where the ink is
    // still flowing.
    useEffect(() => {
        const canvas = canvasRef.current;
        const image = imageRef.current;

        if (phase !== "playing" || reduceMotion || !canvas || !image) {
            return undefined;
        }

        const ink = prepareInk(image);

        // Draw at the size it's shown, sharp on high-density screens
        const box = canvas.getBoundingClientRect();
        const scale = Math.min(2, window.devicePixelRatio || 1);
        canvas.width = Math.max(1, Math.round(box.width * scale));
        canvas.height = Math.max(1, Math.round(box.height * scale));
        const context = canvas.getContext("2d");

        const drawWhole = () => {
            context.globalCompositeOperation = "copy";
            context.drawImage(image, 0, 0, canvas.width, canvas.height);
            context.globalCompositeOperation = "source-over";
        };

        // Can't work the ink out (very old browser): just show the logo.
        if (!ink) {
            drawWhole();
            return undefined;
        }

        const grid = document.createElement("canvas");
        grid.width = ink.width;
        grid.height = ink.height;
        const gridContext = grid.getContext("2d");
        const pixels = gridContext.createImageData(ink.width, ink.height);
        pixels.data.fill(255);

        let frame = 0;
        const startedAt = performance.now();

        const draw = () => {
            const t = (performance.now() - startedAt) / durationMs;
            // A little past the end, so the last pixels' soft edge fills in
            const reach = penProgress(t) * (1 + INK_SOFTNESS);

            if (t >= 1) {
                drawWhole();
            } else {
                for (let index = 0; index < ink.times.length; index += 1) {
                    const amount = (reach - ink.times[index]) / INK_SOFTNESS;
                    pixels.data[index * 4 + 3] = amount <= 0 ? 0 : amount >= 1 ? 255 : amount * 255;
                }

                gridContext.putImageData(pixels, 0, 0);
                drawWhole();
                context.globalCompositeOperation = "destination-in";
                context.drawImage(grid, 0, 0, canvas.width, canvas.height);
                context.globalCompositeOperation = "source-over";
            }

            // The glowing tip: only on the letters, never floating over the
            // background (while lifted, or where the line turns outside a letter)
            const nib = nibRef.current;

            if (nib) {
                const at = Math.min(1, penProgress(t)) * ink.total;
                const { x, y } = pointAt(ink.samples, at);
                const lifted = ink.lifts.some(([from, to]) => at > from && at < to);
                const column = Math.min(ink.width - 1, Math.max(0, Math.round(x / GRID)));
                const row = Math.min(ink.height - 1, Math.max(0, Math.round(y / GRID)));
                const onLetter = Math.min(1, ink.alpha[row * ink.width + column] * 1.6);
                nib.setAttribute("transform", `translate(${x} ${y})`);
                nib.style.opacity = t >= 1 || lifted ? "0" : String(onLetter);
            }

            if (t < 1) {
                frame = requestAnimationFrame(draw);
            }
        };

        frame = requestAnimationFrame(draw);
        return () => cancelAnimationFrame(frame);
    }, [phase, durationMs, reduceMotion]);

    // Fade away after the echo (the guide stays up until clicked).
    useEffect(() => {
        if (phase !== "playing" || showMaskGuide) {
            return undefined;
        }

        const timer = setTimeout(() => setPhase("out"), timeline.fadeOut);
        return () => clearTimeout(timer);
    }, [phase, showMaskGuide, timeline.fadeOut]);

    useEffect(() => {
        if (phase === "out") {
            const timer = setTimeout(() => setPhase("done"), BACKDROP_DELAY + timeline.fadeLength);
            return () => clearTimeout(timer);
        }

        if (phase === "done") {
            onDoneRef.current?.();
        }

        return undefined;
    }, [phase, timeline.fadeLength]);

    // A click, Escape, Enter or Space skips it.
    const skip = () => setPhase((current) => (current === "playing" ? "out" : current));

    useEffect(() => {
        if (phase !== "playing") {
            return undefined;
        }

        const onKey = (event) => {
            if (["Escape", "Enter", " "].includes(event.key)) {
                skip();
            }
        };

        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [phase]);

    if (phase === "done") {
        return null;
    }

    return (
        <div
            aria-hidden="true"
            onClick={skip}
            className="fixed inset-0 z-[100]"
            style={{
                background: backdrop,
                opacity: phase === "out" ? 0 : 1,
                transition: `opacity ${timeline.fadeLength}ms ease ${phase === "out" ? BACKDROP_DELAY : 0}ms`,
                // Never in the way once it starts to fade
                pointerEvents: phase === "out" ? "none" : "auto"
            }}
        >
            {/* Centred just above the middle, as the logo's swashes and shadow
                weigh it down (on a phone it lands in the middle of the screen) */}
            <div className="absolute left-1/2 top-[46%] w-[min(78vw,34rem)] -translate-x-1/2 -translate-y-1/2">
                <div
                    style={{
                        opacity: phase === "out" ? 0 : 1,
                        transform: phase === "out" ? "scale(0.96)" : "none",
                        transition: `opacity ${LOGO_EXIT}ms ease-out, transform ${LOGO_EXIT}ms ease-out`
                    }}
                >
                    <div
                        className={`relative w-full ${animate && !showMaskGuide ? "echo-splash-spring" : ""}`}
                        style={{ aspectRatio: `${W} / ${H}`, animationDelay: `${timeline.pulse}ms` }}
                    >
                        {/* The echo: two soft copies of the logo rippling out behind it */}
                        {animate && !showMaskGuide && [0, 1].map((index) => (
                            <img
                                key={index}
                                src={logo}
                                alt=""
                                draggable="false"
                                className="echo-splash-ghost absolute inset-0 h-full w-full"
                                style={{ animationDelay: `${timeline.pulse + index * ECHO_STAGGER}ms` }}
                            />
                        ))}

                        {reduceMotion ? (
                            <img src={logo} alt="" draggable="false" className="absolute inset-0 h-full w-full" />
                        ) : (
                            <>
                                {showMaskGuide && (
                                    <img src={logo} alt="" draggable="false" className="absolute inset-0 h-full w-full opacity-25" />
                                )}

                                {/* The logo, appearing as the pen reaches it */}
                                <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />

                                <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full overflow-visible">
                                    <defs>
                                        <radialGradient id={nibId}>
                                            <stop offset="0" stopColor="#fff" stopOpacity="0.95" />
                                            <stop offset="0.25" stopColor="#ffd6f5" stopOpacity="0.7" />
                                            <stop offset="1" stopColor="#ff5fd2" stopOpacity="0" />
                                        </radialGradient>
                                    </defs>

                                    {/* The glowing pen tip */}
                                    <g ref={nibRef} style={{ opacity: 0, transition: "opacity 160ms ease", mixBlendMode: "screen" }}>
                                        <circle r="70" fill={`url(#${nibId})`} />
                                        <circle r="13" fill="#fff" />
                                    </g>

                                    {/* The guide: the pen's line, where it lifts (dashed) and where it starts */}
                                    {showMaskGuide && (
                                        <g>
                                            <path d={ECHO_PEN.d} fill="none" stroke="rgb(34 211 238)" strokeWidth="4" />
                                            {ECHO_LIFTS.map(({ from, to }) => (
                                                <line key={from.join()} x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]} stroke="white" strokeWidth="5" strokeDasharray="18 14" />
                                            ))}
                                            <circle cx="22" cy="488" r="16" fill="rgb(250 204 21)" />
                                        </g>
                                    )}
                                </svg>
                            </>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}

export default EchoSplash;
