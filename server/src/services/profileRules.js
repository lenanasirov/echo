// Profile rules (issue #50): what users may say about themselves, how it
// is validated before it is saved, and how it is presented. No database
// access here.

export const BIO_MAX_LENGTH = 160;
export const MAX_FAVORITE_GENRES = 3;
export const SONG_TEXT_MAX_LENGTH = 255;
export const SONG_URL_MAX_LENGTH = 500;

// The fixed list users pick favourite genres from. IDs are stored; labels
// are what the app shows.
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

const GENRE_IDS = new Set(GENRES.map((genre) => genre.id));

// Spotify track IDs are 22 base-62 characters.
const SPOTIFY_TRACK_ID = /^[A-Za-z0-9]{22}$/;

export function createStatusError(message, status, code) {
    const error = new Error(message);
    error.status = status;
    error.code = code;
    return error;
}

function characterCount(text) {
    return [...text].length;
}

/** The bio to save: trimmed, or null when empty. 400 when too long. */
export function normalizeBio(value) {
    if (value === null || value === undefined) {
        return null;
    }

    if (typeof value !== "string") {
        throw createStatusError("The bio must be text.", 400, "invalid_bio");
    }

    const bio = value.trim();

    if (characterCount(bio) > BIO_MAX_LENGTH) {
        throw createStatusError(
            `Keep your bio to ${BIO_MAX_LENGTH} characters.`,
            400,
            "bio_too_long"
        );
    }

    return bio || null;
}

function songText(value, { required }) {
    if (value === null || value === undefined || value === "") {
        if (required) {
            throw createStatusError("The signature song needs a title.", 400, "invalid_profile_song");
        }

        return null;
    }

    if (typeof value !== "string") {
        throw createStatusError("The signature song isn't valid.", 400, "invalid_profile_song");
    }

    const text = value.trim();

    if (required && !text) {
        throw createStatusError("The signature song needs a title.", 400, "invalid_profile_song");
    }

    if (characterCount(text) > SONG_TEXT_MAX_LENGTH) {
        throw createStatusError("The signature song's details are too long.", 400, "invalid_profile_song");
    }

    return text || null;
}

function albumArtUrl(value) {
    if (value === null || value === undefined || value === "") {
        return null;
    }

    if (typeof value !== "string" || value.length > SONG_URL_MAX_LENGTH) {
        throw createStatusError("The signature song isn't valid.", 400, "invalid_profile_song");
    }

    let url;

    try {
        url = new URL(value);
    } catch {
        throw createStatusError("The signature song isn't valid.", 400, "invalid_profile_song");
    }

    if (url.protocol !== "https:") {
        throw createStatusError("The signature song isn't valid.", 400, "invalid_profile_song");
    }

    return value;
}

/**
 * The profile song's columns, from { id, title, artist, albumArtUrl } as
 * the song search returns it (`spotifyTrackId` is accepted for `id`), or
 * all null to clear it. A song typed by hand has no ID.
 */
export function normalizeProfileSong(value) {
    if (value === null || value === undefined) {
        return {
            spotifyTrackId: null,
            title: null,
            artist: null,
            albumArtUrl: null
        };
    }

    if (typeof value !== "object" || Array.isArray(value)) {
        throw createStatusError("The signature song isn't valid.", 400, "invalid_profile_song");
    }

    const id = value.id ?? value.spotifyTrackId ?? null;

    if (id !== null && (typeof id !== "string" || !SPOTIFY_TRACK_ID.test(id))) {
        throw createStatusError("The signature song isn't valid.", 400, "invalid_profile_song");
    }

    return {
        spotifyTrackId: id,
        title: songText(value.title, { required: true }),
        artist: songText(value.artist, { required: false }),
        albumArtUrl: albumArtUrl(value.albumArtUrl)
    };
}

/**
 * The genres to save, as a comma-separated string of known IDs, or null
 * for none. Duplicates are dropped; more than MAX_FAVORITE_GENRES or an
 * unknown genre is a 400.
 */
export function normalizeFavoriteGenres(value) {
    if (value === null || value === undefined) {
        return null;
    }

    if (!Array.isArray(value)) {
        throw createStatusError("Favourite genres must be a list.", 400, "invalid_genres");
    }

    const genres = [...new Set(value)];

    if (genres.some((genre) => !GENRE_IDS.has(genre))) {
        throw createStatusError("Pick genres from the list.", 400, "invalid_genres");
    }

    if (genres.length > MAX_FAVORITE_GENRES) {
        throw createStatusError(
            `Pick up to ${MAX_FAVORITE_GENRES} genres.`,
            400,
            "too_many_genres"
        );
    }

    return genres.length ? genres.join(",") : null;
}

/** Stored genre IDs as a list, skipping any no longer on the list. */
export function parseFavoriteGenres(stored) {
    if (!stored) {
        return [];
    }

    return String(stored).split(",").filter((genre) => GENRE_IDS.has(genre));
}

// Fields a user may change about themselves, and the columns they map to.
// Streaks and the profile photo are not here: the server sets streaks, and
// the photo has its own upload route. The old emoji avatar is no longer
// used: users without a photo are shown by their name's first letter.
const SIMPLE_FIELDS = Object.freeze({
    email: "email"
});

// A username: letters, numbers, "." and "_", up to 30 characters, so an
// @mention can tell where it ends. Kept to what the server enforces.
export const USERNAME_MAX_LENGTH = 30;
export const USERNAME_RULE = "Usernames can use letters, numbers, . and _ (up to 30 characters).";
const USERNAME_PATTERN = /^[A-Za-z0-9_.]{1,30}$/;

