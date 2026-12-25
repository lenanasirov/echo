import { useState } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { FiMusic } from "react-icons/fi";
import { FaSpotify } from "react-icons/fa";

import RecapPlaylistButton from "./RecapPlaylistButton";
import { prefetchSwap } from "../../utils/instax/processImage";
import InstaxImage from "../common/InstaxImage";
import SpotifyLink from "../spotify/SpotifyLink";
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
import { formatEchoDay, getEchoTilt } from "../../utils/echoGrid";
import { getPrintCaption } from "../../utils/printCaption";
import { getVibeTabs } from "../../utils/vibes";
import { getSpotifyTrackUrl } from "../../utils/spotifyLinks";

// Where the top vibes sit on the print, like stickers: top left, top
// right, then the right side.
const STICKER_SPOTS = [
    "-left-4 -top-4 -rotate-12",
    "-right-4 -top-3 rotate-[10deg]",
    "-right-5 top-[58%] rotate-6"
];

// With a selfie in the photo's top-left corner (as on the Feed), the
// stickers keep clear of it: top right, then bottom left (so two sit
// across from each other), then the right side.
const STICKER_SPOTS_WITH_SELFIE = [
    "-right-4 -top-3 rotate-[10deg]",
    "-left-4 bottom-[14%] -rotate-12",
    "-right-5 top-[52%] rotate-6"
];

/**
 * The Echo with the biggest aura as a Polaroid: its photo (or album art)
 * on the print, the caption or day handwritten on the bottom edge, and its
 * top vibes stuck on as stickers, each with its count when there's more
 * than one. The print settles in and the stickers pop on one by one;
 * with reduced motion they're simply there. The aura itself is the
 * card's backdrop (see RecapViewer).
 */
