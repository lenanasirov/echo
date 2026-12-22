import { Link } from "react-router-dom";
import { FiMusic, FiPlus } from "react-icons/fi";

import useSpotifyPlayer from "../spotify/useSpotifyPlayer";
import GenreChips from "./GenreChips";
import ProfileSong from "./ProfileSong";
import ProfileVinyl, { EchoGlow } from "./ProfileVinyl";
import { getMood } from "../../utils/moods";
import { formatJoined, STREAK_GLOW_DAYS } from "../../utils/profile";

// The record's size, shared by the record and its glow.
const RECORD_SIZE = "h-56 w-56 sm:h-64 sm:w-64 md:h-72 md:w-72 lg:h-80 lg:w-80";

// The radius of the gap cut into the card around the record: the
// record's radius plus 8px.
const CUT_RADIUS = "[--cut:120px] sm:[--cut:136px] md:[--cut:152px] lg:[--cut:168px]";

const NUDGE_CLASS = "inline-flex items-center gap-1.5 rounded-full border border-dashed border-white/15 px-3 py-1.5 text-sm text-zinc-400 transition hover:border-purple-400/50 hover:text-white";

/** A link to Edit profile, shown to the owner where a detail is missing. */
function Nudge({ children, className = "" }) {
    return (
        <Link to="/profile/edit" className={`${NUDGE_CLASS} ${className}`}>
            <FiPlus size={14} aria-hidden="true" />
            {children}
        </Link>
    );
}

// The record's centre sits on the card's top edge, so the cut is a circle
// centred there. The glow behind the card shows through it.
const CUT_MASK = {
    WebkitMaskImage: "radial-gradient(circle at 50% 0, transparent var(--cut), #000 calc(var(--cut) + 1px))",
    maskImage: "radial-gradient(circle at 50% 0, transparent var(--cut), #000 calc(var(--cut) + 1px))"
};

/**
 * The top of a profile. The user's record sits above the card, centred
 * and half over its top edge, with a gap cut around it. While the signature
 * song plays, the record turns and a glow in the album art's colours
 * breathes around it, behind the card.
 * The card holds, centred:
 * the name, @username and when they joined; the bio and genres; one row
 * of numbers (the counts, then on your own profile the streak, then
 * their most common mood if given, or a dash with showMood); and the signature song as a compact
 * player. Counts are links or buttons when they have `to` or `onClick`.
 * editable shows "+ Add" links to Edit profile for a missing bio,
 * genres or song.
 *
 * cornerActions sit in the card's top-right corner (under the name line
 * on phones, where the record leaves no room); actions go right under
 * the name line; footer closes the card.
 * counts: [{ label, value, to?, onClick? }]; a missing value shows as a
 * dash.
 */
