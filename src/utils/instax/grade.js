// The Instax look for Echo photos: the image-processing layer.
//
// Pure functions on pixel data ({ data, width, height }, as a canvas's
// ImageData), so they run the same in the browser, in a Web Worker and in
// tests. They change only the copy they are given: the uploaded photo is
// never touched.
//
// The look is a scanned vintage Polaroid: warm, slightly faded colour with
// a soft cream undertone, gently lifted blacks, soft highlights that never
// reach pure white, slightly muted colour with natural skin, a touch of
// soft focus, organic film grain, faint uneven film density, very subtle
// warm light leaks on an edge or two, and a light vignette. Everything is
// kept subtle, so the photo itself always reads first.

/**
 * Tone curves per channel: the output at inputs 0, ¼, ½, ¾ and 1, joined
 * by straight lines (as an SVG feFuncX table).
 */
export const INSTAX_TONE = Object.freeze({
    r: Object.freeze([0.09, 0.31, 0.575, 0.82, 0.965]),
    g: Object.freeze([0.08, 0.295, 0.555, 0.8, 0.945]),
    b: Object.freeze([0.06, 0.255, 0.495, 0.735, 0.86])
});

export const INSTAX_DEFAULTS = Object.freeze({
    // Colour after the curves: 1 keeps it, below 1 mutes it.
    saturation: 0.9,
    // How much of a lightly blurred copy is mixed in (0 = sharp).
    softness: 0.35,
    // How dark the corners get (0 = no vignette).
    vignette: 0.12,
    // Organic grain, in 0–255 steps at mid grey (faint in deep shadows and
    // bright highlights).
    grain: 3.4,
    // A tiny warm-to-cool drift across the frame, in 0–255 steps.
    drift: 2,
    // The film's uneven density: how far its faint patches go (0.02 = 2%).
    mottle: 0.025,
    // How strong the warm light leaks are at their brightest (0 = none).
    leaks: 0.22
});

/** A 256-step lookup table for one tone curve. */
export function buildCurve(points) {
    const table = new Uint8ClampedArray(256);
    const segments = points.length - 1;

    for (let value = 0; value < 256; value += 1) {
        const position = (value / 255) * segments;
        const index = Math.min(segments - 1, Math.floor(position));
        const t = position - index;
        const output = points[index] + (points[index + 1] - points[index]) * t;

        table[value] = Math.round(output * 255);
    }

    return table;
}

