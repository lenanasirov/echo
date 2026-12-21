import { Link } from "react-router-dom";
import { FiPlus, FiUserPlus } from "react-icons/fi";
import { useReducedMotion } from "framer-motion";

import UserAvatar from "../friends/UserAvatar";
import { getMood } from "../../utils/moods";
import { FEW_FRIENDS, getFriendsToday } from "../../utils/todayPanel";

const LABEL = "text-xs font-semibold uppercase tracking-[0.08em] text-zinc-400";
const ITEM_BASE = "flex shrink-0 snap-start flex-col items-center gap-1.5 rounded-2xl py-1 text-center focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-400";
const ITEM = `${ITEM_BASE} w-16`;
const NAME = "w-full truncate text-xs";

// An avatar with a gradient ring when its owner has posted, dimmed when
// not, and a small badge in the corner (their mood, or a +).
function Bubble({ user, posted, badge }) {
    return (
        <span className="relative">
            <span className={`block rounded-full p-[2px] ${posted ? "bg-linear-to-tr from-purple-500 to-pink-500" : "bg-white/10"}`}>
                <span className="block rounded-full bg-[#0B0B10] p-[2px]">
                    <UserAvatar user={user} size="md" className={posted ? "" : "opacity-50"} />
                </span>
            </span>
            {badge && (
                <span aria-hidden="true" className="absolute -bottom-0.5 -right-0.5 flex h-6 w-6 items-center justify-center rounded-full border-2 border-[#0B0B10] bg-[#1B1B24] text-xs">
                    {badge}
                </span>
            )}
        </span>
    );
}

/**
 * The Today panel's place on phones and tablets: a row above the Feed of
 * you and your friends, those who posted first and ringed, with your
 * streak and how many friends posted. Tapping someone who posted scrolls
 * to their Echo; anyone else opens their profile, and you, before you
 * post, open Create. Shown once the user has friends: without any, the
 * Feed already says how to find them.
 */
function TodayStrip({ user, posted, friends, memories }) {
    const reduceMotion = useReducedMotion();

    if (!user || friends.length === 0) {
        return null;
    }

    const friendsToday = getFriendsToday(friends, memories);
    const postedCount = friendsToday.filter((entry) => entry.posted).length;
    const ownMemory = memories.find((memory) => memory.user?.id === user.id) ?? null;
    const streak = Number(user.streak) || 0;

    const scrollTo = (memoryId) => {
        document.getElementById(`echo-${memoryId}`)?.scrollIntoView({
            behavior: reduceMotion ? "auto" : "smooth",
            block: "start"
        });
    };

    return (
        <section aria-labelledby="today-strip-title" className="mt-4 lg:hidden">
            <div className="flex items-baseline justify-between gap-3 px-1">
                <h2 id="today-strip-title" className={LABEL}>Today</h2>
                <p className="text-xs text-zinc-400">
                    {streak > 0 && (
                        <>
                            <span className="text-amber-300/80">
                                <span aria-hidden="true">🔥 </span><span className="font-semibold text-amber-300">{streak}</span> day streak
                            </span>
                            <span aria-hidden="true" className="text-zinc-600"> · </span>
                        </>
                    )}
                    {postedCount} of {friendsToday.length} posted
                </p>
            </div>

            <ul className="-mx-3 mt-2 flex snap-x scroll-px-3 gap-2 overflow-x-auto px-3 pb-1 [scrollbar-width:none] sm:-mx-8 sm:scroll-px-8 sm:px-8 [&::-webkit-scrollbar]:hidden">
                <li>
                    {posted && ownMemory ? (
                        <button type="button" onClick={() => scrollTo(ownMemory.id)} className={ITEM} aria-label="You posted. Go to your Echo">
                            <Bubble user={user} posted badge={getMood(ownMemory.mood).emoji} />
                            <span className={`${NAME} font-medium text-white`}>You</span>
                        </button>
                    ) : (
                        <Link to="/create" className={ITEM} aria-label="Create your Echo">
                            <Bubble user={user} badge={<FiPlus className="text-purple-200" />} />
                            <span className={`${NAME} text-zinc-300`}>Your Echo</span>
                        </Link>
                    )}
                </li>

                {friendsToday.map(({ friend, posted: friendPosted, mood, memoryId }) => {
                    const firstName = friend.name?.trim().split(/\s+/)[0] ?? friend.username;
                    const bubble = (
                        <>
                            <Bubble user={friend} posted={friendPosted} badge={friendPosted ? getMood(mood).emoji : null} />
                            <span className={`${NAME} ${friendPosted ? "font-medium text-white" : "text-zinc-500"}`}>{firstName}</span>
                        </>
                    );

                    return (
                        <li key={friend.id}>
                            {friendPosted ? (
                                <button type="button" onClick={() => scrollTo(memoryId)} className={ITEM} aria-label={`${friend.name} posted. Go to their Echo`}>
                                    {bubble}
                                </button>
                            ) : (
                                <Link to={`/u/${encodeURIComponent(friend.username)}`} className={ITEM} aria-label={`${friend.name} hasn't posted yet`}>
                                    {bubble}
                                </Link>
                            )}
                        </li>
                    );
                })}

                {friends.length < FEW_FRIENDS && (
                    <li>
                        <Link to="/friends?tab=find" className={`${ITEM_BASE} w-20`}>
                            <span className="flex h-[3.5rem] w-[3.5rem] items-center justify-center rounded-full border-2 border-dashed border-white/20 text-lg text-zinc-400">
                                <FiUserPlus aria-hidden="true" />
                            </span>
                            <span className="text-xs whitespace-nowrap text-zinc-400">Add friends</span>
                        </Link>
                    </li>
                )}
            </ul>
        </section>
    );
}

export default TodayStrip;
