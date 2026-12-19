import { useState } from "react";
import { useDispatch } from "react-redux";
import { Link } from "react-router-dom";
import { FiCheck, FiClock, FiPlus, FiUserPlus } from "react-icons/fi";

import UserAvatar from "../friends/UserAvatar";
import useImage from "../../hooks/useImage";
import { useFriendSuggestions } from "../../hooks/useFriendSuggestions";
import { sendFriendRequest } from "../../store/slices/friendsSlice";
import { getMood, getMoodColor } from "../../utils/moods";
import { FEW_FRIENDS, WEEK, getFriendsToday, getStreakHint } from "../../utils/todayPanel";

// At most this many friends are listed; the rest are behind a link.
const MAX_FRIENDS = 8;
const FALLBACK_COLOR = "#A855F7";

const CARD = "rounded-3xl border border-white/10 bg-[#15151D] p-5";
const LABEL = "text-xs font-semibold uppercase tracking-[0.08em] text-zinc-400";

// The user's Echo today as a small tilted print, or an empty dashed one
// waiting for it.
function MiniPrint({ memory }) {
    const { imageUrl } = useImage(memory?.image);

    if (!memory) {
        return (
            <Link
                to="/create"
                className="flex aspect-3/4 w-18 shrink-0 -rotate-3 items-center justify-center rounded-[3px] border-2 border-dashed border-white/25 text-xl text-white/60 transition hover:rotate-0 hover:border-purple-300 hover:text-white"
                aria-label="Create your Echo"
            >
                <FiPlus aria-hidden="true" />
            </Link>
        );
    }

    const mood = getMood(memory.mood);

    return (
        <Link
            to={`/memory/${memory.id}`}
            className="relative block w-18 shrink-0 -rotate-3 rounded-[3px] bg-[#FFFFFD] p-1 pb-3 shadow-[0_8px_18px_rgba(0,0,0,0.45)] transition hover:rotate-0"
            aria-label="Open your Echo"
        >
            <span className="block aspect-3/4 overflow-hidden rounded-[2px] bg-zinc-800">
                {imageUrl && <img src={imageUrl} alt="" className="h-full w-full object-cover" />}
            </span>
            {mood.emoji && (
                <span className="absolute -bottom-2 -right-2 flex h-7 w-7 items-center justify-center rounded-full bg-[#15151D] text-sm shadow-md" aria-hidden="true">
                    {mood.emoji}
                </span>
            )}
        </Link>
    );
}

// The streak as a big number and a bar of the week's seven days.
function Streak({ streak, posted }) {
    const filled = Math.min(streak, WEEK);

    return (
        <div className="mt-5 border-t border-white/10 pt-4">
            <div className="flex items-baseline gap-2">
                <span className="text-2xl font-bold text-white">
                    <span aria-hidden="true">🔥 </span>{streak}
                </span>
                <span className="text-sm text-zinc-300">day streak</span>
            </div>
            <div className="mt-3 grid grid-cols-7 gap-1.5" aria-hidden="true">
                {Array.from({ length: WEEK }, (_, index) => (
                    <span
                        key={index}
                        className={`h-1.5 rounded-full ${index < filled ? "bg-linear-to-r from-amber-400 to-orange-500" : "bg-white/10"}`}
                    />
                ))}
            </div>
            <p className="mt-2 text-xs text-zinc-400">{getStreakHint(streak, posted)}</p>
        </div>
    );
}

