import { Link } from "react-router-dom";
import { FiMusic } from "react-icons/fi";

import VibeAura from "../memory/VibeAura";
import {
    describePartOfDay,
    describeTopVibe,
    formatDayMonth,
    formatMonthName,
    percentOf,
    splitMood
} from "../../utils/recap";
import { formatMood } from "../../utils/moods";
import { pluralize } from "../../utils/stats";
import { getVibeTabs } from "../../utils/vibes";

const PART_OF_DAY_EMOJI = {
    morning: "🌅",
    afternoon: "☀️",
    evening: "🌆",
    night: "🌙"
};

function Eyebrow({ children }) {
    return (
        <p className="text-sm font-medium uppercase tracking-[0.2em] text-purple-300">
            {children}
        </p>
    );
}

function Headline({ children, className = "" }) {
    return (
        <h2 className={`mt-4 text-3xl font-bold leading-tight text-white sm:text-4xl ${className}`}>
            {children}
        </h2>
    );
}

function Supporting({ children }) {
    return <p className="mt-3 text-base text-zinc-300">{children}</p>;
}

// On short screens (under 900px tall) pictures shrink, so a card still
// fits above the buttons.
function Artwork({ url, label, size = "h-56 w-56 [@media(max-height:900px)]:h-40 [@media(max-height:900px)]:w-40" }) {
    if (!url) {
        return (
            <div className={`${size} flex items-center justify-center rounded-3xl bg-white/5 text-5xl text-zinc-500`}>
                <FiMusic aria-hidden="true" />
            </div>
        );
    }

    // Not draggable, so a swipe that starts on the picture still swipes.
    return (
        <img
            src={url}
            alt={label}
            draggable={false}
            className={`${size} rounded-3xl object-cover shadow-2xl shadow-purple-950/50`}
        />
    );
}

function SongBlock({ title, artist, albumArtUrl }) {
    return (
        <div className="mt-8 flex flex-col items-center">
            <Artwork url={albumArtUrl} label={`Album art for ${title}`} />
            <p className="mt-6 text-2xl font-bold text-white">{title}</p>
            {artist && <p className="mt-1 text-zinc-300">{artist}</p>}
        </div>
    );
}

function BigNumber({ value, label }) {
    return (
        <div>
            <p className="text-5xl font-bold text-white">{value}</p>
            <p className="mt-1 text-sm text-zinc-400">{label}</p>
        </div>
    );
}

