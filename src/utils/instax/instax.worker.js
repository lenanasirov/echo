import { renderInstax } from "./render.js";

// Processes photos off the page, so scrolling never waits for it.
self.onmessage = async ({ data: { id, url, maxSize } }) => {
    try {
        const response = await fetch(url, { mode: "cors" });

        if (!response.ok) {
            throw new Error(`Could not load the photo (${response.status})`);
        }

        const blob = await renderInstax(await response.blob(), { maxSize, seed: url });
        self.postMessage({ id, blob });
    } catch (error) {
        self.postMessage({ id, error: error?.message || "Could not process the photo" });
    }
};
