// The opening animation (EchoSplash): "Echo" written by hand, then an echo.
//
// The logo is a raster image (src/assets/logo/echo-logo.png, 2086 × 754),
// so it can't be drawn stroke by stroke itself. Instead, a pen line runs
// along the centre of its letters, and every pixel of the logo is given the
// moment the pen reaches it (revealTimes). As the pen moves, the pixels it
// has reached appear, with the logo's own colours and highlights.

/** The logo's size: the SVG viewBox the pen is measured in. */
export const LOGO_SIZE = Object.freeze({ width: 2086, height: 754 });

/**
 * The pen: one continuous line through the whole word, in writing order,
 * in the logo's pixels. It starts at the swash on the left, goes up the
 * E's back, over its top, back in for the middle arm, down round the big
 * lower curve, on to the c (from its top tip, round and out), up the h's
 * tall loop and down its back, over its hump, on to the o and round it,
 * and out along the swash on the right.
 */
export const ECHO_PEN = Object.freeze({
    d: [
        // The swash on the left, up the E's back and over its top
        "M22,488 C110,425 210,430 300,425 C355,395 375,300 405,230 C440,135 505,95 600,104 C680,110 745,128 788,152",
        // Back in for the middle arm, then down round the big lower curve
        "C812,175 805,300 752,380 C680,350 585,350 500,378 C420,410 325,510 330,612 C345,700 450,712 535,694 C610,678 670,660 725,645",
        // Across to the c's tip (pen lifted), then round the c
        "C800,620 870,560 920,500 C960,450 990,420 1015,395 C960,350 850,360 790,430 C735,500 750,620 850,660 C930,690 990,690 1040,670",
        // Up the h's tall loop and down its back
        "C1080,620 1105,520 1112,420 C1130,270 1160,95 1262,45 C1345,38 1340,160 1300,250 C1260,345 1190,450 1140,560 C1115,615 1090,655 1060,690",
        // Over the h's hump and out towards the o
        "C1090,640 1120,590 1150,545 C1190,450 1250,360 1325,357 C1405,353 1385,470 1360,550 C1335,630 1350,708 1425,708 C1480,708 1520,672 1545,645",
        // Up to the o's top (pen lifted), round the o, and out along the swash
        "C1600,560 1680,440 1765,372 C1690,345 1600,360 1560,420 C1505,500 1510,640 1640,672 C1740,690 1810,560 1800,450 C1795,405 1780,385 1770,375 C1830,410 1850,505 1910,510 C1970,512 2010,492 2068,498"
    ].join(" ")
});

/**
 * Where the pen is lifted: it keeps moving but leaves no ink, so crossing
 * to the next letter doesn't start it from the wrong place. Each is the
 * point the pen lifts at and the point it comes down at.
 */
export const ECHO_LIFTS = Object.freeze([
    { from: [725, 645], to: [1015, 395] }, // From the E across to the c's tip
    { from: [1545, 645], to: [1765, 372] } // From the h up to the o's top
]);

/**
 * How far along its line (0 to 1) the pen is after `t` (0 to 1) of the
 * writing: a gentle start and finish, like a hand.
 */
export function penProgress(t) {
    const clamped = Math.min(1, Math.max(0, t));
    return 0.7 * clamped + 0.3 * (0.5 - 0.5 * Math.cos(Math.PI * clamped));
}

/**
 * Points along a path of straight moves and cubic curves (only "M" and
 * "C", as ECHO_PEN uses), about `step` apart: `{ x, y, length }`, with
 * `length` how far along the path each is.
 */
export function flattenPath(d, step = 4) {
    const numbers = d.match(/-?\d+(\.\d+)?/g).map(Number);
    const points = [];
    let cursor = 0;
    let x = 0;
    let y = 0;
    let length = 0;

    const add = (nextX, nextY) => {
        if (points.length) {
            length += Math.hypot(nextX - x, nextY - y);
        }

        x = nextX;
        y = nextY;
        points.push({ x, y, length });
    };

    // Each "C" may be followed by several curves (6 numbers each)
    const curves = d.split(/(?=[MC])/).map((part) => part.trim()).filter(Boolean);

    for (const part of curves) {
        const count = part.slice(1).match(/-?\d+(\.\d+)?/g)?.length ?? 0;

        if (part[0] === "M") {
            add(numbers[cursor], numbers[cursor + 1]);
            cursor += 2;
            continue;
        }

        for (let used = 0; used + 6 <= count; used += 6) {
            const [x1, y1, x2, y2, x3, y3] = numbers.slice(cursor, cursor + 6);
            const [x0, y0] = [x, y];
            cursor += 6;
            // Enough steps that points end up about `step` apart
            const rough = Math.hypot(x1 - x0, y1 - y0) + Math.hypot(x2 - x1, y2 - y1) + Math.hypot(x3 - x2, y3 - y2);
            const steps = Math.max(2, Math.ceil(rough / step));

            for (let index = 1; index <= steps; index += 1) {
                const u = index / steps;
                const v = 1 - u;
                add(
                    v * v * v * x0 + 3 * v * v * u * x1 + 3 * v * u * u * x2 + u * u * u * x3,
                    v * v * v * y0 + 3 * v * v * u * y1 + 3 * v * u * u * y2 + u * u * u * y3
                );
            }
        }
    }

    return points;
}

