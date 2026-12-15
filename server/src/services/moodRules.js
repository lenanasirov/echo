// The moods an Echo can have (issue #55). Echoes save the mood's ID; the
// app shows its emoji and label. The app keeps the same list in
// src/utils/moods.js, and a test checks the two match.

export const MOOD_GROUPS = Object.freeze([
    { id: "bright", label: "Bright" },
    { id: "mellow", label: "Mellow" },
    { id: "heavy", label: "Heavy" }
]);

export const MOODS = Object.freeze([
    { id: "happy", emoji: "😄", label: "Happy", group: "bright" },
    { id: "excited", emoji: "🤩", label: "Excited", group: "bright" },
    { id: "energetic", emoji: "⚡", label: "Energetic", group: "bright" },
    { id: "celebrating", emoji: "🥳", label: "Celebrating", group: "bright" },
    { id: "in-love", emoji: "🥰", label: "In love", group: "bright" },
    { id: "confident", emoji: "😎", label: "Confident", group: "bright" },
    { id: "calm", emoji: "🧘", label: "Calm", group: "mellow" },
    { id: "cozy", emoji: "☕", label: "Cozy", group: "mellow" },
    { id: "grateful", emoji: "🙏", label: "Grateful", group: "mellow" },
    { id: "nostalgic", emoji: "📼", label: "Nostalgic", group: "mellow" },
    { id: "thoughtful", emoji: "🤔", label: "Thoughtful", group: "mellow" },
    { id: "tired", emoji: "🥱", label: "Tired", group: "mellow" },
    { id: "sad", emoji: "😢", label: "Sad", group: "heavy" },
    { id: "heartbroken", emoji: "💔", label: "Heartbroken", group: "heavy" },
    { id: "sick", emoji: "🤒", label: "Sick", group: "heavy" },
    { id: "anxious", emoji: "😰", label: "Anxious", group: "heavy" },
    { id: "frustrated", emoji: "😤", label: "Frustrated", group: "heavy" },
    { id: "overwhelmed", emoji: "🫠", label: "Overwhelmed", group: "heavy" }
]);

// Moods saved before mood IDs (migration 010), as they were shown.
export const LEGACY_MOODS = Object.freeze({
    "😊 Happy": "happy",
    "🌙 Nostalgic": "nostalgic",
    "🔥 Energetic": "energetic",
    "💙 Calm": "calm"
});

const MOOD_IDS = new Set(MOODS.map((mood) => mood.id));

function invalidMoodError() {
    const error = new Error("Pick one of the moods.");
    error.status = 400;
    error.code = "invalid_mood";
    return error;
}

/**
 * A saved mood as an ID: an ID stays as it is, an old saved mood such as
 * "😊 Happy" becomes its ID, and anything else is returned trimmed, so
 * unknown values still show. Empty values are null.
 */
export function toMoodId(value) {
    const text = typeof value === "string" ? value.trim() : "";

    if (!text) {
        return null;
    }

    return LEGACY_MOODS[text] ?? text;
}

/**
 * A mood sent when creating or editing an Echo: null when empty, else
 * one of the moods (an old saved form is accepted too). Anything else is
 * a 400 invalid_mood.
 */
export function normalizeMoodInput(value) {
    const id = toMoodId(value);

    if (id === null) {
        return null;
    }

    if (!MOOD_IDS.has(id)) {
        throw invalidMoodError();
    }

    return id;
}

/**
 * The most used mood from rows of { mood, count, last_used_at }, counting
 * old saved moods as their IDs; the most recently used wins a tie.
 */
export function pickTopMood(rows) {
    const totals = new Map();

    for (const row of rows) {
        const id = toMoodId(row.mood);

        if (!id) {
            continue;
        }

        const lastUsed = new Date(row.last_used_at).getTime() || 0;
        const total = totals.get(id) ?? { count: 0, lastUsed: 0 };
        totals.set(id, {
            count: total.count + Number(row.count || 0),
            lastUsed: Math.max(total.lastUsed, lastUsed)
        });
    }

    let top = null;

    for (const [id, total] of totals) {
        if (!top || total.count > top.count || (total.count === top.count && total.lastUsed > top.lastUsed)) {
            top = { id, ...total };
        }
    }

    return top?.id ?? null;
}