/** A small, fast random number generator, the same for the same seed. */
export function seededRandom(seed) {
    let state = hashSeed(seed);

    return () => {
        state = (state + 0x6d2b79f5) | 0;

        let t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);

        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function hashSeed(seed) {
    const text = String(seed ?? "");
    let hash = 2166136261;

    for (let index = 0; index < text.length; index += 1) {
        hash ^= text.charCodeAt(index);
        hash = Math.imul(hash, 16777619);
    }

    return hash >>> 0;
}

/** The blur radius for softness: about 1 px per 700 px of the long edge. */
export function softnessRadius(width, height) {
    return Math.max(1, Math.round(Math.max(width, height) / 700));
}

// A box blur across each row, from `source` into `target` (red, green and
// blue; alpha is left out).
function blurAcross(source, target, width, height, radius) {
    const span = radius * 2 + 1;
    const last = width - 1;

    for (let y = 0; y < height; y += 1) {
        const row = y * width * 4;
        let sumR = 0;
        let sumG = 0;
        let sumB = 0;

        for (let offset = -radius; offset <= radius; offset += 1) {
            const at = row + Math.min(last, Math.max(0, offset)) * 4;
            sumR += source[at];
            sumG += source[at + 1];
            sumB += source[at + 2];
        }

        for (let x = 0; x < width; x += 1) {
            const at = row + x * 4;
            target[at] = sumR / span;
            target[at + 1] = sumG / span;
            target[at + 2] = sumB / span;

            const leaving = row + Math.max(0, x - radius) * 4;
            const entering = row + Math.min(last, x + radius + 1) * 4;
            sumR += source[entering] - source[leaving];
            sumG += source[entering + 1] - source[leaving + 1];
            sumB += source[entering + 2] - source[leaving + 2];
        }
    }
}

// A box blur down each column, worked row by row (a running sum per
// column), which keeps memory access in order and fast.
function blurDown(source, target, width, height, radius) {
    const span = radius * 2 + 1;
    const rowLength = width * 4;
    const sums = new Float32Array(rowLength);
    const rowAt = (y) => Math.min(height - 1, Math.max(0, y)) * rowLength;

    for (let offset = -radius; offset <= radius; offset += 1) {
        const row = rowAt(offset);

        for (let i = 0; i < rowLength; i += 1) {
            sums[i] += source[row + i];
        }
    }

    for (let y = 0; y < height; y += 1) {
        const out = y * rowLength;
        const leaving = rowAt(y - radius);
        const entering = rowAt(y + radius + 1);

        for (let i = 0; i < rowLength; i += 1) {
            target[out + i] = sums[i] / span;
            sums[i] += source[entering + i] - source[leaving + i];
        }
    }
}

/** A soft copy of the pixels: a box blur across, then down. */
export function blurred(data, width, height, radius) {
    const across = new Float32Array(data.length);
    const soft = new Float32Array(data.length);

    blurAcross(data, across, width, height, radius);
    blurDown(across, soft, width, height, radius);

    return soft;
}

// A smooth field of slow, random changes (the film's uneven density):
// random values on a coarse grid, blended smoothly between grid points.
// Values from -1 to 1.
function mottleField(width, height, random, cells = 5) {
    const columns = cells + 2;
    const rows = Math.ceil((cells * height) / width) + 2;
    const grid = Float32Array.from({ length: columns * rows }, () => random() * 2 - 1);
    const field = new Float32Array(width * height);
    const smooth = (t) => t * t * (3 - 2 * t);

    // Where each column of pixels falls on the grid, worked out once.
    const cellOf = new Int32Array(width);
    const blendOf = new Float32Array(width);
    for (let x = 0; x < width; x += 1) {
        const gx = (x / width) * (columns - 2);
        cellOf[x] = Math.floor(gx);
        blendOf[x] = smooth(gx - cellOf[x]);
    }

    for (let y = 0; y < height; y += 1) {
        const gy = (y / height) * (rows - 2);
        const row = Math.floor(gy);
        const ty = smooth(gy - row);
        const out = y * width;

        for (let x = 0; x < width; x += 1) {
            const at = row * columns + cellOf[x];
            const tx = blendOf[x];
            const top = grid[at] + (grid[at + 1] - grid[at]) * tx;
            const bottom = grid[at + columns] + (grid[at + columns + 1] - grid[at + columns]) * tx;

            field[out + x] = top + (bottom - top) * ty;
        }
    }

    return field;
}

// Organic grain: random values softened over their 3 × 3 neighbours, so
// the grain clumps a little like film instead of looking like digital
// noise, with a little of the fine grain left in. Roughly -1 to 1.
function grainField(width, height, random) {
    const raw = new Float32Array(width * height);
    for (let pixel = 0; pixel < raw.length; pixel += 1) {
        raw[pixel] = random() * 2 - 1;
    }

    const across = new Float32Array(raw.length);
    for (let y = 0; y < height; y += 1) {
        const row = y * width;
        for (let x = 0; x < width; x += 1) {
            const left = x > 0 ? raw[row + x - 1] : raw[row + x];
            const right = x < width - 1 ? raw[row + x + 1] : raw[row + x];
            across[row + x] = left + raw[row + x] + right;
        }
    }

    const field = new Float32Array(raw.length);
    for (let y = 0; y < height; y += 1) {
        const above = (y > 0 ? y - 1 : y) * width;
        const row = y * width;
        const below = (y < height - 1 ? y + 1 : y) * width;
        for (let x = 0; x < width; x += 1) {
            const clumped = (across[above + x] + across[row + x] + across[below + x]) / 9;
            field[row + x] = clumped * 2.4 + raw[row + x] * 0.3;
        }
    }

    return field;
}

/**
 * Where a photo's light leaks are: one or two warm glows, each centred on
 * an edge, different for each photo (from its seed) but the same every
 * time it's processed. Positions are fractions of the width and height.
 */
export function lightLeaks(seed) {
    const random = seededRandom(`${seed}|leaks`);
    const count = random() < 0.45 ? 2 : 1;
    const leaks = [];
    const firstEdge = Math.floor(random() * 4);

    for (let index = 0; index < count; index += 1) {
        // A second leak goes on the opposite edge.
        const edge = (firstEdge + index * 2) % 4;
        const along = 0.15 + random() * 0.7;
        const [x, y] = [[0, along], [1, along], [along, 0], [along, 1]][edge];

        leaks.push({
            x,
            y,
            // The glow's reach, as a fraction of the photo's shorter side.
            reach: 0.3 + random() * 0.22,
            strength: (index === 0 ? 1 : 0.6) * (0.75 + random() * 0.25),
            // Warm orange to amber.
            colour: [255, 132 + random() * 40, 60 + random() * 30]
        });
    }

    return leaks;
}

/**
 * Gives the pixels the vintage Polaroid look, in place, and returns them.
 * `seed` (the photo's address) keeps the grain, light leaks and texture
 * the same each time the photo is processed. Any of INSTAX_DEFAULTS can be
 * overridden.
 */
export function applyInstax(image, { seed = "", tone = INSTAX_TONE, ...overrides } = {}) {
    const { data, width, height } = image;
    const settings = { ...INSTAX_DEFAULTS, ...overrides };

    const curveR = buildCurve(tone.r);
    const curveG = buildCurve(tone.g);
    const curveB = buildCurve(tone.b);

    const soft = settings.softness > 0 ? blurred(data, width, height, softnessRadius(width, height)) : null;
    const grain = settings.grain > 0 ? grainField(width, height, seededRandom(seed)) : null;
    const mottle = settings.mottle > 0 ? mottleField(width, height, seededRandom(`${seed}|mottle`)) : null;
    const shortSide = Math.min(width, height);

    // Each leak's glow falls off as exp(-(dx² + dy²)), which is the glow
    // across times the glow down, so both are worked out once per column
    // and once per row.
    const leaks = (settings.leaks > 0 ? lightLeaks(seed) : []).map((leak) => {
        const falloff = 1.6 / (leak.reach * leak.reach);
        const glowAt = (offset) => Math.exp(-falloff * (offset / shortSide) ** 2);

        return {
            amount: settings.leaks * leak.strength,
            colour: leak.colour.map((channel) => channel / 255),
            across: Float32Array.from({ length: width }, (_, x) => glowAt(x - leak.x * (width - 1))),
            down: Float32Array.from({ length: height }, (_, y) => glowAt(y - leak.y * (height - 1)))
        };
    });

    const centreX = (width - 1) / 2;
    const centreY = (height - 1) / 2;

    for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
            const pixel = y * width + x;
            const index = pixel * 4;

            let r = data[index];
            let g = data[index + 1];
            let b = data[index + 2];

            // Soft focus: mix in the blurred copy.
            if (soft) {
                r += (soft[index] - r) * settings.softness;
                g += (soft[index + 1] - g) * settings.softness;
                b += (soft[index + 2] - b) * settings.softness;
            }

            // Tone curves: warm cream highlights, gently lifted blacks.
            r = curveR[Math.round(r)];
            g = curveG[Math.round(g)];
            b = curveB[Math.round(b)];

            // Saturation around the pixel's brightness.
            const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
            r = luma + (r - luma) * settings.saturation;
            g = luma + (g - luma) * settings.saturation;
            b = luma + (b - luma) * settings.saturation;

            // A tiny drift: a touch warmer top-left, cooler bottom-right.
            const diagonal = 0.5 - (x / width + y / height) / 2;
            r += settings.drift * diagonal;
            b -= settings.drift * diagonal;

            // The film's uneven density: very slow, faint light and dark
            // patches, a touch warmer where it's lighter.
            if (mottle) {
                const patch = mottle[pixel] * settings.mottle;
                r *= 1 + patch;
                g *= 1 + patch * 0.9;
                b *= 1 + patch * 0.7;
            }

            // Light leaks: warm glows from the edges, blended as light
            // (screen), so they lift the photo without hiding it.
            for (let n = 0; n < leaks.length; n += 1) {
                const leak = leaks[n];
                const amount = leak.amount * leak.across[x] * leak.down[y];

                if (amount > 0.002) {
                    r = 255 - (255 - r) * (1 - amount * leak.colour[0]);
                    g = 255 - (255 - g) * (1 - amount * leak.colour[1]);
                    b = 255 - (255 - b) * (1 - amount * leak.colour[2]);
                }
            }

            // Vignette: the corners darken gently.
            const vx = (x - centreX) / centreX || 0;
            const vy = (y - centreY) / centreY || 0;
            const distance = Math.min(1, Math.sqrt(vx * vx + vy * vy) / Math.SQRT2);
            const edge = Math.max(0, (distance - 0.45) / 0.55);
            const shade = 1 - settings.vignette * edge * edge * (3 - 2 * edge);
            r *= shade;
            g *= shade;
            b *= shade;

            // Grain: strongest in the mid-tones, faint in deep shadows and
            // bright highlights.
            if (grain) {
                const level = Math.min(1, Math.max(0, (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255));
                const noise = grain[pixel] * settings.grain * (0.25 + 3 * level * (1 - level));
                r += noise;
                g += noise * 0.97;
                b += noise * 0.92;
            }

            data[index] = r;
            data[index + 1] = g;
            data[index + 2] = b;
        }
    }

    return image;
}
