// The Instax look for Echo photos: the frame layer.
//
// The measurements of a real Fujifilm Instax Mini print, and the frame's
// proportions as fractions of the print's width. The on-screen frame uses
// the same numbers as CSS variables (--instax-side, --instax-top,
// --instax-bottom and --instax-radius in src/index.css, checked by a
// test), and a saved print can use these when it's drawn on a canvas.

/** An Instax Mini print, in millimetres. */
export const INSTAX_MINI_MM = Object.freeze({
    width: 54,
    height: 86,
    imageWidth: 46,
    imageHeight: 62,
    top: 6,
    corner: 0.75
});

const { width, height, imageWidth, imageHeight, top, corner } = INSTAX_MINI_MM;

/** The frame, as fractions of the print's width. */
export const INSTAX_FRAME = Object.freeze({
    side: (width - imageWidth) / 2 / width,
    top: top / width,
    bottom: (height - imageHeight - top) / width,
    radius: corner / width,
    // The print's height over its width (about 1.59).
    height: height / width
});

/** The paper: a neutral light grey-white, not pure white. */
export const INSTAX_PAPER = "#EDEDEF";

/** A fraction of the width as a CSS container-width length, e.g. "7.41cqw". */
export function toCqw(fraction) {
    return `${Math.round(fraction * 10000) / 100}cqw`;
}
