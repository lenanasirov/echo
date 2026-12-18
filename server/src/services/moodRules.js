// The moods an Echo can have (issue #55). Echoes save the mood's ID; the
// app shows its emoji and label. The app keeps the same list in
// src/utils/moods.js, and a test checks the two match.

// The mood picker's tabs: Heart for emotions, Mind for thoughts, Body for
// how your body feels and Style for the vibe you give off.
export const MOOD_GROUPS = Object.freeze([
    { id: "heart", label: "Heart" },
    { id: "mind", label: "Mind" },
    { id: "body", label: "Body" },
    { id: "style", label: "Style" }
]);

export const MOODS = Object.freeze([
    { id: "happy", emoji: "😄", label: "Happy", group: "heart" },
    { id: "in-love", emoji: "🥰", label: "In love", group: "heart" },
    { id: "proud", emoji: "🏆", label: "Proud", group: "heart" },
    { id: "hopeful", emoji: "🌱", label: "Hopeful", group: "heart" },
    { id: "grateful", emoji: "🙏", label: "Grateful", group: "heart" },
    { id: "sad", emoji: "😢", label: "Sad", group: "heart" },
    { id: "heartbroken", emoji: "💔", label: "Heartbroken", group: "heart" },
    { id: "angry", emoji: "😡", label: "Angry", group: "heart" },
    { id: "lonely", emoji: "😔", label: "Lonely", group: "heart" },
    { id: "calm", emoji: "🧘", label: "Calm", group: "mind" },
    { id: "thoughtful", emoji: "🤔", label: "Thoughtful", group: "mind" },
    { id: "nostalgic", emoji: "📼", label: "Nostalgic", group: "mind" },
    { id: "dreamy", emoji: "💭", label: "Dreamy", group: "mind" },
    { id: "smart", emoji: "🤓", label: "Smart", group: "mind" },
    { id: "anxious", emoji: "😰", label: "Anxious", group: "mind" },
    { id: "frustrated", emoji: "😤", label: "Frustrated", group: "mind" },
    { id: "overwhelmed", emoji: "🫠", label: "Overwhelmed", group: "mind" },
    { id: "bored", emoji: "😑", label: "Bored", group: "mind" },
    { id: "energetic", emoji: "⚡", label: "Energetic", group: "body" },
    { id: "cozy", emoji: "☕", label: "Cozy", group: "body" },
    { id: "tired", emoji: "🥱", label: "Tired", group: "body" },
    { id: "cold", emoji: "🥶", label: "Cold", group: "body" },
    { id: "hot", emoji: "🥵", label: "Hot", group: "body" },
    { id: "hungry", emoji: "🤤", label: "Hungry", group: "body" },
    { id: "sick", emoji: "🤒", label: "Sick", group: "body" },
    { id: "dazed", emoji: "😵‍💫", label: "Dazed", group: "body" },
    { id: "sporty", emoji: "🏃", label: "Sporty", group: "body" },
    { id: "excited", emoji: "🤩", label: "Excited", group: "style" },
    { id: "celebrating", emoji: "🥳", label: "Celebrating", group: "style" },
    { id: "confident", emoji: "😎", label: "Confident", group: "style" },
    { id: "silly", emoji: "🤪", label: "Silly", group: "style" },
    { id: "fancy", emoji: "💅", label: "Fancy", group: "style" },
    { id: "adventurous", emoji: "🧭", label: "Adventurous", group: "style" },
    { id: "creative", emoji: "🎨", label: "Creative", group: "style" },
    { id: "mysterious", emoji: "🔮", label: "Mysterious", group: "style" },
    { id: "chaotic", emoji: "🌪️", label: "Chaotic", group: "style" }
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
