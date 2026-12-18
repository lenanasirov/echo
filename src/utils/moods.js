// The moods an Echo can have (issue #55). Echoes save the mood's ID and
// the app shows its emoji and label. The server keeps the same list in
// server/src/services/moodRules.js; a test checks the two match.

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

const MOODS_BY_ID = new Map(MOODS.map((mood) => [mood.id, mood]));

// Each mood's colour, for the Echo's mood and song record (issue #61): its
// label, the strip's glow, the "Celebrating to" line and the play button.
// Each reads at 4.5:1 or more on the card's background. Kept apart from
// MOODS, which must match the server's list.
export const MOOD_COLORS = Object.freeze({
    happy: "#FDE047",
    "in-love": "#FB7185",
    proud: "#FBBF24",
    hopeful: "#4ADE80",
    grateful: "#86EFAC",
    sad: "#60A5FA",
    heartbroken: "#F87171",
    angry: "#F25555",
    lonely: "#94A3B8",
    calm: "#5EEAD4",
    thoughtful: "#7DD3FC",
    nostalgic: "#C4B5FD",
    dreamy: "#A5B4FC",
    smart: "#38BDF8",
    anxious: "#E879F9",
    frustrated: "#F97316",
    overwhelmed: "#818CF8",
    bored: "#D4D4D8",
    energetic: "#FB923C",
    cozy: "#D4A373",
    tired: "#A1A1AA",
    cold: "#67E8F9",
    hot: "#FF6B4A",
    hungry: "#FDBA74",
    sick: "#A3E635",
    dazed: "#C084FC",
    sporty: "#BEF264",
    excited: "#F472B6",
    celebrating: "#FACC15",
    confident: "#A78BFA",
    silly: "#F9A8D4",
    fancy: "#E9C46A",
    adventurous: "#34D399",
    creative: "#F0ABFC",
    mysterious: "#8B9CF7",
    chaotic: "#FF8A65"
});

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

/** A saved mood's colour, or null for an unknown or missing mood. */
export function getMoodColor(value) {
    const { id, known } = getMood(value);

    return known ? MOOD_COLORS[id] ?? null : null;
}
