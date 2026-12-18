import { MOODS, getMood } from "../../utils/moods";

// Each mood group's tint: warm for Heart, cool for Mind, fresh for Body,
// bold for Style.
const GROUP_TONES = {
    heart: {
        ring: "border-rose-300/40 shadow-rose-500/20",
        dot: "from-amber-300/50 to-pink-500/50"
    },
    mind: {
        ring: "border-sky-300/40 shadow-sky-500/20",
        dot: "from-sky-300/45 to-indigo-400/45"
    },
    body: {
        ring: "border-teal-300/40 shadow-teal-500/20",
        dot: "from-teal-300/45 to-lime-400/45"
    },
    style: {
        ring: "border-fuchsia-300/40 shadow-fuchsia-500/20",
        dot: "from-fuchsia-400/50 to-amber-300/50"
    }
};

const NEUTRAL_TONE = {
    ring: "border-white/20 shadow-black/20",
    dot: "from-purple-500/40 to-pink-500/40"
};

const GROUP_BY_MOOD = new Map(MOODS.map((mood) => [mood.id, mood.group]));

const SIZES = {
    md: { pill: "gap-2 py-1 pl-1 pr-3.5", dot: "h-8 w-8 text-lg", name: "text-sm" },
    // Large from the sm breakpoint up; the same as md on phones.
    lg: {
        pill: "gap-2 py-1 pl-1 pr-3.5 sm:gap-3 sm:py-1.5 sm:pl-1.5 sm:pr-5",
        dot: "h-8 w-8 text-lg sm:h-11 sm:w-11 sm:text-2xl",
        name: "text-sm sm:text-base"
    }
};

/**
 * An Echo's mood as a frosted badge, "Feeling 🧘 Calm", tinted by its
 * group. Made to sit on the Echo's photo; shows nothing without a mood.
 */
function MoodBadge({ mood, size = "md", className = "" }) {
    const { id, emoji, name } = getMood(mood);

    if (!name) {
        return null;
    }

    const tone = GROUP_TONES[GROUP_BY_MOOD.get(id)] ?? NEUTRAL_TONE;
    const sizes = SIZES[size] ?? SIZES.md;

    return (
        <span
            className={`inline-flex items-center rounded-full border bg-black/45 text-white shadow-lg backdrop-blur-md ${tone.ring} ${sizes.pill} ${className}`}
        >
            <span
                aria-hidden="true"
                className={`flex shrink-0 items-center justify-center rounded-full bg-linear-to-br leading-none ${tone.dot} ${sizes.dot}`}
            >
                {emoji ?? "🎵"}
            </span>
            <span className="flex flex-col leading-tight">
                <span className="text-[10px] font-medium uppercase tracking-[0.18em] text-white/60">Feeling</span>
                <span className={`font-semibold ${sizes.name}`}>{name}</span>
            </span>
        </span>
    );
}

export default MoodBadge;
