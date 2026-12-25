import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
    ECHO_LIFTS,
    ECHO_PEN,
    flattenPath,
    inkedParts,
    LOGO_SIZE,
    nearestLength,
    penProgress,
    pointAt,
    revealTimes,
    shouldPlaySplash,
    splashTimeline
} from "./splash.js";

const numbersIn = (d) => d.match(/-?\d+(\.\d+)?/g).map(Number);

const insideLogo = ([x, y]) => x >= 0 && x <= LOGO_SIZE.width && y >= 0 && y <= LOGO_SIZE.height;

describe("the pen", () => {
    it("is one line, inside the logo", () => {
        assert.equal(ECHO_PEN.d.match(/M/g).length, 1);

        const numbers = numbersIn(ECHO_PEN.d);

        for (let index = 0; index < numbers.length; index += 2) {
            assert.ok(insideLogo([numbers[index], numbers[index + 1]]));
        }
    });

    it("writes from the left swash to the right one", () => {
        const numbers = numbersIn(ECHO_PEN.d);
        assert.deepEqual(numbers.slice(0, 2), [22, 488]);
        assert.deepEqual(numbers.slice(-2), [2068, 498]);
    });

    it("lifts only at points on its line", () => {
        const points = [];
        const numbers = numbersIn(ECHO_PEN.d);

        for (let index = 0; index < numbers.length; index += 2) {
            points.push(`${numbers[index]},${numbers[index + 1]}`);
        }

        for (const { from, to } of ECHO_LIFTS) {
            assert.ok(points.includes(from.join()) && points.includes(to.join()));
        }
    });
});

describe("flattenPath", () => {
    it("follows a straight curve, points about `step` apart", () => {
        // A "curve" whose control points lie on a straight line 100 long
        const points = flattenPath("M0,0 C25,0 75,0 100,0", 10);

        assert.deepEqual(points[0], { x: 0, y: 0, length: 0 });
        assert.equal(points.at(-1).x, 100);
        assert.ok(Math.abs(points.at(-1).length - 100) < 0.001);
        assert.ok(points.length >= 10 && points.length <= 12);
    });

    it("reads several curves after one C", () => {
        const points = flattenPath("M0,0 C0,10 0,20 0,30 C10,30 20,30 30,30", 5);

        assert.deepEqual([points.at(-1).x, points.at(-1).y], [30, 30]);
        assert.ok(Math.abs(points.at(-1).length - 60) < 0.001);
    });

    it("measures the pen's whole line", () => {
        const points = flattenPath(ECHO_PEN.d);
        assert.deepEqual([points.at(-1).x, points.at(-1).y], [2068, 498]);
        assert.ok(points.at(-1).length > 7000);
    });
});

describe("pointAt", () => {
    const points = flattenPath("M0,0 C25,0 75,0 100,0", 10);

    it("finds the point that far along", () => {
        const point = pointAt(points, 42);
        assert.ok(Math.abs(point.x - 42) < 0.001);
        assert.equal(point.y, 0);
    });

    it("stops at the ends", () => {
        assert.equal(pointAt(points, -5).x, 0);
        assert.equal(pointAt(points, 500).x, 100);
    });
});

describe("penProgress", () => {
    it("goes from 0 to 1, always forwards", () => {
        assert.equal(penProgress(0), 0);
        assert.equal(penProgress(1), 1);
        assert.equal(penProgress(-1), 0);
        assert.equal(penProgress(2), 1);

        for (let t = 0; t < 1; t += 0.05) {
            assert.ok(penProgress(t + 0.05) > penProgress(t));
        }
    });

    it("starts and ends gently", () => {
        assert.ok(penProgress(0.05) < 0.05);
        assert.ok(penProgress(0.95) > 0.95);
    });
});

describe("nearestLength", () => {
    const samples = [
        { x: 0, y: 0, length: 0 },
        { x: 10, y: 0, length: 10 },
        { x: 10, y: 10, length: 20 },
        { x: 0, y: 0, length: 30 }
    ];

    it("finds how far along the nearest point is", () => {
        assert.equal(nearestLength(samples, [9, 1]), 10);
        assert.equal(nearestLength(samples, [11, 12]), 20);
    });

    it("looks only past `after` when the line comes back", () => {
        assert.equal(nearestLength(samples, [0, 0]), 0);
        assert.equal(nearestLength(samples, [0, 0], 5), 30);
    });
});

describe("inkedParts", () => {
    it("leaves out where the pen is lifted", () => {
        assert.deepEqual(inkedParts(100, [[20, 30], [60, 70]]), [[0, 20], [30, 60], [70, 100]]);
    });

    it("is the whole line with no lifts", () => {
        assert.deepEqual(inkedParts(100, []), [[0, 100]]);
    });

    it("handles lifts at the ends", () => {
        assert.deepEqual(inkedParts(100, [[0, 10], [90, 100]]), [[10, 90]]);
    });
});

describe("revealTimes", () => {
    // A 5 × 3 grid: a bar of ink along the middle row, and one stray dot
    // of ink in the corner, cut off from the bar
    const width = 5;
    const height = 3;
    const ink = Uint8Array.from([
        0, 0, 0, 0, 1,
        1, 1, 1, 1, 0,
        0, 0, 0, 0, 0
    ]);

    it("gives each pixel the time of the nearest pen point, through the ink", () => {
        const times = revealTimes(width, height, ink, [{ x: 0, y: 1, time: 0.1 }, { x: 3, y: 1, time: 0.9 }]);

        assert.deepEqual([...times.slice(5, 9)].map((time) => Math.round(time * 10) / 10), [0.1, 0.1, 0.9, 0.9]);
        // Not ink
        assert.equal(times[0], Infinity);
    });

    it("reaches ink touching it diagonally", () => {
        const times = revealTimes(width, height, ink, [{ x: 0, y: 1, time: 0.2 }]);
        assert.equal(Math.round(times[4] * 10) / 10, 0.2);
    });

    it("keeps the first time the pen passes a pixel", () => {
        const times = revealTimes(width, height, ink, [{ x: 1, y: 1, time: 0.3 }, { x: 1, y: 1, time: 0.8 }]);
        assert.equal(Math.round(times[6] * 10) / 10, 0.3);
    });

    it("ignores pen points off the grid or off the ink", () => {
        const times = revealTimes(width, height, ink, [{ x: -3, y: 9, time: 0 }, { x: 2, y: 0, time: 0.5 }]);
        assert.ok([...times].every((time) => time === Infinity));
    });
});

describe("splashTimeline", () => {
    it("echoes, then fades after the writing", () => {
        const timeline = splashTimeline(1600);

        assert.ok(timeline.pulse >= 1600);
        assert.ok(timeline.fadeOut > timeline.pulse);
        assert.equal(timeline.done, timeline.fadeOut + timeline.fadeLength);
    });

    it("is a quick fade with reduced motion", () => {
        const timeline = splashTimeline(1600, true);

        assert.equal(timeline.pulse, null);
        assert.ok(timeline.done < 1000);
        assert.equal(timeline.done, timeline.fadeOut + timeline.fadeLength);
    });
});

describe("shouldPlaySplash", () => {
    const memoryStorage = () => {
        const values = new Map();
        return { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
    };

    it("plays once per visit", () => {
        const storage = memoryStorage();

        assert.equal(shouldPlaySplash(storage), true);
        assert.equal(shouldPlaySplash(storage), false);
    });

    it("plays when storage is blocked", () => {
        const blocked = { getItem: () => { throw new Error("blocked"); }, setItem: () => {} };
        assert.equal(shouldPlaySplash(blocked), true);
    });
});
