// The Echo being made, kept in the tab's session storage so it survives
// a reload or a trip to Spotify to connect: the step and choices in one
// entry, the photos (as data URLs) in another, so typing a caption doesn't
// rewrite them. A draft older than MAX_AGE_MS is dropped.

const DRAFT_KEY = "echo:create-draft";
const PHOTOS_KEY = "echo:create-draft-photos";
export const MAX_AGE_MS = 2 * 60 * 60 * 1000;

function write(storage, key, value) {
    try {
        storage.setItem(key, JSON.stringify(value));
        return true;
    } catch {
        // Full or unavailable: the draft just isn't kept.
        return false;
    }
}

function read(storage, key) {
    try {
        const raw = storage.getItem(key);
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
}

/**
 * Keeps the step, mood, song and caption, and the post's request ID, so a
 * post retried after a reload is still recognized as the same one.
 */
export function saveDraft(storage, { step, mood, song, caption, clientRequestId }, now = Date.now()) {
    return write(storage, DRAFT_KEY, { step, mood, song, caption, clientRequestId, savedAt: now });
}

/** Keeps the photos: the main one and the selfie (or null). */
export function saveDraftPhotos(storage, { image, selfie }) {
    return write(storage, PHOTOS_KEY, { image, selfie });
}

/** Forgets the draft. */
export function clearDraft(storage) {
    try {
        storage.removeItem(DRAFT_KEY);
        storage.removeItem(PHOTOS_KEY);
    } catch {
        // Nothing to clear.
    }
}

/**
 * The kept draft: { step, mood, song, caption, clientRequestId, image,
 * selfie }, or null
 * when there is none, it is too old, or its photo is missing (then it
 * starts again from the camera).
 */
export function loadDraft(storage, now = Date.now()) {
    const draft = read(storage, DRAFT_KEY);
    const photos = read(storage, PHOTOS_KEY);

    if (!draft || !photos?.image || !(now - draft.savedAt < MAX_AGE_MS)) {
        return null;
    }

    return {
        step: Number.isInteger(draft.step) && draft.step > 0 ? draft.step : 1,
        mood: typeof draft.mood === "string" ? draft.mood : "",
        song: draft.song && typeof draft.song === "object" ? draft.song : null,
        caption: typeof draft.caption === "string" ? draft.caption : "",
        clientRequestId: typeof draft.clientRequestId === "string" ? draft.clientRequestId : null,
        image: photos.image,
        selfie: photos.selfie || null
    };
}
