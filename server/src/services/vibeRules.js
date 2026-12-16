// Vibes (issue #55): friends react to an Echo with a vibe instead of a
// like. The app keeps the same lists in src/utils/vibes.js, and a test
// checks the two match.

// The 8 regular vibes, in tray order: faces anyone can pull for a vibe
// selfie. Each can have one saved selfie.
export const VIBES = Object.freeze([
    { id: "love", emoji: "🥰", label: "Love it", color: "#FB7185" },
    { id: "dying", emoji: "😂", label: "Dying", color: "#FBBF24" },
    { id: "wow", emoji: "😮", label: "Wow", color: "#38BDF8" },
    { id: "obsessed", emoji: "😍", label: "Obsessed", color: "#EC4899" },
    { id: "aww", emoji: "🥹", label: "Aww", color: "#FDBA74" },
    { id: "crying", emoji: "😭", label: "Crying", color: "#7CA5E8" },
    { id: "hyped", emoji: "🤩", label: "Hyped", color: "#FACC15" },
    { id: "spill-it", emoji: "😏", label: "Spill it", color: "#A78BFA" }
]);

// The 16 extra vibes, only for in-the-moment reactions with a live selfie.
export const EXTRA_VIBES = Object.freeze([
    { id: "mind-blown", emoji: "🤯", label: "Mind blown", color: "#FB923C" },
    { id: "screaming", emoji: "😱", label: "Screaming", color: "#A3E635" },
    { id: "flushed", emoji: "😳", label: "Flushed", color: "#F87171" },
    { id: "cringe", emoji: "🫣", label: "Cringe", color: "#FDA4AF" },
    { id: "omg", emoji: "🤭", label: "OMG", color: "#F9A8D4" },
    { id: "yikes", emoji: "😬", label: "Yikes", color: "#94A3B8" },
    { id: "eye-roll", emoji: "🙄", label: "Eye roll", color: "#C4B5FD" },
    { id: "hmm", emoji: "🤔", label: "Hmm", color: "#D6B98C" },
    { id: "cool", emoji: "😎", label: "Cool", color: "#22D3EE" },
    { id: "party", emoji: "🥳", label: "Party", color: "#E879F9" },
    { id: "craving", emoji: "🤤", label: "Craving", color: "#F59E0B" },
    { id: "respect", emoji: "🫡", label: "Respect", color: "#2DD4BF" },
    { id: "chill", emoji: "😌", label: "Chill", color: "#34D399" },
    { id: "unhinged", emoji: "🤪", label: "Unhinged", color: "#F97316" },
    { id: "jealous", emoji: "😒", label: "Jealous", color: "#84CC16" },
    { id: "miss-you", emoji: "🥺", label: "Miss you", color: "#818CF8" }
]);

// The vibe a first one-tap reaction gives, and the one old likes became.
export const DEFAULT_VIBE = "love";

export const VIBERS_PAGE_SIZE = 30;
// The newest people shown on every Echo, for the faces and summary line.
export const VIBERS_PREVIEW_SIZE = 5;

const REGULAR_IDS = new Set(VIBES.map((vibe) => vibe.id));
const EXTRA_IDS = new Set(EXTRA_VIBES.map((vibe) => vibe.id));

function statusError(message, status, code) {
    const error = new Error(message);
    error.status = status;
    error.code = code;
    return error;
}

export function isVibeId(value) {
    return REGULAR_IDS.has(value) || EXTRA_IDS.has(value);
}

export function isRegularVibeId(value) {
    return REGULAR_IDS.has(value);
}

/**
 * The vibe a reaction asks for, as its ID. Without a photo it must be a
 * regular vibe: extra vibes need an in-the-moment photo. With one
 * (`hasPhoto`), it must be an extra vibe: regular vibes use the person's
 * vibe selfie instead.
 */
export function normalizeVibeInput(value, { hasPhoto = false } = {}) {
    const id = typeof value === "string" ? value.trim() : "";

    if (REGULAR_IDS.has(id)) {
        if (hasPhoto) {
            throw statusError(
                "Snapped selfies go with the extra vibes. Regular vibes use your vibe selfie.",
                400,
                "vibe_photo_not_allowed"
            );
        }

        return id;
    }

    if (EXTRA_IDS.has(id)) {
        if (!hasPhoto) {
            throw statusError("That vibe needs a snapped selfie.", 400, "vibe_photo_required");
        }

        return id;
    }

    throw statusError("Pick one of the vibes.", 400, "invalid_vibe");
}

/** A vibe selfie's vibe: one of the 8 regular vibes. */
export function normalizeSelfieVibe(value) {
    const id = typeof value === "string" ? value.trim() : "";

    if (REGULAR_IDS.has(id)) {
        return id;
    }

    throw statusError("Vibe selfies are for the 8 regular vibes.", 400, "invalid_vibe");
}

