import { FiMusic, FiPause, FiPlay } from "react-icons/fi";

import RecordDisc from "../recap/RecordDisc";
import SpotifyConnectModal from "../spotify/SpotifyConnectModal";
import SpotifyLink from "../spotify/SpotifyLink";
import useSongPlayback from "../../hooks/useSongPlayback";
import { getMood, getMoodColor } from "../../utils/moods";

/** A colour at some opacity, for tints. */
const tint = (color, alpha) => `${color}${Math.round(alpha * 255).toString(16).padStart(2, "0")}`;

const NEUTRAL = "#A1A1AA";

/** A mood colour darkened into ink that reads on paper. */
function toInk(color) {
    const value = parseInt(color.slice(1, 7), 16);
    const channels = [value >> 16, (value >> 8) & 255, value & 255].map((channel) => Math.round(channel * 0.5));

    return `rgb(${channels.join(", ")})`;
}

const SIZES = {
    md: {
        // Smaller below 400 px, so the words keep room. At every size the
        // record slides out far enough that its mood label clears the cover.
        strip: "gap-2.5 rounded-2xl p-2.5 min-[400px]:gap-3",
        art: "h-11 w-[4.75rem] min-[400px]:h-14 min-[400px]:w-[6.25rem]",
        // Spotify asks for 4 px corners on covers, 8 px on large screens.
        cover: "h-10 w-10 rounded-[4px] min-[400px]:h-14 min-[400px]:w-14",
        coverAt: "top-0.5 min-[400px]:top-0",
        disc: "left-8 top-0 h-11 w-11 min-[400px]:left-12 min-[400px]:top-0.5 min-[400px]:h-[3.25rem] min-[400px]:w-[3.25rem]",
        labelEmoji: "text-[15px] min-[400px]:text-lg",
        lead: "text-xs",
        title: "text-[15px]",
        artist: "text-[13px]",
        play: "h-10 w-10 min-[400px]:h-11 min-[400px]:w-11",
        playIcon: 16
    },
    // The Echo page: the same on phones, larger from the sm breakpoint up.
    lg: {
        strip: "gap-2.5 rounded-2xl p-2.5 min-[400px]:gap-3 sm:gap-4 sm:rounded-[1.375rem] sm:p-3.5",
        art: "h-11 w-[4.75rem] min-[400px]:h-14 min-[400px]:w-[6.25rem] sm:h-[4.75rem] sm:w-[8.375rem]",
        cover: "h-10 w-10 rounded-[4px] min-[400px]:h-14 min-[400px]:w-14 sm:h-[4.75rem] sm:w-[4.75rem] sm:rounded-lg",
        coverAt: "top-0.5 min-[400px]:top-0",
        disc: "left-8 top-0 h-11 w-11 min-[400px]:left-12 min-[400px]:top-0.5 min-[400px]:h-[3.25rem] min-[400px]:w-[3.25rem] sm:left-16 sm:top-[3px] sm:h-[4.375rem] sm:w-[4.375rem]",
        labelEmoji: "text-[15px] min-[400px]:text-lg sm:text-[22px]",
        lead: "text-xs sm:text-[15px]",
        title: "text-[15px] sm:text-2xl",
        artist: "text-[13px] sm:text-base",
        play: "h-10 w-10 min-[400px]:h-11 min-[400px]:w-11 sm:h-[3.25rem] sm:w-[3.25rem]",
        playIcon: 18
    }
};

/**
 * An Echo's mood and song as one piece (issue #61): the song is a record,
 * its cover with the vinyl sliding out, and the record's label is the mood.
 * "Feeling celebrating" names the mood, then the song and artist, with a play
 * button. It glows in the mood's colour and the record spins while the song
 * plays (still with reduced motion). Without a song it shows the mood on a
 * blank record; without a mood, the song in neutral colours; without both,
 * nothing. `onPaper` prints it on an Echo's print: a light panel, dark ink.
 */
