import { Link } from "react-router-dom";
import { FiArrowRight, FiHeart, FiLock, FiMapPin, FiMessageCircle } from "react-icons/fi";

import ProfileSong from "./ProfileSong";
import formatRelativeTime from "../../utils/formatRelativeTime";
import { getMood } from "../../utils/moods";

// The mood's emoji and label, from its ID or an old saved mood.
function splitMood(mood) {
    const { emoji, name } = getMood(mood);
    return { emoji, label: name || null };
}

/** The picture side: the Echo's photo, or its mood on a soft gradient. */
function EchoPicture({ image, mood, blurred = false }) {
    return (
        <div className="relative aspect-square w-full overflow-hidden rounded-2xl bg-linear-to-br from-purple-500/25 via-[#1C1C26] to-pink-500/20">
            {image && !blurred ? (
                <img src={image} alt="" className="h-full w-full object-cover" />
            ) : (
                <div className="flex h-full w-full items-center justify-center">
                    <span className={`text-7xl ${blurred ? "opacity-40 blur-sm" : ""}`} aria-hidden="true">
                        {mood.emoji ?? "🎵"}
                    </span>
                </div>
            )}

            {blurred && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/30 backdrop-blur-md">
                    <span className="flex h-12 w-12 items-center justify-center rounded-full border border-white/15 bg-black/40 text-white">
                        <FiLock size={20} aria-hidden="true" />
                    </span>
                </div>
            )}
        </div>
    );
}

/**
 * A friend's Echo from today on their profile, laid out as a spread: the
 * photo (or mood) beside the mood, caption, place and song, with likes,
 * comments and a link to the Echo. A locked Echo (you haven't posted
 * today) shows only its mood and time, with a way to post yours.
 */
function TodayEcho({ memory }) {
    const mood = splitMood(memory.mood);
    const postedAt = formatRelativeTime(memory.createdAt);

    if (memory.locked) {
        return (
            <article className="grid gap-6 rounded-3xl border border-white/10 bg-[#15151D] p-4 sm:grid-cols-[minmax(0,15rem)_1fr] sm:items-center sm:p-5">
                <EchoPicture mood={mood} blurred />

                <div className="text-center sm:text-left">
                    <p className="text-sm text-zinc-500">Shared {postedAt}</p>
                    <h3 className="mt-2 text-xl font-semibold text-white">
                        {memory.user.name} shared today&apos;s Echo
                    </h3>
                    <p className="mt-2 text-zinc-400">
                        Share an Echo to unlock your friend&apos;s.
                    </p>
                    <Link
                        to="/create"
                        className="mt-5 inline-flex items-center gap-2 rounded-full bg-linear-to-r from-purple-500 to-pink-500 px-5 py-2.5 text-sm font-medium text-white transition hover:opacity-90"
                    >
                        Create your Echo
                    </Link>
                </div>
            </article>
        );
    }

    return (
        <article className="grid gap-6 rounded-3xl border border-white/10 bg-[#15151D] p-4 sm:grid-cols-[minmax(0,18rem)_1fr] sm:p-5 md:grid-cols-[minmax(0,22rem)_1fr]">
            <EchoPicture image={memory.image} mood={mood} />

            <div className="flex min-w-0 flex-col">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-zinc-500">
                    {mood.emoji && (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/5 px-3 py-1 text-zinc-200">
                            <span aria-hidden="true">{mood.emoji}</span>
                            {mood.label ?? "Mood"}
                        </span>
                    )}
                    <span>{postedAt}</span>
                </div>

                {memory.caption?.trim() && (
                    <p className="mt-4 whitespace-pre-line text-xl leading-relaxed text-white">
                        {memory.caption.trim()}
                    </p>
                )}

                {memory.location && (
                    <p className="mt-3 flex items-center gap-1.5 text-sm text-zinc-400">
                        <FiMapPin size={14} aria-hidden="true" />
                        {memory.location}
                    </p>
                )}

                {memory.song && (
                    <ProfileSong song={memory.song} className="mt-5" />
                )}

                <div className="mt-auto flex items-center gap-5 pt-5 text-sm text-zinc-400">
                    <span className="inline-flex items-center gap-1.5">
                        <FiHeart size={15} aria-hidden="true" className={memory.likedByCurrentUser ? "fill-pink-500 text-pink-500" : ""} />
                        {memory.likes}
                        <span className="sr-only">{memory.likes === 1 ? "like" : "likes"}</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                        <FiMessageCircle size={15} aria-hidden="true" />
                        {memory.commentCount}
                        <span className="sr-only">{memory.commentCount === 1 ? "comment" : "comments"}</span>
                    </span>
                    <Link
                        to={`/memory/${memory.id}`}
                        className="ml-auto inline-flex items-center gap-1.5 font-medium text-purple-300 transition hover:text-white"
                    >
                        Open Echo
                        <FiArrowRight size={15} aria-hidden="true" />
                    </Link>
                </div>
            </div>
        </article>
    );
}

export default TodayEcho;