function TodayCard({ user, posted, ownMemory }) {
    const streak = Number(user?.streak) || 0;
    const color = getMoodColor(ownMemory?.mood) ?? FALLBACK_COLOR;
    const mood = getMood(ownMemory?.mood);
    const song = ownMemory?.song?.title ? ownMemory.song : null;

    return (
        <section
            className={`${CARD} relative overflow-hidden`}
            style={{ backgroundImage: `radial-gradient(120% 90% at 0% 0%, ${color}${posted ? "33" : "26"}, transparent 65%), radial-gradient(90% 80% at 100% 100%, #EC48991a, transparent 70%)` }}
            aria-labelledby="today-title"
        >
            <h2 id="today-title" className={LABEL}>Today</h2>

            <div className="mt-4 flex items-center gap-4">
                <MiniPrint memory={posted ? ownMemory : null} />

                <div className="min-w-0">
                    {posted ? (
                        <>
                            <p className="flex items-center gap-2 font-semibold text-white">
                                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-400/20 text-xs text-emerald-300">
                                    <FiCheck aria-hidden="true" />
                                </span>
                                You posted today
                            </p>
                            {mood.name && (
                                <p className="mt-1.5 truncate text-sm font-medium" style={{ color }}>
                                    Feeling {mood.name.toLowerCase()}
                                </p>
                            )}
                            {song && (
                                <p className="truncate text-sm text-zinc-400">
                                    <span aria-hidden="true">♪ </span>{song.title}
                                </p>
                            )}
                        </>
                    ) : (
                        <>
                            <p className="font-semibold text-white">Your Echo goes here</p>
                            <p className="mt-1 text-sm text-zinc-400">
                                Your friends' Echoes unlock once you share yours.
                            </p>
                        </>
                    )}
                </div>
            </div>

            {!posted && (
                <Link
                    to="/create"
                    className="mt-4 flex items-center justify-center gap-2 rounded-full bg-linear-to-r from-purple-500 to-pink-500 px-5 py-2.5 text-sm font-medium text-white transition hover:scale-[1.02] focus:outline-none focus:ring-2 focus:ring-purple-500 focus:ring-offset-2 focus:ring-offset-[#15151D]"
                >
                    <FiPlus aria-hidden="true" />
                    Create your Echo
                </Link>
            )}

            <Streak streak={streak} posted={posted} />
        </section>
    );
}

function FriendRow({ friend, posted, mood }) {
    const emoji = posted ? getMood(mood).emoji : null;

    return (
        <li>
            <Link
                to={`/u/${encodeURIComponent(friend.username)}`}
                className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-1.5 transition hover:bg-white/5"
            >
                <UserAvatar
                    user={friend}
                    size="xs"
                    className={posted ? "ring-2 ring-purple-400 ring-offset-2 ring-offset-[#15151D]" : "opacity-50"}
                />
                <span className={`min-w-0 flex-1 truncate text-sm font-medium ${posted ? "text-white" : "text-zinc-400"}`}>
                    {friend.name}
                </span>
                {posted ? (
                    <span className="shrink-0 text-xs text-emerald-300">
                        {emoji && <span aria-hidden="true">{emoji} </span>}Posted
                    </span>
                ) : (
                    <span className="shrink-0 text-xs text-zinc-500">Not yet</span>
                )}
            </Link>
        </li>
    );
}

// One person the user may know, with Add. After Add it says Requested;
// someone who had already asked the user becomes a friend right away.
function SuggestionRow({ person }) {
    const dispatch = useDispatch();
    const [state, setState] = useState("idle");

    const add = async () => {
        setState("sending");

        try {
            const result = await dispatch(sendFriendRequest({ userId: person.id })).unwrap();
            setState(result.status === "friends" ? "friends" : "sent");
        } catch {
            setState("failed");
        }
    };

    const detail = person.mutualFriends > 0
        ? `${person.mutualFriends} mutual ${person.mutualFriends === 1 ? "friend" : "friends"}`
        : `@${person.username}`;

    return (
        <li className="flex items-center gap-3 py-1.5">
            <Link to={`/u/${encodeURIComponent(person.username)}`} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl transition hover:opacity-80">
                <UserAvatar user={person} size="xs" />
                <span className="min-w-0 leading-tight">
                    <span className="block truncate text-sm font-medium text-white">{person.name}</span>
                    <span className="block truncate text-xs text-zinc-500">{detail}</span>
                </span>
            </Link>

            {state === "sent" || state === "friends" ? (
                <span className="flex shrink-0 items-center gap-1 text-xs text-zinc-400">
                    {state === "sent" ? <><FiClock aria-hidden="true" /> Requested</> : <><FiCheck aria-hidden="true" /> Friends</>}
                </span>
            ) : (
                <button
                    type="button"
                    onClick={add}
                    disabled={state === "sending"}
                    className="flex shrink-0 items-center gap-1.5 rounded-full border border-purple-400/40 bg-purple-500/10 px-3 py-1.5 text-xs font-medium text-purple-200 transition hover:border-purple-300 hover:bg-purple-500/20 hover:text-white disabled:opacity-50"
                    aria-label={`Add ${person.name} as a friend`}
                >
                    <FiUserPlus aria-hidden="true" />
                    {state === "sending" ? "Adding..." : state === "failed" ? "Try again" : "Add"}
                </button>
            )}
        </li>
    );
}

