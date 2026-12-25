import { renderInstax } from "./render.js";

// The Instax copy of an Echo photo, made in the browser: the uploaded
// photo stays as it is. Copies are processed in a Web Worker when the
// browser allows it, once per photo and size, and kept for the visit.

/** Long-edge sizes to process at: prints, and small thumbnails. */
export const INSTAX_SIZES = Object.freeze({ print: 1400, thumb: 500 });

const MAX_CACHED = 80;

const cache = new Map();
let worker = null;
let workerFailed = false;
let nextId = 1;
const pending = new Map();

function getWorker() {
    if (worker || workerFailed) {
        return worker;
    }

    if (typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined") {
        workerFailed = true;
        return null;
    }

    try {
        worker = new Worker(new URL("./instax.worker.js", import.meta.url), { type: "module" });
        worker.onmessage = ({ data: { id, blob, error } }) => {
            const request = pending.get(id);
            pending.delete(id);

            if (request) {
                if (blob) {
                    request.resolve(blob);
                } else {
                    request.reject(new Error(error));
                }
            }
        };
        worker.onerror = () => {
            // The worker couldn't start: finish everything on the page.
            workerFailed = true;
            worker = null;

            for (const [id, request] of pending) {
                pending.delete(id);
                processOnPage(request.url, request.maxSize).then(request.resolve, request.reject);
            }
        };
    } catch {
        workerFailed = true;
        worker = null;
    }

    return worker;
}

/**
 * A Cloudinary photo's address at most `maxSize` pixels on its long edge
 * (Cloudinary makes that smaller copy itself; the upload stays as it is),
 * so the browser downloads far less. Other addresses are left alone.
 */
export function sizedPhotoUrl(url, maxSize) {
    const marker = "/image/upload/";
    const at = url.indexOf(marker);

    if (!url.startsWith("https://res.cloudinary.com/") || at === -1) {
        return url;
    }

    const rest = url.slice(at + marker.length);

    // Already transformed (the next part isn't the version or the file).
    if (/^[a-z]{1,3}_[^/]*\//.test(rest)) {
        return url;
    }

    return `${url.slice(0, at + marker.length)}c_limit,w_${maxSize},h_${maxSize}/${rest}`;
}

async function processOnPage(url, maxSize) {
    const response = await fetch(url, { mode: "cors" });

    if (!response.ok) {
        throw new Error(`Could not load the photo (${response.status})`);
    }

    return renderInstax(await response.blob(), { maxSize, seed: url });
}

function process(url, maxSize) {
    const activeWorker = getWorker();

    if (!activeWorker) {
        return processOnPage(url, maxSize);
    }

    return new Promise((resolve, reject) => {
        const id = nextId++;
        pending.set(id, { resolve, reject, url, maxSize });
        activeWorker.postMessage({ id, url, maxSize });
    });
}

/**
 * After a print with a selfie has shown, makes the copies a swap needs
 * (the selfie big, the photo small) in the background, so tapping the
 * selfie swaps at once.
 */
export function prefetchSwap(image, selfie) {
    if (!image || !selfie) {
        return;
    }

    getInstaxImage(selfie, INSTAX_SIZES.print).catch(() => {});
    getInstaxImage(image, INSTAX_SIZES.thumb).catch(() => {});
}

/** The Instax copy's address if it's already made, or null. */
export function peekInstaxImage(url, maxSize = INSTAX_SIZES.print) {
    return cache.get(`${maxSize}|${url}`)?.objectUrl ?? null;
}

/**
 * The address of the photo's Instax copy (a blob: URL), at most `maxSize`
 * pixels on its long edge. The same photo and size share one copy.
 */
export function getInstaxImage(url, maxSize = INSTAX_SIZES.print) {
    const key = `${maxSize}|${url}`;

    if (cache.has(key)) {
        // Most recently used goes last, so the oldest is dropped first.
        const entry = cache.get(key);
        cache.delete(key);
        cache.set(key, entry);

        return entry.promise;
    }

    const entry = { objectUrl: null, promise: null };
    entry.promise = process(sizedPhotoUrl(url, maxSize), maxSize).then((blob) => {
        entry.objectUrl = URL.createObjectURL(blob);
        return entry.objectUrl;
    });
    // A photo that failed can be tried again later.
    entry.promise.catch(() => cache.delete(key));

    cache.set(key, entry);

    while (cache.size > MAX_CACHED) {
        const [oldestKey, oldest] = cache.entries().next().value;
        cache.delete(oldestKey);

        if (oldest.objectUrl) {
            URL.revokeObjectURL(oldest.objectUrl);
        }
    }

    return entry.promise;
}
