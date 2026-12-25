import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { INSTAX_FRAME, INSTAX_MINI_MM, INSTAX_PAPER, toCqw } from "./frame.js";

describe("INSTAX_FRAME", () => {
    it("has thin sides and top and a much deeper bottom, like an Instax Mini", () => {
        assert.ok(Math.abs(INSTAX_FRAME.side - 4 / 54) < 1e-9);
        assert.ok(INSTAX_FRAME.top > INSTAX_FRAME.side);
        assert.ok(INSTAX_FRAME.bottom > INSTAX_FRAME.top * 2.5);
    });

    it("adds up to the whole print", () => {
        const { width, height, imageWidth, imageHeight } = INSTAX_MINI_MM;
        const imageRatio = imageHeight / imageWidth;
        const total = INSTAX_FRAME.top + (1 - 2 * INSTAX_FRAME.side) * imageRatio + INSTAX_FRAME.bottom;

        assert.ok(Math.abs(total - height / width) < 1e-9);
        assert.ok(Math.abs(INSTAX_FRAME.height - height / width) < 1e-9);
    });

    it("leaves a picture close to 3:4, the shape of new Echoes", () => {
        const { imageWidth, imageHeight } = INSTAX_MINI_MM;
        assert.ok(Math.abs(imageWidth / imageHeight - 3 / 4) < 0.01);
    });
});

describe("the on-screen frame", () => {
    const css = readFileSync(new URL("../../index.css", import.meta.url), "utf8");
    const variable = (name) => css.match(new RegExp(`--instax-${name}:\\s*([^;]+);`))?.[1].trim();

    it("uses the same proportions as INSTAX_FRAME", () => {
        for (const name of ["side", "top", "bottom", "radius"]) {
            assert.equal(variable(name), toCqw(INSTAX_FRAME[name]), name);
        }
    });

    it("uses the same paper colour", () => {
        assert.equal(variable("paper"), INSTAX_PAPER);
    });
});

describe("toCqw", () => {
    it("writes a fraction of the width as cqw", () => {
        assert.equal(toCqw(4 / 54), "7.41cqw");
        assert.equal(toCqw(0.5), "50cqw");
    });
});