export function isValidUsername(value) {
    return typeof value === "string" && USERNAME_PATTERN.test(value);
}

// Name and username are required: trimmed, and never empty.
const REQUIRED_TEXT_FIELDS = Object.freeze({
    name: "Your name can't be empty.",
    username: "Your username can't be empty."
});

function has(object, field) {
    return Object.prototype.hasOwnProperty.call(object, field);
}

/**
 * The column updates for a profile change: only the fields the request
 * includes, validated. Anything else a client sends is ignored. A
 * username must follow USERNAME_RULE unless it is `currentUsername`
 * unchanged, so an older name keeps working until it is changed.
 */
export function toUserUpdates(body = {}, { currentUsername = null } = {}) {
    const columns = {};

    for (const [field, message] of Object.entries(REQUIRED_TEXT_FIELDS)) {
        if (has(body, field)) {
            const text = typeof body[field] === "string" ? body[field].trim() : "";

            if (!text) {
                throw createStatusError(message, 400, `invalid_${field}`);
            }

            if (field === "username" && text !== currentUsername && !isValidUsername(text)) {
                throw createStatusError(USERNAME_RULE, 400, "invalid_username");
            }

            columns[field] = text;
        }
    }

    for (const [field, column] of Object.entries(SIMPLE_FIELDS)) {
        if (has(body, field)) {
            columns[column] = body[field];
        }
    }

    if (has(body, "bio")) {
        columns.bio = normalizeBio(body.bio);
    }

    if (has(body, "profileSong")) {
        const song = normalizeProfileSong(body.profileSong);
        columns.profile_song_spotify_track_id = song.spotifyTrackId;
        columns.profile_song_title = song.title;
        columns.profile_song_artist = song.artist;
        columns.profile_song_album_art_url = song.albumArtUrl;
    }

    if (has(body, "favoriteGenres")) {
        columns.favorite_genres = normalizeFavoriteGenres(body.favoriteGenres);
    }

    if (has(body, "shareLocation")) {
        if (typeof body.shareLocation !== "boolean") {
            throw createStatusError("Location sharing is on or off.", 400, "invalid_share_location");
        }

        columns.share_location = body.shareLocation;
    }

    if (has(body, "shareNeighbourhood")) {
        if (typeof body.shareNeighbourhood !== "boolean") {
            throw createStatusError("Showing the neighborhood is on or off.", 400, "invalid_share_neighbourhood");
        }

        columns.share_neighbourhood = body.shareNeighbourhood;
    }

    return {
        updates: Object.keys(columns).map((column) => `${column} = ?`),
        values: Object.values(columns)
    };
}

// Stored columns the API shows in another form, or not at all.
const HIDDEN_COLUMNS = Object.freeze([
    "avatar_public_id",
    "avatar_original_public_id",
    "profile_song_spotify_track_id",
    "profile_song_title",
    "profile_song_artist",
    "profile_song_album_art_url"
]);

/** The profile song a user row holds, or null. */
export function presentProfileSong(row) {
    if (!row?.profile_song_title) {
        return null;
    }

    return {
        id: row.profile_song_spotify_track_id ?? null,
        title: row.profile_song_title,
        artist: row.profile_song_artist ?? null,
        albumArtUrl: row.profile_song_album_art_url ?? null
    };
}

const isFraction = (value) => typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1;

/**
 * A profile photo's framing, { x, y, size }, checked: x and y are the
 * crop's top-left corner as fractions of the original's width and height,
 * size its side as a fraction of the original's shorter side. Takes the
 * object or its JSON text; returns null when the value isn't a framing.
 */
export function parseAvatarCrop(value) {
    let crop = value;

    if (typeof value === "string") {
        try {
            crop = JSON.parse(value);
        } catch {
            return null;
        }
    }

    if (!crop || typeof crop !== "object" || !isFraction(crop.x) || !isFraction(crop.y)
        || !isFraction(crop.size) || crop.size === 0) {
        return null;
    }

    return { x: crop.x, y: crop.y, size: crop.size };
}

/**
 * A user row with its profile details as the API returns them: the photo
 * URL (and, for the user's own account, the original it was cropped from
 * with its framing), the profile song and the genre list. Storage IDs and
 * the raw song columns are left out.
 */
export function withProfileDetails(row) {
    if (!row) {
        return row;
    }

    const rest = { ...row };

    for (const column of HIDDEN_COLUMNS) {
        delete rest[column];
    }

    return {
        ...rest,
        avatar_url: row.avatar_url ?? null,
        avatar_original_url: row.avatar_original_url ?? null,
        avatar_crop: row.avatar_original_url ? parseAvatarCrop(row.avatar_crop) : null,
        profile_song: presentProfileSong(row),
        favorite_genres: parseFavoriteGenres(row.favorite_genres),
        // The user's own settings, only on their own account
        ...(has(row, "share_location") ? { share_location: Boolean(row.share_location) } : {}),
        ...(has(row, "share_neighbourhood") ? { share_neighbourhood: Boolean(row.share_neighbourhood) } : {})
    };
}

// The user columns behind withProfileDetails, for SELECTs.
export const PROFILE_COLUMNS = `
    avatar_url,
    avatar_public_id,
    avatar_original_url,
    avatar_original_public_id,
    avatar_crop,
    profile_song_spotify_track_id,
    profile_song_title,
    profile_song_artist,
    profile_song_album_art_url,
    favorite_genres,
    share_location,
    share_neighbourhood
`;
