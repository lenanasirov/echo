// Vibes (issue #55): friends react to an Echo with a vibe instead of a
// like. The server owns the lists (server/src/services/vibeRules.js) and
// validates every reaction; a test checks this copy matches.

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

const VIBES_BY_ID = new Map([
    ...VIBES.map((vibe) => [vibe.id, { ...vibe, extra: false }]),
    ...EXTRA_VIBES.map((vibe) => [vibe.id, { ...vibe, extra: true }])
]);
const ORDER = new Map([...VIBES, ...EXTRA_VIBES].map((vibe, index) => [vibe.id, index]));

/** A vibe by its ID ({ id, emoji, label, color, extra }), or null. */
export function getVibe(id) {
    return VIBES_BY_ID.get(id) ?? null;
}

/** The vibe one tap gives: the last one used, else Love it. */
export function getOneTapVibe(lastVibe) {
    const vibe = getVibe(lastVibe);

    return vibe && !vibe.extra ? vibe.id : DEFAULT_VIBE;
}

/**
 * A person and their vibe, from the API. `avatarUrl` is the face to show
 * for this vibe: their in-the-moment selfie, else their vibe selfie, else
 * their profile photo (`profileAvatarUrl`).
 */
export function mapViberFromApi(viber) {
    const profileAvatarUrl = viber.avatar_url ?? null;

    return {
        id: viber.id,
        name: viber.name,
        username: viber.username,
        avatarUrl: viber.face_url ?? profileAvatarUrl,
        profileAvatarUrl,
        inTheMoment: Boolean(viber.in_the_moment),
        vibe: viber.vibe,
        vibedAt: viber.vibed_at ?? null
    };
}

/** Your vibe selfies from the API, as { [vibe]: photo URL }. */
export function mapVibeSelfiesFromApi(selfies = []) {
    return Object.fromEntries(
        selfies
            .filter((selfie) => getVibe(selfie.vibe) && !getVibe(selfie.vibe).extra && selfie.photo_url)
            .map((selfie) => [selfie.vibe, selfie.photo_url])
    );
}

/**
 * A person's face after they change the selfie for `vibe` (null when it
 * was removed): reactions with that vibe show the new selfie, or their
 * profile photo. In-the-moment reactions keep their own photo.
 */
export function withVibeSelfie(viber, userId, vibe, selfieUrl) {
    if (String(viber.id) !== String(userId) || viber.vibe !== vibe || viber.inTheMoment) {
        return viber;
    }

    return { ...viber, avatarUrl: selfieUrl ?? viber.profileAvatarUrl ?? null };
}

/** An Echo's vibe details, from an Echo or a set/remove vibe response. */
export function mapVibeSummaryFromApi(summary) {
    return {
        vibeCount: Number(summary?.vibe_count ?? 0),
        viewerVibe: summary?.viewer_vibe ?? null,
        vibeCounts: { ...(summary?.vibe_counts ?? {}) },
        recentVibers: (summary?.recent_vibers ?? []).map(mapViberFromApi)
    };
}

/**
 * The vibes an Echo got, most chosen first (ties in tray order), as
 * [{ vibe, count }], for the list's tabs. Unknown vibes are left out.
 */
export function getVibeTabs(vibeCounts = {}) {
    return Object.entries(vibeCounts)
        .map(([id, count]) => ({ vibe: getVibe(id), count: Number(count) || 0 }))
        .filter(({ vibe, count }) => vibe && count > 0)
        .sort((a, b) => b.count - a.count || ORDER.get(a.vibe.id) - ORDER.get(b.vibe.id));
}

/**
 * The lead of the summary line: { emoji, text }. One kind of vibe is named
 * ("🥰 Love it"); a clear favourite is "Mostly" it ("😂 Mostly Dying");
 * a tie at the top shows the tied vibes' emoji with "Mixed vibes".
 * Null without vibes.
 */
export function describeVibeLead(vibeCounts = {}) {
    const tabs = getVibeTabs(vibeCounts);

    if (tabs.length === 0) {
        return null;
    }

    const [top, second] = tabs;

    if (!second) {
        return { emoji: top.vibe.emoji, text: top.vibe.label };
    }

    if (top.count > second.count) {
        return { emoji: top.vibe.emoji, text: `Mostly ${top.vibe.label}` };
    }

    const tied = tabs.filter((tab) => tab.count === top.count).slice(0, 3);

    return { emoji: tied.map((tab) => tab.vibe.emoji).join(""), text: "Mixed vibes" };
}

const isViewer = (viber, viewerId) =>
    viewerId !== null && viewerId !== undefined && String(viber.id) === String(viewerId);

/**
 * Who gave the vibes, as parts ({ text, strong }) so names can be
 * emphasised: "Ana", "Ana and Ben", "Ana, Ben and Cy", or
 * "Ana, Ben and 3 others". The viewer is "you". [] without vibes.
 */
export function describeVibers(recentVibers = [], vibeCount = 0, viewerId = null) {
    const count = Math.max(Number(vibeCount) || 0, recentVibers.length);
    const names = recentVibers.map((viber) => (isViewer(viber, viewerId) ? "you" : viber.name));

    if (count === 0 || names.length === 0) {
        return [];
    }

    const strong = (text) => ({ text, strong: true });
    const plain = (text) => ({ text, strong: false });

    if (count === 1) {
        return [strong(names[0])];
    }

    if (count === 2 && names[1]) {
        return [strong(names[0]), plain(" and "), strong(names[1])];
    }

    if (count === 3 && names[2]) {
        return [strong(names[0]), plain(", "), strong(names[1]), plain(" and "), strong(names[2])];
    }

    const others = count - Math.min(2, names.length);
    const named = names.slice(0, 2).flatMap((name, index) => (index === 0 ? [strong(name)] : [plain(", "), strong(name)]));

    return [...named, plain(" and "), strong(`${others} ${others === 1 ? "other" : "others"}`)];
}

