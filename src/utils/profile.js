// Profile details (issue #50). The limits and the genre list match the
// server's profileRules.js, which has the final say.

export const BIO_MAX_LENGTH = 160;
export const MAX_FAVORITE_GENRES = 3;
export const USERNAME_MAX_LENGTH = 30;
export const USERNAME_RULE = "Letters, numbers, . and _ only (up to 30 characters).";

const USERNAME_PATTERN = /^[A-Za-z0-9_.]{1,30}$/;

/**
 * Whether a username can be saved. An unchanged one always can, so people
 * with an older name (from before the rule) can still edit their profile.
 */
export function isValidUsername(username, currentUsername = null) {
    const trimmed = String(username ?? "").trim();

    if (currentUsername !== null && trimmed === currentUsername) {
        return true;
    }

    return USERNAME_PATTERN.test(trimmed);
}

export const GENRES = Object.freeze([
    { id: "pop", label: "Pop" },
    { id: "hip-hop", label: "Hip-Hop" },
    { id: "rnb", label: "R&B" },
    { id: "rock", label: "Rock" },
    { id: "indie", label: "Indie" },
    { id: "alternative", label: "Alternative" },
    { id: "electronic", label: "Electronic" },
    { id: "dance", label: "Dance" },
    { id: "jazz", label: "Jazz" },
    { id: "classical", label: "Classical" },
    { id: "country", label: "Country" },
    { id: "latin", label: "Latin" },
    { id: "k-pop", label: "K-Pop" },
    { id: "metal", label: "Metal" },
    { id: "folk", label: "Folk" },
    { id: "soul", label: "Soul" },
    { id: "reggae", label: "Reggae" },
    { id: "lo-fi", label: "Lo-fi" }
]);

const GENRE_LABELS = new Map(GENRES.map((genre) => [genre.id, genre.label]));

/** The genres to show, in the user's order, skipping unknown IDs. */
export function toGenreLabels(genreIds = []) {
    return genreIds
        .filter((id) => GENRE_LABELS.has(id))
        .map((id) => ({ id, label: GENRE_LABELS.get(id) }));
}

const JOINED_FORMAT = new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric" });

/** "Joined Dec 2026", or null without a valid date. */
export function formatJoined(value) {
    if (value === null || value === undefined || value === "") {
        return null;
    }

    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : `Joined ${JOINED_FORMAT.format(date)}`;
}

/** "1-day streak", "12-day streak". */
export function describeStreak(days) {
    return `${Number(days) || 0}-day streak`;
}

// A streak this long glows on the profile.
export const STREAK_GLOW_DAYS = 3;

/** Characters as people count them: an emoji is one, like the server. */
export function countCharacters(text = "") {
    return [...text].length;
}

/** True when a bio is over the limit, counted as the server counts it. */
export function isBioTooLong(bio) {
    return countCharacters((bio ?? "").trim()) > BIO_MAX_LENGTH;
}

/**
 * Adds or removes a genre. Adding past the limit returns the list as it
 * was, so the caller can explain why nothing happened.
 */
export function toggleGenre(selected, genreId) {
    if (selected.includes(genreId)) {
        return selected.filter((id) => id !== genreId);
    }

    if (selected.length >= MAX_FAVORITE_GENRES) {
        return selected;
    }

    return [...selected, genreId];
}

function sameSong(a, b) {
    if (!a || !b) {
        return !a && !b;
    }

    return (a.id ?? null) === (b.id ?? null) &&
        a.title === b.title &&
        (a.artist ?? null) === (b.artist ?? null) &&
        (a.albumArtUrl ?? null) === (b.albumArtUrl ?? null);
}

function sameList(a = [], b = []) {
    return a.length === b.length && a.every((item, index) => item === b[index]);
}

/**
 * Only the details the form changed, in the API's shape, so saving never
 * sends fields the user didn't touch. Text is trimmed as the server
 * would; an empty bio is saved as null.
 */
export function getProfileChanges(user, draft) {
    const changes = {};
    const name = draft.name.trim();
    const username = draft.username.trim();
    const bio = draft.bio.trim() || null;

    if (name !== user.name) {
        changes.name = name;
    }

    if (username !== user.username) {
        changes.username = username;
    }

    if (bio !== (user.bio || null)) {
        changes.bio = bio;
    }

    if (!sameSong(draft.profileSong, user.profileSong)) {
        changes.profileSong = draft.profileSong
            ? {
                id: draft.profileSong.id ?? null,
                title: draft.profileSong.title,
                artist: draft.profileSong.artist ?? null,
                albumArtUrl: draft.profileSong.albumArtUrl ?? null
            }
            : null;
    }

    if (!sameList(draft.favoriteGenres, user.favoriteGenres)) {
        changes.favoriteGenres = draft.favoriteGenres;
    }

    return changes;
}

/**
 * The square to cut from an image so it shows what the crop frame shows.
 * The image fills a `frame`-sized square at `zoom` (1 = just covering it),
 * moved by `offset` pixels from the centre.
 */
export function getCropRect({ width, height }, frame, zoom, offset) {
    const scale = (frame / Math.min(width, height)) * zoom;
    const size = frame / scale;

    return {
        x: width / 2 - (frame / 2 + offset.x) / scale,
        y: height / 2 - (frame / 2 + offset.y) / scale,
        size
    };
}

const toFraction = (value) => Math.round(Math.min(1, Math.max(0, value)) * 1e6) / 1e6;

/**
 * A crop square as it is saved with the photo: its corner as fractions of
 * the image's width and height, and its side as a fraction of the shorter
 * side, so it still fits if the stored original is resized.
 */
export function toStoredCrop({ width, height }, rect) {
    return {
        x: toFraction(rect.x / width),
        y: toFraction(rect.y / height),
        size: toFraction(rect.size / Math.min(width, height))
    };
}

/**
 * The zoom and offset that show a saved crop in the frame again: the
 * reverse of getCropRect, kept within `maxZoom` and the image's edges.
 */
export function getCropView(image, frame, crop, maxZoom) {
    const { width, height } = image;
    const shorter = Math.min(width, height);
    const zoom = Math.min(maxZoom, Math.max(1, 1 / crop.size));
    const scale = (frame / shorter) * zoom;
    const size = frame / scale;
    // Centre on the saved square's centre.
    const centreX = crop.x * width + (crop.size * shorter) / 2;
    const centreY = crop.y * height + (crop.size * shorter) / 2;
    const offset = {
        x: (width / 2 - (centreX - size / 2)) * scale - frame / 2,
        y: (height / 2 - (centreY - size / 2)) * scale - frame / 2
    };

    return { zoom, offset: clampCropOffset(image, frame, zoom, offset) };
}

/** The furthest the image may move each way and still fill the frame. */
export function clampCropOffset({ width, height }, frame, zoom, offset) {
    const scale = (frame / Math.min(width, height)) * zoom;
    const maxX = Math.max(0, (width * scale - frame) / 2);
    const maxY = Math.max(0, (height * scale - frame) / 2);

    // An axis with no room to move is always 0 (never -0).
    const clamp = (value, max) => (max === 0 ? 0 : Math.min(max, Math.max(-max, value)));

    return {
        x: clamp(offset.x, maxX),
        y: clamp(offset.y, maxY)
    };
}
