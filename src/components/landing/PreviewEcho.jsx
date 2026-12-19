import { FiMessageCircle, FiPause, FiPlay } from "react-icons/fi";

import RecordDisc from "../recap/RecordDisc";
import UserAvatar from "../friends/UserAvatar";
import { getMood, getMoodColor } from "../../utils/moods";
import { getVibe } from "../../utils/vibes";

// Static copies of the app's Echo pieces for the home page, which has no
// signed-in user or Spotify player. They follow MemoryCard, MoodSongStrip
// and VibeSummary; change them together. Decorative: each preview is
// described once by its frame.

const tint = (color, alpha) => `${color}${Math.round(alpha * 255).toString(16).padStart(2, "0")}`;

/** A drawn album cover. */
export function PreviewCover({ song, className = "" }) {
    return (
        <span
            className={`block overflow-hidden shadow-lg shadow-black/50 ${className}`}
            style={{ background: song.cover }}
        >
            <span className="block h-full w-full bg-[radial-gradient(circle_at_30%_25%,rgba(255,255,255,0.35),transparent_55%)]" />
        </span>
    );
}

/**
 * The mood and song as one record, like MoodSongStrip's md size. `compact`
 * is its narrow-phone look: the mood's name alone and a smaller button.
 */
export function PreviewMoodStrip({ echo, playing = false, compact = false }) {
    const mood = getMood(echo.mood);
    const color = getMoodColor(echo.mood);

    return (
        <div
            className="flex min-w-0 items-center gap-2.5 rounded-2xl p-2.5"
            style={{
                background: `radial-gradient(120% 140% at 0% 50%, ${tint(color, 0.26)} 0%, ${tint(color, 0.07)} 50%, rgba(255,255,255,0.03) 100%)`,
                boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.06)"
            }}
        >
            <span className="relative h-11 w-[4.75rem] shrink-0">
                <span className="absolute left-8 top-0 h-11 w-11">
                    <RecordDisc
                        labelInset="22%"
                        className="echo-spin"
                        data-playing={playing ? "true" : "false"}
                        label={(
                            <span
                                className="flex h-full w-full items-center justify-center text-[15px] leading-none"
                                style={{ backgroundColor: color }}
                            >
                                <span style={{ filter: "drop-shadow(0 0 1.5px rgba(0, 0, 0, 0.55))" }}>
                                    {mood.emoji}
                                </span>
                            </span>
                        )}
                    />
                </span>
                <PreviewCover song={echo.song} className="absolute left-0 top-0.5 h-10 w-10 rounded-[9px]" />
            </span>

            <span className="min-w-0 flex-1 leading-snug">
                <span className="block truncate text-xs font-semibold" style={{ color }}>
                    {compact ? mood.name : `Feeling ${mood.name.toLowerCase()}`}
                </span>
                <span className={`block truncate font-semibold text-white ${compact ? "text-sm" : "text-[15px]"}`}>
                    {echo.song.title}
                </span>
                <span className={`block truncate text-zinc-400 ${compact ? "text-xs" : "text-[13px]"}`}>
                    {echo.song.artist}
                </span>
            </span>

            <span
                className={`flex shrink-0 items-center justify-center rounded-full text-zinc-950 ${compact ? "h-8 w-8" : "h-10 w-10"}`}
                style={{ backgroundColor: color }}
            >
                {playing ? (
                    <FiPause size={compact ? 13 : 16} fill="currentColor" />
                ) : (
                    <FiPlay size={compact ? 13 : 16} fill="currentColor" className="ml-0.5" />
                )}
            </span>
        </div>
    );
}

/** Who gave vibes, then the comment count, like MemoryActions. */
function PreviewVibes({ echo }) {
    return (
        <span className="flex min-h-9 items-center gap-2 text-sm text-zinc-400">
            <span className="flex shrink-0 items-center pb-0.5 pr-1">
                {echo.vibers.map((viber, index) => {
                    const vibe = getVibe(viber.vibe);

                    return (
                        <span
                            key={viber.name}
                            className={`relative ${index > 0 ? "-ml-2" : ""}`}
                            style={{ zIndex: echo.vibers.length - index }}
                        >
                            <UserAvatar
                                user={viber}
                                size="tab"
                                className="border-2 border-[#15151D]"
                                style={{ boxShadow: `0 0 0 1.5px ${vibe.color}` }}
                            />
                            <span className="absolute -bottom-1 -right-1.5 flex h-[1.125rem] w-[1.125rem] items-center justify-center rounded-full bg-[#15151D] text-xs leading-none">
                                {vibe.emoji}
                            </span>
                        </span>
                    );
                })}
            </span>

            <span className="min-w-0 truncate leading-tight">
                {echo.vibeText.map((part, index) => (
                    <span key={part}>
                        {index > 0 && (index === echo.vibeText.length - 1 ? " and " : ", ")}
                        <span className="font-medium text-zinc-200">{part}</span>
                    </span>
                ))}
            </span>

            <span className="ml-auto flex shrink-0 items-center gap-1.5 font-medium text-zinc-300">
                <FiMessageCircle className="text-[1.3rem]" />
                {echo.commentCount}
            </span>
        </span>
    );
}

/**
 * An Echo as the Feed shows it: who, where and when; the photo; the mood
 * and song; the caption led by the name; vibes and the latest comment.
 * `playing` spins the record (not with reduced motion); `compact` fits it
 * in a phone preview.
 */
export function PreviewEchoCard({ echo, playing = false, compact = false, className = "" }) {
    const pad = compact ? "px-3" : "px-4";

    return (
        <div className={`overflow-hidden rounded-3xl border border-white/10 bg-[#15151D] text-left ${className}`}>
            <div className={`flex min-w-0 items-center gap-3 py-3 ${pad}`}>
                <UserAvatar user={echo.user} size="sm" className="shadow-lg shadow-purple-500/10" />
                <span className="min-w-0 leading-snug">
                    <span className="block truncate font-semibold text-white">{echo.user.name}</span>
                    <span className="block truncate text-sm text-zinc-400">{echo.place} · {echo.time}</span>
                </span>
            </div>

            <img
                src={echo.photo}
                alt=""
                draggable="false"
                className="aspect-[4/3] w-full object-cover"
            />

            <div className={`flex flex-col gap-3 pb-4 pt-3 ${pad}`}>
                <PreviewMoodStrip echo={echo} playing={playing} compact={compact} />

                <p className="text-[15px] leading-relaxed text-zinc-100">
                    <span className="font-semibold text-white">{echo.user.name}</span>{" "}
                    {echo.caption}
                </p>

                <div>
                    <PreviewVibes echo={echo} />
                    {echo.latestComment && (
                        <p className="mt-1.5 truncate text-sm text-zinc-300">
                            <span className="font-semibold text-white">{echo.latestComment.name}</span>{" "}
                            {echo.latestComment.text}
                        </p>
                    )}
                </div>
            </div>
        </div>
    );
}