/** The content of one Sound Journey card; see buildRecapCards. */
function RecapCard({ card, onClose, onRestart }) {
    switch (card.id) {
        case "intro":
            return (
                <>
                    <Eyebrow>Echo</Eyebrow>
                    <Headline className="text-4xl sm:text-5xl">
                        Your {card.year}{" "}
                        <span className="bg-linear-to-r from-purple-400 to-pink-400 bg-clip-text text-transparent">
                            Sound Journey
                        </span>
                    </Headline>
                    <Supporting>
                        {card.isComplete
                            ? "Here's how your year sounded."
                            : "Your year so far, as it sounded."}
                    </Supporting>
                    <p className="mt-10 text-sm text-zinc-500">Tap, swipe or use the arrow keys</p>
                </>
            );

        case "numbers":
            return (
                <>
                    <Eyebrow>Your year in numbers</Eyebrow>
                    <div className="mt-10 space-y-8">
                        <BigNumber value={card.memories} label={card.memories === 1 ? "Echo" : "Echoes"} />
                        <BigNumber value={card.cyclesPosted} label={card.cyclesPosted === 1 ? "day you posted" : "days you posted"} />
                        <BigNumber value={card.longestStreak} label="longest streak 🔥" />
                    </div>
                </>
            );

        case "first-song":
            return (
                <>
                    <Eyebrow>It started with</Eyebrow>
                    <SongBlock {...card.memory} />
                    <Supporting>
                        Your first Echo, on {formatDayMonth(card.memory.createdAt)}
                        {card.memory.mood ? ` · ${formatMood(card.memory.mood)}` : ""}
                    </Supporting>
                </>
            );

        case "top-artist":
            return (
                <>
                    <Eyebrow>Your top artist</Eyebrow>
                    <Headline className="text-4xl sm:text-5xl">{card.artist.artist}</Headline>
                    <Supporting>
                        In {card.artist.count} of your {pluralize(card.memories, "Echo", "Echoes")}
                    </Supporting>
                </>
            );

        case "top-song":
            return (
                <>
                    <Eyebrow>Your song of the year</Eyebrow>
                    <SongBlock {...card.song} />
                    <Supporting>{pluralize(card.song.count, "Echo", "Echoes")}</Supporting>
                </>
            );

        case "moods":
            return (
                <>
                    <Eyebrow>How your year felt</Eyebrow>
                    <Headline>Your mood, month by month</Headline>
                    <ol className="mx-auto mt-10 grid max-w-sm grid-cols-6 gap-x-2 gap-y-5">
                        {card.months.map(({ month, mood }) => {
                            const { emoji, name } = splitMood(mood);

                            return (
                                <li
                                    key={month}
                                    className="flex flex-col items-center"
                                    aria-label={`${formatMonthName(month)}: ${mood ? name : "no mood"}`}
                                >
                                    <span
                                        className="flex h-11 w-11 items-center justify-center rounded-full bg-white/5 text-2xl"
                                        title={mood ?? undefined}
                                        aria-hidden="true"
                                    >
                                        {mood ? (emoji ?? name.charAt(0)) : <span className="h-1.5 w-1.5 rounded-full bg-zinc-600" />}
                                    </span>
                                    <span className="mt-1.5 text-xs text-zinc-400" aria-hidden="true">
                                        {formatMonthName(month, { initial: true })}
                                    </span>
                                </li>
                            );
                        })}
                    </ol>
                    <p className="mt-6 text-xs text-zinc-500">Each month's most common mood</p>
                </>
            );

        case "part-of-day": {
            const { title, hours } = describePartOfDay(card.part);

            return (
                <>
                    <Eyebrow>When you post</Eyebrow>
                    <p className="mt-8 text-7xl" aria-hidden="true">{PART_OF_DAY_EMOJI[card.part]}</p>
                    <Headline>{title}</Headline>
                    <Supporting>
                        {percentOf(card.count, card.memories)}% of your memories were posted between {hours.replace("–", " and ")}
                    </Supporting>
                </>
            );
        }

        case "biggest-aura": {
            const { memory } = card;
            const picture = memory.imageUrl || memory.albumArtUrl;
            const topVibes = getVibeTabs(memory.vibeCounts).slice(0, 3);

            return (
                <>
                    <Eyebrow>Your Echo with the biggest aura</Eyebrow>
                    <div className="mt-8 flex justify-center">
                        {/* Glowing with the vibes it got, as in the Feed */}
                        <VibeAura memory={{ vibeCount: memory.vibes, vibeCounts: memory.vibeCounts }}>
                            <Artwork
                                url={picture}
                                label={memory.imageUrl ? "Your Echo with the biggest aura" : `Album art for ${memory.title ?? "the song"}`}
                                size="h-64 w-64 [@media(max-height:900px)]:h-44 [@media(max-height:900px)]:w-44"
                            />
                        </VibeAura>
                    </div>
                    {memory.title && (
                        <p className="mt-6 text-xl font-bold text-white">
                            {memory.title}
                            {memory.artist && <span className="font-normal text-zinc-300"> · {memory.artist}</span>}
                        </p>
                    )}
                    <Supporting>
                        {topVibes.length > 0 && (
                            <>
                                <span aria-hidden="true">{topVibes.map(({ vibe }) => vibe.emoji).join(" ")} </span>
                                <span className="sr-only">
                                    {topVibes.map(({ vibe, count }) => `${count} ${vibe.label}`).join(", ")}.{" "}
                                </span>
                            </>
                        )}
                        {pluralize(memory.vibes, "vibe")} · {formatDayMonth(memory.createdAt)}
                    </Supporting>
                    <Link
                        to={`/memory/${memory.id}`}
                        className="pointer-events-auto mt-6 inline-block rounded-full border border-white/15 bg-white/5 px-5 py-2 text-sm text-white transition hover:border-purple-400"
                    >
                        Open Echo
                    </Link>
                </>
            );
        }

        case "top-vibe": {
            const described = describeTopVibe(card);

            return (
                <>
                    <Eyebrow>The vibe your friends gave you most</Eyebrow>
                    <p className="mt-8 text-8xl leading-none" aria-hidden="true">{described.vibe.emoji}</p>
                    <Headline>{described.vibe.label}</Headline>
                    <Supporting>{described.text}</Supporting>
                </>
            );
        }

        case "closing":
            return (
                <>
                    <Eyebrow>{card.isComplete ? `That was your ${card.year}` : `Your ${card.year}, so far`}</Eyebrow>
                    {card.lastMemory ? (
                        <>
                            <Headline>Your latest song</Headline>
                            <p className="mt-4 text-xl text-white">
                                {card.lastMemory.title}
                                {card.lastMemory.artist && <span className="text-zinc-300"> · {card.lastMemory.artist}</span>}
                            </p>
                        </>
                    ) : (
                        <Headline>Thanks for sharing your year</Headline>
                    )}
                    <p className="mt-8 text-sm text-zinc-400">
                        {pluralize(card.totals.memories, "Echo", "Echoes")} · {pluralize(card.totals.cyclesPosted, "day")} · longest streak {card.longestStreak}
                    </p>
                    <div className="pointer-events-auto mt-10 flex flex-wrap justify-center gap-3">
                        <button
                            type="button"
                            onClick={onRestart}
                            className="rounded-full border border-white/15 bg-white/5 px-5 py-2 text-sm text-white transition hover:border-purple-400"
                        >
                            Watch again
                        </button>
                        <button
                            type="button"
                            onClick={onClose}
                            className="rounded-full bg-linear-to-r from-purple-500 to-pink-500 px-5 py-2 text-sm font-medium text-white transition hover:opacity-90"
                        >
                            Back to Profile
                        </button>
                    </div>
                </>
            );

        default:
            return null;
    }
}

export default RecapCard;
