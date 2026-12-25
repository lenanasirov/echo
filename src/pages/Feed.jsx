import { Link } from "react-router-dom";
import { FiPlus, FiUsers } from "react-icons/fi";
import { motion } from "framer-motion";
import { useSelector, useDispatch } from "react-redux";
import { useEffect } from "react";

import { useAuth } from "../hooks/useAuth";
import { hasPostedToday } from "../utils/todayPanel";
import { fetchMemories } from "../store/slices/memoriesSlice";
import { fetchFriends } from "../store/slices/friendsSlice";
import MemoryCard from "../components/memory/MemoryCard";
import EmptyFeed from "../components/feed/EmptyFeed";
import SoundJourneyBanner from "../components/recap/SoundJourneyBanner";
import TodayPanel from "../components/feed/TodayPanel";
import TodayStrip from "../components/feed/TodayStrip";
import OnThisDay from "../components/feed/OnThisDay";
import useOnThisDay from "../hooks/useOnThisDay";

function Feed() {
    const dispatch = useDispatch();

    const { user } = useAuth();

    const { memories, status} = useSelector(
        (state) => state.memories
    );

    const { cycle } = useSelector((state) => state.echoCycle);

    useEffect(() => {
        if (!user?.id) {
            return;
        }
        dispatch(fetchMemories());
        dispatch(fetchFriends());

    }, [user?.id, dispatch]);

    const { friends, friendsStatus } = useSelector((state) => state.friends);

    const currentCycleMemories = memories.filter(
        (memory) => memory.cycleId === cycle?.id
    );

    const hasAnyCurrentCycleMemories = currentCycleMemories.length > 0;

    const showEmptyState = !hasAnyCurrentCycleMemories;

    // The Feed shows only the user's own and friends' memories. When no
    // friend has shared this cycle, point the user to friends instead.
    const hasFriendMemories = currentCycleMemories.some(
        (memory) => memory.user.id !== user?.id
    );
    const hasNoFriends = friendsStatus === "succeeded" && friends.length === 0;
    // With nothing posted at all, the empty Feed says it all.
    const posted = hasPostedToday(user, cycle, currentCycleMemories);
    const onThisDay = useOnThisDay(user?.id);
    const showFriendsHint = status === "success" && !hasFriendMemories && !showEmptyState;

    return (
        <section
            className="
                px-3
                pt-5
                pb-10
                sm:px-8
                sm:py-12
                md:py-16
            "
        >

            <div
                className="
                    mx-auto
                    max-w-3xl
                    lg:max-w-[58.5rem]
                "
            >

                {/* Header */}
                <div
                    className="
                        flex
                        flex-col
                        gap-6
                        border-b
                        border-white/10
                        px-1
                        pb-4
                        sm:px-0
                        sm:pb-8
                        md:flex-row
                        md:items-end
                        md:justify-between
                    "
                >
                    <div>
                        <h1
                            className="
                                text-2xl
                                font-bold
                                sm:text-4xl
                            "
                        >
                            Your Feed
                        </h1>

                        {/* On phones the title stands alone: the tab bar has Create. */}
                        <p
                            className="
                                mt-2
                                hidden
                                text-zinc-400
                                sm:block
                            "
                        >
                            Discover Echoes shared through music, emotions, and moments.
                        </p>

                    </div>

                    {/* New Echo, on a tablet: on a phone the tab bar has Create,
                        and on a wide screen the Today panel beside the Feed. */}
                    <Link
                        to="/create"
                        className="
                            hidden
                            shrink-0
                            items-center
                            whitespace-nowrap
                            gap-2
                            rounded-full
                            bg-linear-to-r
                            from-purple-500
                            to-pink-500
                            px-5
                            py-3
                            text-sm
                            font-medium
                            transition
                            hover:scale-105
                            focus:outline-none
                            focus:ring-2
                            focus:ring-purple-500
                            focus:ring-offset-2
                            focus:ring-offset-[#0F0F14]
                            md:inline-flex
                            lg:hidden
                        "
                    >
                        <FiPlus />
                        New Echo
                    </Link>
                </div>

                <SoundJourneyBanner userId={user?.id} />

                {/* Below a computer's width, the Today panel as a row */}
                <TodayStrip
                    user={user}
                    posted={posted}
                    friends={friends}
                    memories={currentCycleMemories}
                />

                {/* On a computer, the Feed (one print wide) with the Today
                    panel beside it, which stays in view while scrolling. */}
                <div className="lg:flex lg:items-start lg:gap-10">
                    <div className="min-w-0 lg:w-lg lg:shrink-0">

                    {/* One of your own Echoes from this day, a year or a month
                        ago: here below a computer's width, else in the panel. */}
                    <OnThisDay onThisDay={onThisDay} className="mx-auto mt-6 max-w-lg sm:mt-10 sm:-mb-4 lg:hidden" />

                    {/* Loading state */}
                    {status === "loading" && (
                        <div className="mt-12 text-center text-zinc-400">
                            Loading Echoes...
                        </div>
                    )}

                    {/* Offline / Error state */}
                    {status === "failed" && memories.length > 0 && (
                        <div className="mt-6 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-center text-sm text-zinc-400">
                            You're offline. Showing your saved Echoes.
                        </div>
                    )}
                
                    {status === "failed" && memories.length === 0 && (
                        <div className="mt-12 text-center text-zinc-400">
                            Couldn't connect to the server.
                        </div>
                    )}

                    {/* Memories */}
                    {status !== "loading" && (
                        showEmptyState ? (
                            <EmptyFeed hasNoFriends={hasNoFriends} />
                        ) : (
                            <div
                                className="
                                    mx-auto
                                    mt-6
                                    max-w-lg
                                    space-y-14
                                    sm:mt-12
                                    sm:space-y-[4.5rem]
                                "
                            >
                                {currentCycleMemories.map((memory, index) => (
                                    <motion.div
                                        key={memory.id}
                                        id={`echo-${memory.id}`}
                                        className="scroll-mt-4"
                                        initial={{
                                            opacity: 0,
                                            y: 30
                                        }}
                                        animate={{
                                            opacity: 1,
                                            y: 0
                                        }}
                                        transition={{
                                            delay: index * 0.15
                                        }}>
                                        <MemoryCard
                                            memory={memory}
                                            isLocked={memory.locked}
                                        />
                                    </motion.div>
                                ))}
                            </div>
                        )
                    )}

                    {showFriendsHint && (
                        <div
                            className="
                                mt-10
                                flex
                                flex-col
                                items-center
                                gap-4
                                rounded-3xl
                                border
                                border-white/10
                                bg-[#15151D]
                                px-6
                                py-8
                                text-center
                            "
                        >
                            <FiUsers className="text-2xl text-purple-300" aria-hidden="true" />

                            <div>
                                <p className="font-semibold text-white">
                                    {hasNoFriends
                                        ? "Echo is better with friends."
                                        : "Your friends haven't shared an Echo today."}
                                </p>
                                <p className="mt-1 text-sm text-zinc-400">
                                    {hasNoFriends
                                        ? "Add friends to see their Echoes here."
                                        : "Their Echoes will appear here once they post."}
                                </p>
                            </div>

                            <Link
                                to={hasNoFriends ? "/friends?tab=find" : "/friends"}
                                className="
                                    rounded-full
                                    border
                                    border-white/10
                                    bg-white/5
                                    px-5
                                    py-2
                                    text-sm
                                    text-zinc-300
                                    transition
                                    hover:border-purple-500
                                    hover:text-white
                                "
                            >
                                {hasNoFriends ? "Find friends" : "See your friends"}
                            </Link>
                        </div>
                    )}
                    </div>

                    <aside className="sticky top-6 mt-12 hidden w-96 shrink-0 lg:block" aria-label="Today">
                        <TodayPanel
                            user={user}
                            posted={posted}
                            friends={friends}
                            friendsStatus={friendsStatus}
                            memories={currentCycleMemories}
                            onThisDay={onThisDay}
                        />
                    </aside>
                </div>

            </div>

        </section>
    )
}

export default Feed;