import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { INSTAX_TONE, applyInstax, buildCurve, lightLeaks, seededRandom, softnessRadius } from "./grade.js";
import { fitSize } from "./render.js";

// A flat test image of one colour.
function flat(width, height, [r, g, b]) {
    const data = new Uint8ClampedArray(width * height * 4);

    for (let index = 0; index < data.length; index += 4) {
        data.set([r, g, b, 255], index);
    }

    return { data, width, height };
}

function pixel(image, x, y) {
    const index = (y * image.width + x) * 4;
    return [...image.data.slice(index, index + 4)];
}

const plain = { softness: 0, vignette: 0, grain: 0, drift: 0, saturation: 1, mottle: 0, leaks: 0 };

describe("buildCurve", () => {
    it("passes through the curve's points", () => {
        const curve = buildCurve([0.1, 0.3, 0.5, 0.7, 0.9]);

        assert.equal(curve.length, 256);
        assert.equal(curve[0], Math.round(0.1 * 255));
        assert.equal(curve[255], Math.round(0.9 * 255));
        assert.equal(curve[128], Math.round((0.5 + 0.2 * (128 / 255 * 4 - 2)) * 255));
    });

    it("never goes down", () => {
        for (const points of Object.values(INSTAX_TONE)) {
            const curve = buildCurve(points);

            for (let value = 1; value < 256; value += 1) {
                assert.ok(curve[value] >= curve[value - 1]);
            }
        }
    });
});

describe("applyInstax", () => {
    it("lifts black gently, to a deep warm brown (not reddish or pink)", () => {
        const [r, g, b] = pixel(applyInstax(flat(4, 4, [0, 0, 0]), plain), 1, 1);

        assert.ok(r > 12 && r < 30, `red ${r}`);
        assert.ok(r >= g && g >= b, `rgb ${r},${g},${b}`);
        assert.ok(r - b <= 10, `rgb ${r},${g},${b}`);
    });

    it("softens white to a warm cream: not pure white, not pink", () => {
        const [r, g, b] = pixel(applyInstax(flat(4, 4, [255, 255, 255]), plain), 1, 1);

        assert.ok(r >= 240 && r < 252, `red ${r}`);
        assert.ok(r > g && g > b, `rgb ${r},${g},${b}`);
        assert.ok(r - g <= 8, `rgb ${r},${g},${b}`);
        assert.ok(g - b >= 12 && b >= 205, `rgb ${r},${g},${b}`);
    });

    it("gives mid grey a soft warm cream undertone (no lavender or pink)", () => {
        const [r, g, b] = pixel(applyInstax(flat(4, 4, [128, 128, 128]), plain), 1, 1);

        assert.ok(r >= g && g >= b, `rgb ${r},${g},${b}`);
        assert.ok(r - g <= 8, `rgb ${r},${g},${b}`);
        assert.ok(r - b <= 26, `rgb ${r},${g},${b}`);
    });

    it("keeps skin tones warm and close to the original", () => {
        const [r, g, b] = pixel(applyInstax(flat(4, 4, [224, 172, 150]), plain), 1, 1);

        assert.ok(r > g && g > b, `rgb ${r},${g},${b}`);
        assert.ok(Math.abs(r - 224) < 20 && Math.abs(g - 172) < 20 && Math.abs(b - 150) < 20, `rgb ${r},${g},${b}`);
    });

    it("darkens the corners gently and leaves the centre", () => {
        const image = applyInstax(flat(41, 41, [128, 128, 128]), { ...plain, vignette: 0.1 });
        const centre = pixel(image, 20, 20)[0];
        const corner = pixel(image, 0, 0)[0];

        assert.equal(centre, pixel(applyInstax(flat(41, 41, [128, 128, 128]), plain), 20, 20)[0]);
        assert.ok(corner < centre && corner > centre * 0.85, `corner ${corner}, centre ${centre}`);
    });

    it("adds the same fine grain for the same seed, and different grain for another", () => {
        const options = { ...plain, grain: 3.2 };
        const a = applyInstax(flat(16, 16, [128, 128, 128]), { ...options, seed: "photo-a" });
        const again = applyInstax(flat(16, 16, [128, 128, 128]), { ...options, seed: "photo-a" });
        const b = applyInstax(flat(16, 16, [128, 128, 128]), { ...options, seed: "photo-b" });

        assert.deepEqual(a.data, again.data);
        assert.notDeepEqual(a.data, b.data);

        const base = pixel(applyInstax(flat(1, 1, [128, 128, 128]), plain), 0, 0)[0];
        for (let index = 0; index < a.data.length; index += 4) {
            assert.ok(Math.abs(a.data[index] - base) <= 9, "grain stays subtle");
        }
    });

    it("adds much less grain to black than to the mid-tones", () => {
        const spread = (colour) => {
            const { data } = applyInstax(flat(32, 32, colour), { ...plain, grain: 3.2, seed: "x" });
            let low = 255;
            let high = 0;

            for (let index = 0; index < data.length; index += 4) {
                low = Math.min(low, data[index + 1]);
                high = Math.max(high, data[index + 1]);
            }

            return high - low;
        };

        assert.ok(spread([0, 0, 0]) * 2 <= spread([128, 128, 128]), `${spread([0, 0, 0])} vs ${spread([128, 128, 128])}`);
    });

    it("softens a sharp edge without smearing it away", () => {
        const image = flat(20, 1, [0, 0, 0]);
        for (let x = 10; x < 20; x += 1) image.data.set([255, 255, 255], x * 4);

        applyInstax(image, { ...plain, softness: 0.35 });

        assert.ok(pixel(image, 9, 0)[0] > 30, "the dark side of the edge lightens a little");
        assert.ok(pixel(image, 0, 0)[0] < 30, "far from the edge stays dark");
        assert.ok(pixel(image, 19, 0)[0] > 230, "far from the edge stays light");
    });

    it("leaves transparency alone", () => {
        const image = flat(4, 4, [100, 150, 200]);
        image.data[3] = 120;

        applyInstax(image, { seed: "a" });

        assert.equal(image.data[3], 120);
    });
});