function AuraPrint({ memory, vibes }) {
    const reduceMotion = useReducedMotion();
    const written = getPrintCaption(memory.caption) ?? formatEchoDay(memory.createdAt);
    // As on the Feed, a tap on the selfie swaps it with the photo.
    const [isSwapped, setIsSwapped] = useState(false);
    const selfie = memory.imageUrl ? memory.selfieUrl : null;
    const big = isSwapped && selfie ? selfie : memory.imageUrl;
    const small = isSwapped ? memory.imageUrl : selfie;

    return (
        // The container is this box, so the print's cqw sizes follow its
        // width. That width comes from the screen's height: the print is
        // about 1.6 times as tall as it is wide, and the rest of the card
        // (title, the vibes and song line, the button, the header and the
        // arrows) needs about 19rem. On narrow phones the width decides.
        <motion.div
            className="@container relative mx-auto mt-[clamp(1rem,3dvh,2rem)] w-[clamp(7rem,min(calc((100dvh-20rem)/1.6),68vw),17rem)] [@media(max-height:700px)]:w-[clamp(7rem,min(calc((100dvh-22rem)/1.6),68vw),17rem)]"
            initial={reduceMotion ? false : { opacity: 0, y: 24, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
        >
            <div
                style={{ "--tilt": `${getEchoTilt(memory.id)}deg` }}
                className="relative rotate-(--tilt) instax-paper rounded-(--instax-radius) px-(--instax-side) pt-(--instax-top) shadow-[0_18px_45px_rgba(0,0,0,0.55)]"
            >
                <div className="instax-window relative aspect-[46/62] overflow-hidden rounded-[2px] bg-zinc-900">
                    {memory.imageUrl ? (
                        <InstaxImage src={big} alt={isSwapped ? "Selfie" : "Your most loved Echo"} draggable={false} onLoad={() => prefetchSwap(memory.imageUrl, memory.selfieUrl)} className="h-full w-full object-cover" />
                    ) : memory.albumArtUrl ? (
                        // No photo: the album art whole and untouched, as
                        // Spotify asks, on the dark paper.
                        <span className="absolute inset-0 flex items-center justify-center">
                            <img src={memory.albumArtUrl} alt={`Album art for ${memory.title ?? "the song"}`} draggable={false} className="w-3/4 rounded-[4px] shadow-2xl shadow-black/50" />
                        </span>
                    ) : (
                        <span className="flex h-full w-full items-center justify-center text-3xl text-zinc-500">
                            <FiMusic aria-hidden="true" />
                        </span>
                    )}

                    {/* The selfie, top left as on the Feed */}
                    {small && (
                        <button
                            type="button"
                            onClick={(event) => {
                                // A tap on the card would otherwise move to the next one.
                                event.stopPropagation();
                                setIsSwapped((swapped) => !swapped);
                            }}
                            aria-label={isSwapped ? "Show the main photo big" : "Show the selfie big"}
                            aria-pressed={isSwapped}
                            className="pointer-events-auto absolute left-[3cqw] top-[3cqw] w-[26%] cursor-pointer overflow-hidden rounded-[1cqw] bg-zinc-900 shadow-[0_0_0_1.5px_#FFFFFD,0_6px_14px_rgba(0,0,0,0.4)] transition hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 focus-visible:ring-offset-4 focus-visible:ring-offset-black motion-reduce:transition-none motion-reduce:hover:scale-100"
                        >
                            <InstaxImage src={small} size="thumb" alt="" draggable={false} className="block aspect-[3/4] w-full object-cover" />
                        </button>
                    )}
                </div>
                <div className="flex h-(--instax-bottom) items-center justify-center px-[2cqw] text-center">
                    <p dir="auto" className="line-clamp-2 max-w-full wrap-anywhere font-hand text-[min(9cqw,1.7rem)] font-semibold leading-[1.15] text-[#26263A]">
                        {written}
                    </p>
                </div>

                {vibes.map(({ vibe, count }, index) => (
                    <motion.span
                        key={vibe.id}
                        aria-hidden="true"
                        className={`absolute flex size-[max(20cqw,2rem)] items-center justify-center rounded-full bg-[#FFFFFD] text-[max(12cqw,1.15rem)] leading-none shadow-[0_4px_12px_rgba(0,0,0,0.4)] ${(selfie ? STICKER_SPOTS_WITH_SELFIE : STICKER_SPOTS)[index]}`}
                        initial={reduceMotion ? false : { opacity: 0, scale: 0.3 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: 0.45 + index * 0.2, type: "spring", stiffness: 420, damping: 16 }}
                    >
                        {vibe.emoji}
                        {count > 1 && (
                            <span className="absolute -bottom-1 -right-1 flex min-w-[max(9cqw,1.1rem)] items-center justify-center rounded-full bg-purple-500 px-1 text-[max(5.5cqw,0.7rem)] font-semibold leading-[1.6] text-white">
                                {count}
                            </span>
                        )}
                    </motion.span>
                ))}
            </div>
        </motion.div>
    );
}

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
// Smaller on short screens (or zoomed-in pages), so the card fits.
function Artwork({ url, label, size = "size-56 [@media(max-height:900px)]:size-[clamp(5rem,calc(100dvh-28rem),10rem)]" }) {
    if (!url) {
        return (
            <div className={`${size} flex items-center justify-center rounded-[4px] bg-white/5 text-5xl text-zinc-500 sm:rounded-lg`}>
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
            className={`${size} rounded-[4px] object-cover shadow-2xl shadow-purple-950/50 sm:rounded-lg`}
        />
    );
}

// The soundtrack's covers: four in a square, or the one there is.
function CoverCollage({ covers }) {
    const size = "h-56 w-56 [@media(max-height:900px)]:size-[clamp(9rem,calc(100dvh-31.5rem),10rem)]";

    if (covers.length < 4) {
        return (
            <div className="mt-8 flex justify-center">
                <Artwork url={covers[0]} label="" size={size} />
            </div>
        );
    }

    return (
        <div
            aria-hidden="true"
            className={`${size} mx-auto mt-8 grid grid-cols-2 overflow-hidden rounded-[4px] shadow-2xl sm:rounded-lg shadow-purple-950/50`}
        >
            {covers.map((url) => (
                <img key={url} src={url} alt="" draggable={false} className="h-full w-full object-cover" />
            ))}
        </div>
    );
}

/**
 * "Open Spotify" with the Spotify logo, linking to a song or artist on
 * Spotify, as Spotify's attribution rules ask. Nothing without a link.
 */
function OpenSpotify({ href, className = "mt-6" }) {
    if (!href) {
        return null;
    }

    return (
        <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className={`pointer-events-auto inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs font-bold uppercase tracking-wider text-white transition hover:border-[#1ED760] ${className}`}
        >
            <FaSpotify aria-hidden="true" className="h-[21px] w-[21px] text-[#1ED760]" />
            Open Spotify
        </a>
    );
}

/**
 * The top artist: their photo from Spotify, or a cover of their song when
 * there's none, shown whole (Spotify's images may not be cropped, so no
 * circle), with small corners, the Spotify logo and a link to them on
 * Spotify, as Spotify's attribution rules ask.
 */
function TopArtist({ artist, memories }) {
    const picture = artist.imageUrl || artist.albumArtUrl;
    const link = artist.spotifyUrl || getSpotifyTrackUrl(artist.spotifyTrackId);

    return (
        <>
            <Eyebrow>Your top artist</Eyebrow>
            {picture && (
                <div className="mt-8 flex justify-center">
                    <img
                        src={picture}
                        alt={artist.imageUrl ? `Photo of ${artist.artist}` : `Album art for a song by ${artist.artist}`}
                        draggable={false}
                        className="h-[clamp(8rem,calc(100dvh-30rem),14rem)] w-auto max-w-full rounded-[4px] object-contain shadow-2xl shadow-purple-950/50 sm:rounded-lg"
                    />
                </div>
            )}
            <Headline className="text-4xl sm:text-5xl">{artist.artist}</Headline>
            <Supporting>
                In {artist.count} of your {pluralize(memories, "Echo", "Echoes")}
            </Supporting>
            <OpenSpotify href={link} />
        </>
    );
}

// The artist on one line (cut short with "…"), after the Spotify logo
// linking to the song; the logo alone without an artist.
function SongCredit({ trackId, title, artist }) {
    return (
        <p className="mx-auto mt-1 flex max-w-full items-center justify-center gap-2 text-zinc-300" title={artist ?? undefined}>
            <SpotifyLink trackId={trackId} title={title} inline className="pointer-events-auto" />
            {artist && <span className="truncate">{artist}</span>}
        </p>
    );
}

function SongBlock({ title, artist, albumArtUrl, spotifyTrackId }) {
    return (
        <div className="mt-[clamp(1rem,4dvh,2rem)] flex flex-col items-center">
            <Artwork url={albumArtUrl} label={`Album art for ${title}`} />
            <p className="mt-6 line-clamp-2 max-w-full wrap-break-word text-2xl font-bold text-white" title={title}>{title}</p>
            {artist && <p className="mt-1 max-w-full truncate text-zinc-300" title={artist}>{artist}</p>}
            <OpenSpotify href={getSpotifyTrackUrl(spotifyTrackId)} className="mt-4" />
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
            return <TopArtist artist={card.artist} memories={card.memories} />;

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
            const topVibes = getVibeTabs(memory.vibeCounts).slice(0, 3);

            // One stacked layout on every screen: the title, the print as
            // big as the height allows, then the vibes and the song on one
            // line and the button. The backdrop fills the sides.
            return (
                <div className="flex flex-col items-center">
                    <Eyebrow>Your most loved Echo</Eyebrow>
                    <p className="sr-only">
                        {pluralize(memory.vibes, "vibe")}: {topVibes.map(({ vibe, count }) => `${count} ${vibe.label}`).join(", ")}, on your Echo from {formatDayMonth(memory.createdAt)}.
                    </p>
                    <AuraPrint memory={memory} vibes={topVibes} />
                    <p className="mt-[clamp(1.25rem,4dvh,2.25rem)] flex min-w-0 max-w-full flex-wrap items-center justify-center gap-x-3 gap-y-1 text-sm text-zinc-300">
                        <span aria-hidden="true" className="text-lg font-bold text-white">{pluralize(memory.vibes, "vibe")}</span>
                        {memory.title && (
                            // The Spotify logo, linking to the song, in place
                            // of a music note when there's a track ID.
                            <span className="flex min-w-0 max-w-full items-center gap-2">
                                {getSpotifyTrackUrl(memory.spotifyTrackId) ? (
                                    <SpotifyLink trackId={memory.spotifyTrackId} title={memory.title} inline className="pointer-events-auto" />
                                ) : (
                                    <FiMusic aria-hidden="true" className="shrink-0" />
                                )}
                                <span className="truncate" title={memory.artist ? `${memory.title} · ${memory.artist}` : memory.title}>
                                    <span className="font-medium text-white">{memory.title}</span>
                                    {memory.artist && <> · {memory.artist}</>}
                                </span>
                            </span>
                        )}
                    </p>
                    <Link
                        to={`/memory/${memory.id}`}
                        className="pointer-events-auto mt-4 inline-block rounded-full border border-white/20 bg-white/10 px-5 py-2 text-sm text-white backdrop-blur transition hover:border-purple-400"
                    >
                        Open Echo
                    </Link>
                </div>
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

        case "soundtrack":
            return (
                <>
                    <Eyebrow>{card.isComplete ? `Your ${card.year} soundtrack` : `Your ${card.year} soundtrack, so far`}</Eyebrow>
                    <Headline>{card.count === 1 ? "1 song" : `${card.count} songs`}, one playlist</Headline>
                    <CoverCollage covers={card.covers} />
                    <Supporting>Every song you shared, in the order you shared them.</Supporting>
                    <div className="pointer-events-auto mt-8">
                        <RecapPlaylistButton year={card.year} autoSave={card.autoSavePlaylist} />
                    </div>
                </>
            );

        case "closing":
            return (
                <>
                    <Eyebrow>{card.isComplete ? `That was your ${card.year}` : `Your ${card.year}, so far`}</Eyebrow>
                    {card.lastMemory ? (
                        <>
                            <Headline>Your latest song</Headline>
                            {/* Smaller than on the song cards: this card also
                                holds the summary and buttons. */}
                            {/* Spacing and the cover shrink on short screens
                                (or zoomed-in pages), so the buttons stay in view. */}
                            <div className="mt-[clamp(0.75rem,2.5dvh,1.5rem)] flex justify-center">
                                <Artwork
                                    url={card.lastMemory.albumArtUrl}
                                    label={`Album art for ${card.lastMemory.title}`}
                                    size="size-[clamp(4rem,calc(100dvh-33rem),10rem)]"
                                />
                            </div>
                            {/* The title (up to two lines), then the artist on
                                one line after the Spotify logo, which links to
                                the song: no room for a button on this card. */}
                            <p className="mt-[clamp(0.5rem,2dvh,1rem)] line-clamp-2 wrap-break-word text-xl text-white" title={card.lastMemory.title}>
                                {card.lastMemory.title}
                            </p>
                            <SongCredit trackId={card.lastMemory.spotifyTrackId} title={card.lastMemory.title} artist={card.lastMemory.artist} />
                        </>
                    ) : (
                        <Headline>Thanks for sharing your year</Headline>
                    )}
                    <p className="mt-[clamp(1rem,4dvh,2rem)] text-sm text-zinc-400">
                        {pluralize(card.totals.memories, "Echo", "Echoes")} · {pluralize(card.totals.cyclesPosted, "day")} · longest streak {card.longestStreak}
                    </p>
                    <div className="pointer-events-auto mt-[clamp(1rem,5dvh,2.5rem)] flex flex-wrap justify-center gap-3">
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
