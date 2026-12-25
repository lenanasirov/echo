import { applyInstax } from "./grade.js";

// Turns a photo (a Blob) into its Instax copy, as a JPEG Blob. Runs in a
// Web Worker (OffscreenCanvas) or, where that's missing, on the page.

/** The size to process at: the long edge at most `maxSize`, never upscaled. */
export function fitSize(width, height, maxSize) {
    const scale = Math.min(1, maxSize / Math.max(width, height));

    return {
        width: Math.max(1, Math.round(width * scale)),
        height: Math.max(1, Math.round(height * scale))
    };
}

function makeCanvas(width, height) {
    if (typeof OffscreenCanvas !== "undefined") {
        return new OffscreenCanvas(width, height);
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    return canvas;
}

function toJpeg(canvas) {
    if (canvas.convertToBlob) {
        return canvas.convertToBlob({ type: "image/jpeg", quality: 0.9 });
    }

    return new Promise((resolve, reject) => {
        canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Could not encode the photo"))), "image/jpeg", 0.9);
    });
}

export async function renderInstax(blob, { maxSize, seed }) {
    // The photo's EXIF rotation is applied, as an <img> would.
    const bitmap = await createImageBitmap(blob, { imageOrientation: "from-image" });

    try {
        const { width, height } = fitSize(bitmap.width, bitmap.height, maxSize);
        const canvas = makeCanvas(width, height);
        const context = canvas.getContext("2d", { willReadFrequently: true });

        // A photo with a transparent background prints on white (a JPEG
        // copy can't keep transparency, and would turn it black).
        context.fillStyle = "#FFFFFF";
        context.fillRect(0, 0, width, height);

        context.imageSmoothingEnabled = true;
        context.imageSmoothingQuality = "high";
        context.drawImage(bitmap, 0, 0, width, height);

        const pixels = context.getImageData(0, 0, width, height);
        applyInstax(pixels, { seed });
        context.putImageData(pixels, 0, 0);

        return await toJpeg(canvas);
    } finally {
        bitmap.close?.();
    }
}