/** The point `length` along a path flattened by flattenPath. */
export function pointAt(points, length) {
    let low = 0;
    let high = points.length - 1;

    if (length <= 0) {
        return points[0];
    }

    if (length >= points[high].length) {
        return points[high];
    }

    while (high - low > 1) {
        const middle = (low + high) >> 1;

        if (points[middle].length <= length) {
            low = middle;
        } else {
            high = middle;
        }
    }

    const from = points[low];
    const to = points[high];
    const share = (length - from.length) / (to.length - from.length || 1);
    return { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share, length };
}

/**
 * How far along the line a point is: the length of the nearest of
 * `samples` (points along the line, `{ x, y, length }`), looking only at
 * those at least `after` along.
 */
export function nearestLength(samples, [x, y], after = 0) {
    let best = null;

    for (const sample of samples) {
        if (sample.length < after) {
            continue;
        }

        const distance = Math.hypot(sample.x - x, sample.y - y);

        if (!best || distance < best.distance) {
            best = { distance, length: sample.length };
        }
    }

    return best ? best.length : after;
}

/**
 * The inked parts of a line `total` long, given where the pen is lifted
 * (`lifts`, as `[from, to]` lengths): `[start, end]` pairs, in order.
 */
export function inkedParts(total, lifts) {
    const parts = [];
    let start = 0;

    for (const [from, to] of [...lifts].sort((a, b) => a[0] - b[0])) {
        if (from > start) {
            parts.push([start, Math.min(from, total)]);
        }

        start = Math.max(start, to);
    }

    if (start < total) {
        parts.push([start, total]);
    }

    return parts;
}

/** How soft the edge of the ink is, as a share of the whole line. */
export const INK_SOFTNESS = 0.012;

// Steps to the 8 neighbouring pixels, and how far each is: 5 straight and
// 7 diagonal (close to 1 : √2, in whole numbers so the fill below can
// work through the pixels in order of distance without sorting).
const NEIGHBOURS = [
    [1, 0, 5], [-1, 0, 5], [0, 1, 5], [0, -1, 5],
    [1, 1, 7], [1, -1, 7], [-1, 1, 7], [-1, -1, 7]
];
const BUCKETS = 8;

/**
 * When the pen reaches each pixel of the logo, so the ink can follow the
 * letters exactly: each pixel gets the time (0 to 1) of the nearest point
 * of the pen's line, measured through the letters themselves (so ink
 * never jumps across a gap to another letter). Every pixel of the logo is
 * reached, so no part of a letter is ever missed.
 *
 * `ink` marks the logo's pixels (a grid `width` × `height`, 1 = ink);
 * `seeds` are points of the pen's line on it, `{ x, y, time }` in grid
 * pixels, in writing order. Pixels that aren't ink get Infinity.
 */
export function revealTimes(width, height, ink, seeds) {
    const size = width * height;
    const times = new Float32Array(size).fill(Infinity);
    const distances = new Int32Array(size).fill(-1);
    // Pixels waiting to be spread from, by distance (a few at a time, as
    // each step adds at most 7)
    const buckets = Array.from({ length: BUCKETS }, () => []);
    let waiting = 0;

    for (const { x, y, time } of seeds) {
        const column = Math.round(x);
        const row = Math.round(y);

        if (column < 0 || column >= width || row < 0 || row >= height) {
            continue;
        }

        const index = row * width + column;

        // The first time the pen passes a pixel counts
        if (ink[index] && distances[index] !== 0) {
            distances[index] = 0;
            times[index] = time;
            buckets[0].push(index);
            waiting += 1;
        }
    }

    for (let distance = 0; waiting > 0; distance += 1) {
        const bucket = buckets[distance % BUCKETS];

        while (bucket.length) {
            const index = bucket.pop();
            waiting -= 1;

            // Reached more closely since it was queued
            if (distances[index] !== distance) {
                continue;
            }

            const column = index % width;
            const row = (index - column) / width;

            for (let neighbour = 0; neighbour < NEIGHBOURS.length; neighbour += 1) {
                const [dx, dy, step] = NEIGHBOURS[neighbour];
                const x = column + dx;
                const y = row + dy;

                if (x < 0 || x >= width || y < 0 || y >= height) {
                    continue;
                }

                const next = y * width + x;
                const reach = distance + step;

                if (ink[next] && (distances[next] < 0 || reach < distances[next])) {
                    distances[next] = reach;
                    times[next] = times[index];
                    buckets[reach % BUCKETS].push(next);
                    waiting += 1;
                }
            }
        }
    }

    return times;
}

/**
 * The moments after the writing (in ms from the start): the logo springs
 * and the echo ripples out as the pen lifts, then the splash fades away. With reduced motion there's no writing: the logo
 * shows, then fades quickly.
 */
export function splashTimeline(durationMs, reduceMotion = false) {
    if (reduceMotion) {
        return { pulse: null, fadeOut: 350, fadeLength: 300, done: 650 };
    }

    return {
        pulse: durationMs,
        fadeOut: durationMs + 700,
        fadeLength: 400,
        done: durationMs + 1100
    };
}

const SEEN_KEY = "echo:splash-seen";

/**
 * Whether to play the splash: once per visit, when the app first opens in
 * a tab (not again on moving between pages, or on reloading it). Marks it
 * as played. Plays if the browser won't keep the note.
 */
export function shouldPlaySplash(storage = globalThis.sessionStorage) {
    try {
        if (storage?.getItem(SEEN_KEY)) {
            return false;
        }

        storage?.setItem(SEEN_KEY, "1");
    } catch {
        // Storage blocked (some private modes): play it.
    }

    return true;
}
