import { Link } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { FiChevronRight, FiMusic, FiX } from "react-icons/fi";

import SpotifyLink from "../spotify/SpotifyLink";
import InstaxImage from "../common/InstaxImage";
import { formatEchoDay, getEchoTilt } from "../../utils/echoGrid";
import { getMood } from "../../utils/moods";
import { describeOnThisDay, formatOnThisDayDate } from "../../utils/onThisDay";
import { getPrintCaption } from "../../utils/printCaption";

/**
 * The Echo as a small tilted Polaroid, as in the profile album: its
 * caption handwritten on the bottom edge, or the day without one.
 */
function MiniPrint({ memory, written }) {
    return (
        <span
            aria-hidden="true"
            style={{ "--tilt": `${getEchoTilt(memory.id)}deg` }}
            className="@container block w-24 shrink-0 rotate-(--tilt) max-[400px]:w-20 max-[360px]:w-[4.25rem] instax-paper instax-paper-sm rounded-[2px] shadow-[0_8px_18px_rgba(0,0,0,0.5)] motion-safe:transition motion-safe:duration-300 motion-safe:group-hover:rotate-0"
        >
            <span className="instax-window relative mx-(--instax-side) mt-(--instax-top) block aspect-[46/62] overflow-hidden rounded-[2px] bg-zinc-900">
                {memory.imageUrl ? (
                    <InstaxImage src={memory.imageUrl} size="thumb" alt="" loading="lazy" className="h-full w-full object-cover" />
                ) : memory.albumArtUrl ? (
                    // No photo: the album art, whole and sharp (Spotify
                    // asks that its covers aren't blurred or cropped).
                    <span className="absolute inset-0 flex items-center justify-center bg-linear-to-b from-zinc-800 to-zinc-900">
                        <img src={memory.albumArtUrl} alt="" loading="lazy" className="w-3/4 rounded-[4px]" />
                    </span>
                ) : (
                    <span className="flex h-full w-full items-center justify-center bg-linear-to-br from-purple-500/20 to-pink-500/10 text-zinc-500">
                        <FiMusic />
                    </span>
                )}
            </span>
            <span dir="auto" className="flex h-(--instax-bottom) items-center justify-center px-0.5 text-center font-hand text-sm font-semibold leading-none text-[#26263A]">
                <span className="line-clamp-2 wrap-anywhere">{written}</span>
            </span>
        </span>
    );
}

/**
 * On This Day: one of your own Echoes from today's date in an earlier
 * year (or, until there is one, today's day in an earlier month), as a
 * card that opens it; ✕ hides it until tomorrow. `onThisDay` is what
 * useOnThisDay gives; nothing shows without a result. On phones it sits
 * on the Feed, on a computer in the Today panel.
 */
function OnThisDay({ onThisDay, className = "" }) {
    const reduceMotion = useReducedMotion();
    const memory = onThisDay?.result?.memory ?? null;
    const when = onThisDay?.result ? describeOnThisDay(onThisDay.result) : "";
    const caption = memory ? getPrintCaption(memory.caption) : null;
    const mood = getMood(memory?.mood);
    // The date once: the full date beside a caption, or the day on the
    // print without one.
    const fullDate = caption ? formatOnThisDayDate(memory.createdAt) : "";

    return (
        <AnimatePresence initial={!reduceMotion}>
            {memory && when && (
                <motion.section
                    key={memory.id}
                    aria-label={`On this day: ${when}`}
                    initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reduceMotion ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, y: -8 }}
                    transition={{ duration: 0.3 }}
                    className={`group relative flex items-center gap-4 max-[360px]:gap-3 rounded-3xl border border-white/10 bg-[#15151D] bg-[radial-gradient(90%_100%_at_0%_50%,rgba(168,85,247,0.16),transparent_70%)] p-4 pr-3 transition hover:border-purple-500/40 ${className}`}
                >
                    <MiniPrint memory={memory} written={caption ?? formatEchoDay(memory.createdAt)} />

                    <div className="min-w-0 flex-1 leading-snug">
                        <p className="pr-7 font-hand text-2xl font-semibold leading-tight text-purple-200 max-[400px]:text-xl max-[360px]:pr-6 max-[360px]:text-lg">{when}</p>
                        {fullDate && <p className="mt-1 text-xs text-zinc-400">{fullDate}</p>}
                        {mood.name && (
                            <p className="mt-2 truncate text-sm text-zinc-200">
                                {mood.emoji && <span aria-hidden="true">{mood.emoji} </span>}
                                {mood.name}
                            </p>
                        )}
                        {/* The song, then the Spotify logo (linking to it)
                            before the artist, as on the Echo's song strip. */}
                        {memory.title && (
                            <>
                                <p className="mt-1.5 line-clamp-2 wrap-break-word text-sm font-medium leading-snug text-zinc-100" title={memory.title}>{memory.title}</p>
                                <p className="relative z-10 mt-0.5 flex min-w-0 items-center gap-2 text-sm text-zinc-400">
                                    <SpotifyLink trackId={memory.spotifyTrackId} title={memory.title} inline />
                                    {memory.artist && <span className="truncate" title={memory.artist}>{memory.artist}</span>}
                                </p>
                            </>
                        )}
                    </div>

                    {/* Left off narrow phones: the whole card opens the Echo. */}
                    <FiChevronRight aria-hidden="true" size={20} className="shrink-0 text-zinc-500 transition group-hover:text-white max-[400px]:hidden" />

                    {/* The whole card opens the Echo; the logo and ✕ sit above it. */}
                    <Link
                        to={`/memory/${memory.id}`}
                        aria-label={`Open your Echo from ${when}`}
                        className="absolute inset-0 rounded-3xl focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-400"
                    />

                    <button
                        type="button"
                        onClick={onThisDay.hide}
                        aria-label="Hide until tomorrow"
                        title="Hide until tomorrow"
                        className="absolute right-2 top-2 z-10 flex h-8 w-8 items-center justify-center rounded-full text-zinc-500 transition hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-400"
                    >
                        <FiX aria-hidden="true" />
                    </button>
                </motion.section>
            )}
        </AnimatePresence>
    );
}

export default OnThisDay;
