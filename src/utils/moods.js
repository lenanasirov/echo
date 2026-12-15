// The moods an Echo can have (issue #55). Echoes save the mood's ID and
// the app shows its emoji and label. The server keeps the same list in
// server/src/services/moodRules.js; a test checks the two match.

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

const MOODS_BY_ID = new Map(MOODS.map((mood) => [mood.id, mood]));

/** A mood's ID from a saved value: IDs stay, old saved moods convert. */
export function toMoodId(value) {
    const text = typeof value === "string" ? value.trim() : "";

    if (!text) {
        return null;
    }

    return LEGACY_MOODS[text] ?? text;
}

/**
 * How to show a saved mood: { id, emoji, name, known }. A mood from the
 * list (by ID or saved the old way) uses the list's emoji and label; any
 * other text is shown as it was, split into a leading emoji and a name.
 * Empty values give { id: null, emoji: null, name: "", known: false }.
 */
export function getMood(value) {
    const id = toMoodId(value);
    const mood = id ? MOODS_BY_ID.get(id) : null;

    if (mood) {
        return { id: mood.id, emoji: mood.emoji, name: mood.label, known: true };
    }

    const text = id ?? "";
    const match = text.match(/^(\S+)\s+(.+)$/u);

    if (match && !/[\p{L}\p{N}]/u.test(match[1])) {
        return { id: text, emoji: match[1], name: match[2], known: false };
    }

    return { id: text || null, emoji: null, name: text, known: false };
}

/** A saved mood as one line, such as "😌 Calm", or "" without one. */
export function formatMood(value) {
    const { emoji, name } = getMood(value);

    return [emoji, name].filter(Boolean).join(" ");
}