describe("organic grain", () => {
    it("clumps a little: neighbouring pixels are alike, unlike digital noise", () => {
        const { data, width } = applyInstax(flat(64, 64, [128, 128, 128]), { ...plain, grain: 3.4, seed: "g" });
        const values = [];
        for (let index = 0; index < data.length; index += 4) values.push(data[index]);

        const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
        let together = 0;
        let spread = 0;
        for (let index = 0; index < values.length - 1; index += 1) {
            if ((index + 1) % width === 0) continue;
            together += (values[index] - mean) * (values[index + 1] - mean);
            spread += (values[index] - mean) ** 2;
        }

        assert.ok(together / spread > 0.3, `neighbour correlation ${(together / spread).toFixed(2)}`);
    });
});

describe("light leaks", () => {
    it("are one or two warm glows on the edges, the same every time for a photo", () => {
        for (const seed of ["a", "b", "c", "d", "e", "f"]) {
            const leaks = lightLeaks(seed);

            assert.deepEqual(leaks, lightLeaks(seed));
            assert.ok(leaks.length === 1 || leaks.length === 2);

            for (const leak of leaks) {
                assert.ok(leak.x === 0 || leak.x === 1 || leak.y === 0 || leak.y === 1, "on an edge");
                const [r, g, b] = leak.colour;
                assert.ok(r > g && g > b, "warm");
            }
        }
    });

    it("differ from photo to photo", () => {
        assert.notDeepEqual(lightLeaks("photo-1"), lightLeaks("photo-2"));
    });

    it("brighten a little near their edge and leave the middle alone", () => {
        const size = 60;
        const options = { ...plain, leaks: 0.22, seed: "leak-test" };
        const lit = applyInstax(flat(size, size, [100, 100, 100]), options);
        const unlit = applyInstax(flat(size, size, [100, 100, 100]), plain);
        const [leak] = lightLeaks("leak-test");
        const edgeX = Math.round(leak.x * (size - 1));
        const edgeY = Math.round(leak.y * (size - 1));

        const atEdge = pixel(lit, edgeX, edgeY)[0] - pixel(unlit, edgeX, edgeY)[0];
        const middle = pixel(lit, 30, 30)[0] - pixel(unlit, 30, 30)[0];

        assert.ok(atEdge > 8 && atEdge < 60, `edge lifted by ${atEdge}`);
        assert.ok(middle <= atEdge / 3, `middle lifted by ${middle}`);
    });
});

describe("seededRandom", () => {
    it("gives numbers from 0 up to 1, the same for the same seed", () => {
        const a = seededRandom("seed");
        const b = seededRandom("seed");

        for (let count = 0; count < 100; count += 1) {
            const value = a();
            assert.ok(value >= 0 && value < 1);
            assert.equal(value, b());
        }
    });
});

describe("softnessRadius", () => {
    it("grows with the photo's size", () => {
        assert.equal(softnessRadius(500, 375), 1);
        assert.equal(softnessRadius(1400, 1050), 2);
    });
});

describe("fitSize", () => {
    it("scales the long edge down to the size, keeping the shape", () => {
        assert.deepEqual(fitSize(3000, 4000, 1400), { width: 1050, height: 1400 });
        assert.deepEqual(fitSize(4000, 3000, 500), { width: 500, height: 375 });
    });

    it("never enlarges a small photo", () => {
        assert.deepEqual(fitSize(300, 400, 1400), { width: 300, height: 400 });
    });
});
