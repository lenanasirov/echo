import { FiMessageCircle, FiMusic } from "react-icons/fi";
import { Link } from "react-router-dom";

import useImage from "../../hooks/useImage";
import { describeEcho, formatEchoDay, getEchoTilt, groupEchoesByMonth } from "../../utils/echoGrid";
import { getPrintCaption } from "../../utils/printCaption";
import { splitMood } from "../../utils/recap";
import EmptyState from "../common/EmptyState";
import InstaxImage from "../common/InstaxImage";
import Button from "../common/Button";
import VibeCount from "./VibeCount";

/**
 * One Echo as a Polaroid in the album: its photo (or, without one, its
 * album art) in the Instax Mini's 46 × 62 window, the caption handwritten on
 * the deep bottom edge (or the day, when the caption is long or missing),
 * the song under it and the mood as a sticker on the corner. Each leans a
 * little (half as much on phones), always the same way; on hover it
 * straightens and lifts, and shows its vibes and comments on a label.
 */
function EchoTile({ memory }) {
    const { imageUrl } = useImage(memory.image);
    const { emoji } = splitMood(memory.mood);
    const written = getPrintCaption(memory.caption) ?? formatEchoDay(memory.createdAt);
    const tilt = getEchoTilt(memory.id);
    const song = memory.song?.title
        ? [memory.song.title, memory.song.artist].filter(Boolean).join(" · ")
        : null;

    return (
        <Link
            to={`/memory/${memory.id}`}
            aria-label={describeEcho(memory)}
            className="@container group block rounded-[4px] outline-none focus-visible:ring-2 focus-visible:ring-purple-400 focus-visible:ring-offset-4 focus-visible:ring-offset-[#0B0B10]"
        >
            <div
                style={{ "--tilt": `${tilt}deg` }}
                className="relative rotate-(--tilt) max-sm:rotate-[calc(var(--tilt)*0.5)] instax-paper rounded-(--instax-radius) px-(--instax-side) pt-(--instax-top) shadow-[0_8px_20px_rgba(0,0,0,0.45)] motion-safe:transition motion-safe:duration-300 motion-safe:group-hover:-translate-y-1 motion-safe:group-hover:rotate-0 motion-safe:group-hover:shadow-[0_16px_32px_rgba(0,0,0,0.55)]"
            >
                <div className="instax-window relative aspect-[46/62] overflow-hidden rounded-[2px] bg-zinc-900">
                    {imageUrl ? (
                        <InstaxImage src={imageUrl} size="thumb" alt="" loading="lazy" className="h-full w-full object-cover" />
                    ) : memory.song?.albumArtUrl ? (
                        // No photo: the album art, whole and sharp (Spotify
                        // asks that its covers aren't blurred or cropped).
                        <span className="absolute inset-0 flex items-center justify-center bg-linear-to-b from-zinc-800 to-zinc-900">
                            <img src={memory.song.albumArtUrl} alt="" className="w-3/5 rounded-[4px] shadow-2xl shadow-black/50" />
                        </span>
                    ) : (
                        <span className="flex h-full w-full items-center justify-center bg-linear-to-br from-purple-500/20 to-pink-500/10 text-3xl text-zinc-500">
                            <FiMusic aria-hidden="true" />
                        </span>
                    )}

                    {/* Vibes and comments on hover, on a paper label */}
                    <span className="pointer-events-none absolute inset-x-0 bottom-[4cqw] hidden justify-center opacity-0 transition group-hover:opacity-100 motion-safe:translate-y-1 motion-safe:group-hover:translate-y-0 sm:flex">
                        <span className="flex items-center gap-3 rounded-full bg-[#FFFFFD]/95 px-3 py-1.5 text-sm font-semibold text-[#26263A] shadow-[0_4px_12px_rgba(0,0,0,0.35)]">
                            <VibeCount memory={memory} />
                            <span className="flex items-center gap-1.5">
                                <FiMessageCircle aria-hidden="true" className="text-zinc-500" /> {memory.commentCount ?? 0}
                                <span className="sr-only">{memory.commentCount === 1 ? "comment" : "comments"}</span>
                            </span>
                        </span>
                    </span>
                </div>

                {/* The deep bottom edge: the caption or the day, then the song */}
                <div className="flex h-(--instax-bottom) flex-col items-center justify-center gap-[1cqw] px-[2cqw] text-center">
                    {written && (
                        <p dir="auto" className="line-clamp-1 max-w-full wrap-anywhere font-hand text-[min(8cqw,1.6rem)] font-semibold leading-[1.15] text-[#26263A]">
                            {written}
                        </p>
                    )}
                    {song && (
                        <p className="flex max-w-full items-center gap-[1.5cqw] text-[min(5.5cqw,0.8rem)] leading-tight text-zinc-500">
                            <FiMusic aria-hidden="true" className="shrink-0" />
                            <span dir="auto" className="truncate">{song}</span>
                        </p>
                    )}
                </div>

                {/* The mood, as a sticker on the corner */}
                {emoji && (
                    <span
                        aria-hidden="true"
                        style={{ transform: `rotate(${-tilt * 4}deg)` }}
                        className="absolute -right-[3cqw] -top-[3cqw] flex h-[min(15cqw,3rem)] w-[min(15cqw,3rem)] items-center justify-center rounded-full bg-[#FFFFFD] text-[min(8cqw,1.6rem)] shadow-[0_3px_8px_rgba(0,0,0,0.35)]"
                    >
                        {emoji}
                    </span>
                )}
            </div>
        </Link>
    );
}

/** A user's Echoes, by month, as a Polaroid album. */
function MemoryGrid({ memories }) {
    if (memories.length === 0) {
        return (
            <EmptyState
                title="No Echoes yet."
                description="Create your first Echo 🎵"
                action={
                    <Link to="/create">
                        <Button className="mt-6">
                            Create Echo
                        </Button>
                    </Link>
                }
            />
        );
    }

    return (
        <div className="space-y-10">
            {groupEchoesByMonth(memories).map((group) => (
                <section key={group.key} aria-labelledby={`echoes-${group.key}`}>
                    <div className="mb-5 flex items-baseline gap-3 sm:mb-6">
                        <h3 id={`echoes-${group.key}`} className="font-hand text-2xl font-semibold text-white sm:text-3xl">
                            {group.label}
                        </h3>
                        <span className="text-sm text-zinc-500">
                            {group.echoes.length} {group.echoes.length === 1 ? "Echo" : "Echoes"}
                        </span>
                        <span aria-hidden="true" className="h-px flex-1 self-center bg-white/10" />
                    </div>

                    {/* Room between the Polaroids, so their tilts don't meet */}
                    <ul className="grid grid-cols-2 gap-x-4 gap-y-6 px-1 sm:gap-x-8 sm:gap-y-10 md:grid-cols-3">
                        {group.echoes.map((memory) => (
                            <li key={memory.id}>
                                <EchoTile memory={memory} />
                            </li>
                        ))}
                    </ul>
                </section>
            ))}
        </div>
    );
}

export default MemoryGrid;