function MoodSongStrip({ memory, size = "md", onPaper = false, className = "" }) {
    const mood = getMood(memory?.mood);
    const song = memory?.song?.title ? memory.song : null;
    const playback = useSongPlayback(song);

    if (!mood.name && !song) {
        return null;
    }

    const color = getMoodColor(memory?.mood) ?? NEUTRAL;
    const hasMoodColor = color !== NEUTRAL;
    const sizes = SIZES[size] ?? SIZES.md;

    const recordLabel = (
        <span
            className={`flex h-full w-full items-center justify-center leading-none ${sizes.labelEmoji}`}
            style={{ backgroundColor: mood.name ? color : "#0B0B10" }}
        >
            {/* A soft dark edge, so emoji the colour of their label
                (a yellow face on yellow, a bolt on orange) still read */}
            <span style={{ filter: "drop-shadow(0 0 1.5px rgba(0, 0, 0, 0.55)) drop-shadow(0 1px 1px rgba(0, 0, 0, 0.35))" }}>
                {mood.emoji}
            </span>
        </span>
    );

    return (
        <div
            className={`flex min-w-0 items-center ${sizes.strip} ${className}`}
            style={onPaper ? {
                // Framed as one piece on the paper, tinted by the mood
                background: hasMoodColor
                    ? `linear-gradient(90deg, ${tint(color, 0.3)} 0%, ${tint(color, 0.1)} 60%, rgba(38,38,58,0.03) 100%)`
                    : "rgba(38,38,58,0.05)",
                boxShadow: "inset 0 0 0 1px rgba(38,38,58,0.12)"
            } : {
                background: hasMoodColor
                    ? `radial-gradient(120% 140% at 0% 50%, ${tint(color, 0.26)} 0%, ${tint(color, 0.07)} 50%, rgba(255,255,255,0.03) 100%)`
                    : "rgba(255,255,255,0.04)",
                boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.06)"
            }}
        >
            <span aria-hidden="true" className={`relative shrink-0 ${song ? sizes.art : sizes.cover}`}>
                <span className={`absolute ${song ? sizes.disc : "inset-0"}`}>
                    <RecordDisc
                        label={recordLabel}
                        labelInset="22%"
                        className="echo-spin"
                        data-playing={playback.isPlaying ? "true" : "false"}
                    />
                </span>

                {song && (
                    song.albumArtUrl ? (
                        <img
                            src={song.albumArtUrl}
                            alt=""
                            className={`absolute left-0 object-cover shadow-lg shadow-black/50 ${sizes.coverAt} ${sizes.cover}`}
                        />
                    ) : (
                        <span className={`absolute left-0 flex items-center justify-center bg-zinc-800 text-zinc-400 shadow-lg shadow-black/50 ${sizes.coverAt} ${sizes.cover}`}>
                            <FiMusic size={20} />
                        </span>
                    )
                )}
            </span>

            <div className="min-w-0 flex-1 leading-snug">
                {mood.name && (
                    <p className={`truncate font-semibold ${sizes.lead}`} style={{ color: onPaper && hasMoodColor ? toInk(color) : color }}>
                        {song ? (
                            // On narrow screens the mood alone, so it isn't cut off.
                            <>
                                <span className="min-[400px]:hidden">{mood.name}</span>
                                <span className="hidden min-[400px]:inline">Feeling {mood.name.toLowerCase()}</span>
                            </>
                        ) : "Feeling"}
                    </p>
                )}
                <p className={`line-clamp-2 wrap-break-word font-semibold ${onPaper ? "text-[#26263A]" : "text-white"} ${sizes.title}`}>
                    {song ? song.title : mood.name}
                </p>
                {/* The Spotify logo before the artist, linking to the song,
                    so the title keeps the strip's full width. */}
                {song && (song.artist || song.id) && (
                    <p className={`flex min-w-0 items-center gap-2 ${onPaper ? "text-zinc-500" : "text-zinc-400"} ${sizes.artist}`}>
                        <SpotifyLink trackId={song.id} title={song.title} inline />
                        {song.artist && <span className="truncate">{song.artist}</span>}
                    </p>
                )}
                {playback.error && (
                    <p className="text-xs text-red-400" role="status">
                        {playback.error}
                    </p>
                )}
            </div>

            {playback.canPlay && (
                <button
                    type="button"
                    onClick={playback.toggle}
                    disabled={playback.disabled}
                    aria-label={`${playback.label}: ${song.title}${song.artist ? ` by ${song.artist}` : ""}`}
                    title={playback.title}
                    className={`flex shrink-0 items-center justify-center rounded-full text-zinc-950 transition hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70 disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:transition-none motion-reduce:hover:scale-100 ${sizes.play}`}
                    style={{ backgroundColor: color }}
                >
                    {playback.isLoading ? (
                        <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-zinc-950/30 border-t-zinc-950" />
                    ) : playback.isPlaying ? (
                        <FiPause size={sizes.playIcon} fill="currentColor" aria-hidden="true" />
                    ) : (
                        <FiPlay size={sizes.playIcon} fill="currentColor" className="ml-0.5" aria-hidden="true" />
                    )}
                </button>
            )}

            {/* Clicks in the dialog stay out of the card it sits in. */}
            {song && (
                <span className="contents" onClick={(event) => event.stopPropagation()}>
                    <SpotifyConnectModal {...playback.connectModal} />
                </span>
            )}
        </div>
    );
}

export default MoodSongStrip;