/**
 * The Today panel beside the Feed on a computer: the user's Echo today
 * (or a spot for it), their streak, which friends have posted, and, for
 * users with few friends, people they may know. It never says when the
 * cycle ends: that is when the next Echo comes.
 */
function TodayPanel({ user, posted, friends, friendsStatus, memories }) {
    // Once loaded, the friends stay shown while they reload (after Add,
    // for one), so the sections don't vanish and lose their state.
    const [friendsLoaded, setFriendsLoaded] = useState(false);

    if (!friendsLoaded && friendsStatus === "succeeded") {
        setFriendsLoaded(true);
    }

    const friendsToday = getFriendsToday(friends, memories);
    const postedCount = friendsToday.filter((entry) => entry.posted).length;
    const shown = friendsToday.slice(0, MAX_FRIENDS);
    const hidden = friendsToday.length - shown.length;
    const ownMemory = memories.find((memory) => memory.user?.id === user?.id) ?? null;
    const suggestions = useFriendSuggestions({
        enabled: friendsLoaded && friends.length < FEW_FRIENDS,
        reloadKey: friends.length
    });

    return (
        <div className="flex flex-col gap-4">
            <TodayCard user={user} posted={posted} ownMemory={ownMemory} />

            {friendsLoaded && friendsToday.length > 0 && (
                <section className={CARD} aria-labelledby="friends-today-title">
                    <div className="flex items-baseline justify-between gap-3">
                        <h2 id="friends-today-title" className={LABEL}>Friends today</h2>
                        <span className="text-xs text-zinc-500">
                            {postedCount} of {friendsToday.length} posted
                        </span>
                    </div>

                    <ul className="mt-3 flex flex-col gap-1">
                        {shown.map((entry) => (
                            <FriendRow key={entry.friend.id} {...entry} />
                        ))}
                    </ul>
                    {hidden > 0 && (
                        <Link to="/friends" className="mt-3 inline-block text-sm font-medium text-purple-300 transition hover:text-purple-200">
                            and {hidden} more
                        </Link>
                    )}
                </section>
            )}

            {friendsLoaded && friends.length < FEW_FRIENDS && (
                <section className={CARD} aria-labelledby="suggestions-title">
                    <h2 id="suggestions-title" className={LABEL}>
                        {friends.length === 0 ? "Find your friends" : "People you may know"}
                    </h2>

                    {suggestions.length > 0 ? (
                        <ul className="mt-3 flex flex-col">
                            {suggestions.map((person) => (
                                <SuggestionRow key={person.id} person={person} />
                            ))}
                        </ul>
                    ) : (
                        <p className="mt-3 text-sm text-zinc-400">
                            Echo is better with friends.
                        </p>
                    )}

                    <Link to="/friends?tab=find" className="mt-3 inline-block text-sm font-medium text-purple-300 transition hover:text-purple-200">
                        Search for people
                    </Link>
                </section>
            )}
        </div>
    );
}

export default TodayPanel;