/**
 * Who gave the vibes in a few characters, for a narrow row: the newest
 * person and how many more, { name: "Ana", more: 3 } (shown "Ana and 3 others"), or
 * null without vibes. The viewer is "you".
 */
export function describeVibersShort(recentVibers = [], vibeCount = 0, viewerId = null) {
    const count = Math.max(Number(vibeCount) || 0, recentVibers.length);
    const first = recentVibers[0];

    if (count === 0 || !first) {
        return null;
    }

    return { name: isViewer(first, viewerId) ? "you" : first.name, more: count - 1 };
}

/**
 * The whole summary line, e.g. "😂 Mostly Dying · Ana, Ben and 3 others":
 * { lead, people, text }, or null without vibes. The words carry the
 * meaning, so it never relies on colour.
 */
export function describeVibeSummary({ vibeCounts, recentVibers, vibeCount } = {}, viewerId = null) {
    const lead = describeVibeLead(vibeCounts);
    const people = describeVibers(recentVibers, vibeCount, viewerId);

    if (!lead || people.length === 0) {
        return null;
    }

    return {
        lead,
        people,
        text: `${lead.emoji} ${lead.text} · ${people.map((part) => part.text).join("")}`
    };
}

// The aura blends at most this many colours; more would turn to mud.
const AURA_COLOURS = 5;

/**
 * An Echo's aura colours: its vibes' colours, most chosen first (ties in
 * tray order), each with its share of the vibes, as [{ color, share }].
 * Only the top 5 are kept, and their shares add up to 1. [] without
 * vibes.
 */
export function getAuraColors(vibeCounts = {}) {
    const top = getVibeTabs(vibeCounts).slice(0, AURA_COLOURS);
    const total = top.reduce((sum, tab) => sum + tab.count, 0);

    return top.map((tab) => ({ color: tab.vibe.color, share: tab.count / total }));
}

const percent = (value) => `${Number((value * 100).toFixed(2))}%`;

/**
 * The aura's colours as CSS gradient stops, left to right: each colour
 * takes a stretch as wide as its share and fades into the next, and the
 * last fades back into the first, so the strip can repeat without a seam
 * as it drifts. Null without colours.
 */
export function getAuraStops(colors = []) {
    if (colors.length === 0) {
        return null;
    }

    if (colors.length === 1) {
        return `${colors[0].color}, ${colors[0].color}`;
    }

    // Each colour sits at the middle of its stretch, measured from the
    // first colour's middle.
    const middles = [];
    let start = 0;

    for (const { share } of colors) {
        middles.push(start + share / 2);
        start += share;
    }

    const stops = colors.map(({ color }, index) => `${color} ${percent(middles[index] - middles[0])}`);

    return `${stops.join(", ")}, ${colors[0].color} 100%`;
}

/**
 * How big the aura is, from the number of vibes: { opacity, reach }, where
 * reach is how far up the frame the glow rises (a fraction of its height).
 * One vibe is a soft, low hint (0.4, 0.25); 10 or more glow strongly and
 * high (0.9, 0.65): a bigger crowd, a bigger aura. Null without vibes.
 */
export function getAuraStrength(vibeCount = 0) {
    const count = Math.max(0, Math.floor(Number(vibeCount) || 0));

    if (count === 0) {
        return null;
    }

    const level = (Math.min(count, 10) - 1) / 9;
    const round = (value) => Number(value.toFixed(3));

    return { opacity: round(0.4 + level * 0.5), reach: round(0.25 + level * 0.4) };
}

// Where the backdrop's glows sit on the page, most chosen colour first.
const BACKDROP_SPOTS = ["15% 12%", "90% 28%", "10% 55%", "85% 75%", "45% 95%"];

const withAlpha = (color, alpha) => `${color}${Math.round(alpha * 255).toString(16).padStart(2, "0")}`;

/**
 * A page backdrop in an Echo's vibe colours: soft glows spread over the
 * page, as a CSS background. With no vibes it glows faintly in the
 * fallback colour (their mood's), and with neither it is null. More
 * vibes glow brighter, as the aura does.
 */
export function getAuraBackdrop(vibeCounts = {}, vibeCount = 0, fallbackColor = null) {
    const vibeColors = getAuraColors(vibeCounts).map(({ color }) => color);
    const strength = getAuraStrength(vibeCount);
    const colors = vibeColors.length > 0 && strength ? vibeColors : fallbackColor ? [fallbackColor] : [];

    if (colors.length === 0) {
        return null;
    }

    const alpha = strength && vibeColors.length > 0 ? 0.12 + strength.opacity * 0.2 : 0.12;
    // One colour still fills the page: it takes the first two spots.
    const spots = colors.length === 1 ? [colors[0], colors[0]] : colors;

    return spots
        .map((color, index) => `radial-gradient(55% 40% at ${BACKDROP_SPOTS[index]}, ${withAlpha(color, alpha)}, transparent 75%)`)
        .join(", ");
}

/** Whether an Echo glows: it isn't locked and has vibes. */
export function hasVibeAura(memory) {
    return Boolean(memory && !memory.locked && getAuraColors(memory.vibeCounts).length > 0 && Number(memory.vibeCount) > 0);
}