/** A saved vibe selfie, as the API returns it. */
export function presentVibeSelfie(row) {
    return {
        vibe: row.vibe,
        photo_url: row.photo_url,
        updated_at: row.updated_at ?? null
    };
}

/** Reads `?vibe=`: null for everyone, else any vibe's ID. */
export function parseVibeFilter(value) {
    if (value === undefined || value === null || value === "") {
        return null;
    }

    if (!isVibeId(value)) {
        throw statusError("Pick one of the vibes.", 400, "invalid_vibe");
    }

    return value;
}

/** Nobody gives a vibe to their own Echo: the aura is their friends' energy. */
export function assertNotOwnMemory(memory, userId) {
    if (memory && String(memory.user_id) === String(userId)) {
        throw statusError("You can't give a vibe to your own Echo.", 403, "own_memory");
    }
}

/**
 * The cursor for the page after a person: when they gave their vibe (epoch
 * milliseconds) and their ID, which breaks ties in the same millisecond.
 */
export function encodeVibesCursor(row) {
    return `${Number(row.vibed_at_ms)}_${row.user_id}`;
}

/** Reads `?before=`; null for the first page, a 400 when it isn't a cursor. */
export function parseVibesCursor(value) {
    if (value === undefined || value === null || value === "") {
        return null;
    }

    const match = /^(\d{1,15})_(\d{1,20})$/.exec(String(value));

    if (!match) {
        throw statusError("That page of vibes isn't valid.", 400, "invalid_cursor");
    }

    return { vibedAtMs: Number(match[1]), userId: match[2] };
}

/**
 * A person and their vibe, as the API returns them. `face_url` is the
 * photo to show for them: the in-the-moment selfie, else their vibe selfie
 * for that vibe, else null (the app then shows their profile photo).
 */
export function presentViber(row) {
    const momentUrl = row.photo_url ?? null;

    return {
        id: row.user_id,
        name: row.user_name,
        username: row.user_username,
        avatar_url: row.user_avatar_url ?? null,
        vibe: row.vibe,
        face_url: momentUrl ?? row.selfie_url ?? null,
        in_the_moment: Boolean(momentUrl),
        vibed_at: row.vibed_at ?? null
    };
}

/**
 * One page from rows fetched newest first, one more than the page holds:
 * the extra row only says there is a next page.
 */
export function toVibersPage(rows, pageSize = VIBERS_PAGE_SIZE) {
    const page = rows.slice(0, pageSize);
    const hasMore = rows.length > pageSize;

    return {
        vibers: page.map(presentViber),
        next_cursor: hasMore && page.length > 0 ? encodeVibesCursor(page[page.length - 1]) : null
    };
}

/**
 * Each Echo's newest few people, newest first, from rows of any order,
 * keyed by the Echo's ID as a string.
 */
export function groupRecentVibers(rows, size = VIBERS_PREVIEW_SIZE) {
    const byMemory = new Map();
    const newestFirst = [...rows].sort((a, b) =>
        Number(b.vibed_at_ms) - Number(a.vibed_at_ms)
        || Number(b.user_id) - Number(a.user_id)
    );

    for (const row of newestFirst) {
        const key = String(row.memory_id);
        const vibers = byMemory.get(key) ?? [];

        if (vibers.length < size) {
            vibers.push(presentViber(row));
            byMemory.set(key, vibers);
        }
    }

    return byMemory;
}

/**
 * How many chose each vibe, per Echo, from { memory_id, vibe, count } rows:
 * a Map from the Echo's ID as a string to { [vibe]: count }.
 */
export function groupVibeCounts(rows) {
    const byMemory = new Map();

    for (const row of rows) {
        const key = String(row.memory_id);
        const counts = byMemory.get(key) ?? {};

        counts[row.vibe] = (counts[row.vibe] ?? 0) + Number(row.count);
        byMemory.set(key, counts);
    }

    return byMemory;
}

/**
 * Adds the vibe details to the Echoes the viewer can fully see: the total,
 * the viewer's own vibe, the count per vibe and the newest people. Locked
 * previews carry none of them.
 */
export function withVibes(memories, { counts = new Map(), recent = new Map() } = {}) {
    return memories.map((memory) => {
        if (memory.locked) {
            return memory;
        }

        const key = String(memory.id);

        return {
            ...memory,
            vibe_count: Number(memory.vibe_count ?? 0),
            viewer_vibe: memory.viewer_vibe ?? null,
            vibe_counts: counts.get(key) ?? {},
            recent_vibers: recent.get(key) ?? []
        };
    });
}
