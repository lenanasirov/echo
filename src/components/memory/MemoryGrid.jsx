import { FiHeart, FiMessageCircle, FiMusic } from "react-icons/fi";
import { Link } from "react-router-dom";

import useImage from "../../hooks/useImage";
import { describeEcho, formatEchoDay, groupEchoesByMonth } from "../../utils/echoGrid";
import { splitMood } from "../../utils/recap";
import EmptyState from "../common/EmptyState";
import Button from "../common/Button";

const CHIP = "rounded-full bg-black/45 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-md";

function SongArt({ song, className }) {
    return song?.albumArtUrl ? (
        <img src={song.albumArtUrl} alt="" className={`object-cover ${className}`} />
    ) : (
        <span className={`flex items-center justify-center bg-zinc-800 text-zinc-400 ${className}`}>
            <FiMusic aria-hidden="true" />
        </span>
    );
}

/**
 * One Echo as a square tile: its photo (or, without one, its album art),
 * the day and mood on top and the song along the bottom. Likes and
 * comments show on hover.
 */
function EchoTile({ memory }) {
    const { imageUrl } = useImage(memory.image);
    const { emoji } = splitMood(memory.mood);
    const day = formatEchoDay(memory.createdAt);

    return (
        <Link
            to={`/memory/${memory.id}`}
            aria-label={describeEcho(memory)}
            className="group relative block aspect-square overflow-hidden rounded-2xl border border-white/10 bg-[#15151D] outline-none transition hover:border-purple-500/40 focus-visible:ring-2 focus-visible:ring-purple-400"
        >
            {imageUrl ? (
                <img
                    src={imageUrl}
                    alt=""
                    loading="lazy"
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                />
            ) : memory.song?.albumArtUrl ? (
                // No photo: the album art, blurred behind a sharp copy.
                <span className="absolute inset-0 flex items-center justify-center">
                    <img src={memory.song.albumArtUrl} alt="" className="absolute inset-0 h-full w-full scale-125 object-cover opacity-50 blur-2xl" />
                    <img src={memory.song.albumArtUrl} alt="" className="relative w-1/2 rounded-lg shadow-2xl shadow-black/50" />
                </span>
            ) : (
                <span className="flex h-full w-full items-center justify-center bg-linear-to-br from-purple-500/20 to-pink-500/10 text-3xl text-zinc-500">
                    <FiMusic aria-hidden="true" />
                </span>
            )}

            {/* Day and mood */}
            <span className="pointer-events-none absolute inset-x-2 top-2 flex items-start justify-between gap-2 sm:inset-x-3 sm:top-3">
                {day ? <span className={CHIP}>{day}</span> : <span />}
                {emoji && <span className={`${CHIP} px-2 text-sm`}>{emoji}</span>}
            </span>

            {/* Likes and comments, on hover */}
            <span className="pointer-events-none absolute inset-0 hidden items-center justify-center gap-4 bg-black/35 text-sm font-semibold text-white opacity-0 transition group-hover:opacity-100 sm:flex">
                <span className="flex items-center gap-1.5">
                    <FiHeart aria-hidden="true" /> {memory.likes ?? 0}
                </span>
                <span className="flex items-center gap-1.5">
                    <FiMessageCircle aria-hidden="true" /> {memory.commentCount ?? 0}
                </span>
            </span>

            {/* Song */}
            {memory.song?.title && (
                <span className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center gap-2 bg-linear-to-t from-black/85 via-black/50 to-transparent px-2.5 pb-2.5 pt-8 sm:gap-2.5 sm:px-3 sm:pb-3">
                    <SongArt song={memory.song} className="h-8 w-8 shrink-0 rounded-md sm:h-9 sm:w-9" />
                    <span className="min-w-0 text-left">
                        <span className="block truncate text-sm font-semibold text-white">
                            {memory.song.title}
                        </span>
                        {memory.song.artist && (
                            <span className="block truncate text-xs text-zinc-300">
                                {memory.song.artist}
                            </span>
                        )}
                    </span>
                </span>
            )}
        </Link>
    );
}

/** A user's Echoes, by month. */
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
                    <div className="mb-4 flex items-baseline gap-3">
                        <h3 id={`echoes-${group.key}`} className="text-lg font-semibold text-white">
                            {group.label}
                        </h3>
                        <span className="text-sm text-zinc-500">
                            {group.echoes.length} {group.echoes.length === 1 ? "Echo" : "Echoes"}
                        </span>
                        <span aria-hidden="true" className="h-px flex-1 self-center bg-white/10" />
                    </div>

                    <ul className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3">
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