function ProfileHeader({
    user,
    counts = [],
    showStreak = false,
    showMood = false,
    editable = false,
    joinedAt = null,
    topMood = null,
    cornerActions = null,
    actions = null,
    footer = null
}) {
    const { playerState } = useSpotifyPlayer();
    const song = user.profileSong;
    const currentTrackId = playerState?.track_window?.current_track?.id;
    const isSongPlaying = Boolean(
        song?.id &&
        String(currentTrackId) === String(song.id) &&
        playerState &&
        !playerState.paused
    );

    const streak = Number(user.streak) || 0;
    const joined = formatJoined(joinedAt);
    // "calm" -> 🧘 over "Mostly Calm"
    const { emoji: moodEmoji, name: moodName } = getMood(topMood);
    const stats = [
        ...counts,
        ...(showStreak ? [{
            label: "Day streak",
            // The flame is faded until there's a streak to keep.
            value: (
                <>
                    <span aria-hidden="true" className={streak === 0 ? "opacity-40 grayscale" : ""}>🔥</span>
                    {" "}{streak}
                </>
            ),
            title: "Days in a row with an Echo",
            valueClass: streak >= STREAK_GLOW_DAYS
                ? "text-orange-300 drop-shadow-[0_0_10px_rgba(251,146,60,0.6)]"
                : "text-white"
        }] : []),
        ...(topMood ? [{
            label: moodName ? `Mostly ${moodName}` : "Top mood",
            value: moodEmoji ?? "🎵",
            title: "The mood they pick most"
        }] : showMood ? [{
            label: "Top mood",
            value: null,
            title: "Shows once there are Echoes with a mood"
        }] : [])
    ];
    const genres = user.favoriteGenres ?? [];

    return (
        // The page clips the record's glow at the screen edge.
        <div className="relative flex flex-col items-center pt-2">
            {/* A glow, behind the card, while the song plays */}
            {isSongPlaying && (
                <div className={`absolute left-1/2 top-2 -translate-x-1/2 ${RECORD_SIZE}`}>
                    <EchoGlow albumArtUrl={song?.albumArtUrl} />
                </div>
            )}

            {/* The record, half over the card's top edge */}
            <div className={`relative z-10 -mb-28 sm:-mb-32 md:-mb-36 lg:-mb-40 ${RECORD_SIZE}`}>
                <ProfileVinyl user={user} isPlaying={isSongPlaying} />
            </div>

            <div
                className={`relative w-full rounded-3xl border border-white/10 bg-[#15151D] ${CUT_RADIUS}`}
                style={CUT_MASK}
            >
                <div className="relative flex flex-col items-center px-5 pb-8 pt-34 text-center sm:px-8 sm:pt-38 md:px-10 md:pb-9 md:pt-42 lg:pt-46">
                    <h1 className="max-w-full truncate text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl">
                        {user.name}
                    </h1>

                    <p className="mt-2 max-w-full truncate text-zinc-400">
                        @{user.username}
                        {joined && <span className="text-zinc-500"> · {joined}</span>}
                    </p>

                    {/* Under the name on phones, where the record leaves no
                        room in the card's corners; top-right above. */}
                    {cornerActions && (
                        <div className="mt-4 md:absolute md:right-6 md:top-6 md:z-10 md:mt-0">
                            {cornerActions}
                        </div>
                    )}

                    {actions && (
                        <div className="mt-4 flex w-full max-w-sm flex-col items-center">
                            {actions}
                        </div>
                    )}

                    {user.bio ? (
                        <p className="mt-5 max-w-xl whitespace-pre-line leading-relaxed text-zinc-300">
                            {user.bio}
                        </p>
                    ) : editable && (
                        <Nudge className="mt-5">Add a bio</Nudge>
                    )}

                    {genres.length > 0 ? (
                        <GenreChips
                            genres={genres}
                            className="mt-4 justify-center"
                        />
                    ) : editable && (
                        <Nudge className="mt-3">Pick your genres</Nudge>
                    )}

                    {/* The numbers, in one row: counts, streak and mood */}
                    {stats.length > 0 && (
                        <ul className="mt-6 flex flex-wrap items-stretch justify-center gap-y-2 sm:divide-x sm:divide-white/10">
                            {stats.map((stat) => {
                                const content = (
                                    <>
                                        <span className={`text-2xl font-bold ${stat.valueClass ?? "text-white"}`}>
                                            {stat.value ?? "–"}
                                        </span>
                                        <span className="mt-0.5 text-center text-[11px] uppercase sm:whitespace-nowrap tracking-[0.15em] text-zinc-500 transition group-hover:text-purple-300">
                                            {stat.label}
                                        </span>
                                    </>
                                );
                                const itemClass = "flex min-w-22 flex-col items-center rounded-xl px-4 py-1.5 sm:min-w-28";

                                return (
                                    <li key={stat.label} className="flex min-w-0 basis-1/2 justify-center px-1 sm:basis-auto" title={stat.title}>
                                        {stat.onClick ? (
                                            <button type="button" onClick={stat.onClick} className={`group ${itemClass} transition hover:bg-white/5`}>
                                                {content}
                                            </button>
                                        ) : stat.to ? (
                                            <Link to={stat.to} className={`group ${itemClass} transition hover:bg-white/5`}>
                                                {content}
                                            </Link>
                                        ) : (
                                            <span className={itemClass}>{content}</span>
                                        )}
                                    </li>
                                );
                            })}
                        </ul>
                    )}

                    {/* The signature song: a compact player */}
                    {(song || editable) && (
                        <div className="mt-6 w-full max-w-md">
                            <p className="mb-2 flex items-center justify-center gap-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-pink-300/90">
                                <FiMusic size={12} aria-hidden="true" />
                                {editable ? "Your signature song" : "Signature song"}
                            </p>

                            {song ? (
                                <ProfileSong song={song} className="" />
                            ) : (
                                <Link
                                    to="/profile/edit"
                                    className="flex min-h-16 items-center justify-center gap-2 rounded-2xl border border-dashed border-white/15 p-3 text-sm text-zinc-400 transition hover:border-purple-400/50 hover:text-white"
                                >
                                    <FiPlus size={16} aria-hidden="true" />
                                    Add your signature song
                                </Link>
                            )}
                        </div>
                    )}

                </div>

                {footer && (
                    <div className="relative px-5 py-4 sm:px-8 md:px-12">
                        {footer}
                    </div>
                )}
            </div>
        </div>
    );
}

export default ProfileHeader;
