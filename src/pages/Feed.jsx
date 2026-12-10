import { Link } from "react-router-dom";
import { FiPlus, FiUsers } from "react-icons/fi";
import { motion } from "framer-motion";
import { useSelector, useDispatch } from "react-redux";
import { useEffect } from "react";

import { useAuth } from "../hooks/useAuth";
import { fetchMemories } from "../store/slices/memoriesSlice";
import { fetchFriends } from "../store/slices/friendsSlice";
import MemoryCard from "../components/memory/MemoryCard";
import EmptyState from "../components/common/EmptyState";
import SoundJourneyBanner from "../components/recap/SoundJourneyBanner";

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
    const showFriendsHint = status === "success" && !hasFriendMemories;

    return (
        <section
            className="
                px-8
                py-12
                md:py-16
            "
        >

            <div
                className="
                    mx-auto
                    max-w-3xl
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
                        pb-8
                        md:flex-row
                        md:items-end
                        md:justify-between
                    "
                >
                    <div>
                        <h1
                            className="
                                text-4xl
                                font-bold
                            "
                        >
                            Your Feed
                        </h1>

                        <p
                            className="
                                mt-2
                                text-zinc-400
                            "
                        >
                            Discover memories shared through music, emotions, and moments.
                        </p>

                        {/* Mobile New Memory button */}
                        <Link
                            to="/create"
                            className="
                                mt-5
                                inline-flex
                                items-center
                                gap-2
                                rounded-full
                                bg-linear-to-r
                                from-purple-500
                                to-pink-500
                                px-4
                                py-2.5
                                text-sm
                                font-medium
                                transition
                                hover:scale-105
                                focus:outline-none
                                focus:ring-2
                                focus:ring-purple-500
                                focus:ring-offset-2
                                focus:ring-offset-[#0F0F14]
                                md:hidden
                            "
                        >
                            <FiPlus />
                            New Memory
                        </Link>
                    </div>

                    {/* Desktop New Memory button */}
                    <Link
                        to="/create"
                        className="
                            hidden
                            items-center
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
                        "
                    >
                        <FiPlus />
                        New Memory
                    </Link>
                </div>

                <SoundJourneyBanner userId={user?.id} />

                {/* Loading state */}
                {status === "loading" && (
                    <div className="mt-12 text-center text-zinc-400">
                        Loading Echoes...
                    </div>
                )}

                {/* Offline / Error state */}
                {status === "failed" && memories.length > 0 && (
                    <div className="mt-6 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-center text-sm text-zinc-400">
                        You're offline. Showing your saved memories.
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
                        <EmptyState
                            title="No Echoes yet."
                            description="Be the first to capture this moment 🎵"
                            action={
                                <Link
                                    to="/create"
                                    className="
                                        mt-6
                                        inline-flex
                                        items-center
                                        gap-2
                                        rounded-full
                                        bg-linear-to-r
                                        from-purple-500
                                        to-pink-500
                                        px-5
                                        py-3
                                        text-sm
                                        font-medium
                                        text-white
                                        transition
                                        hover:scale-105
                                        focus:outline-none
                                        focus:ring-2
                                        focus:ring-purple-500
                                        focus:ring-offset-2
                                        focus:ring-offset-[#0F0F14]
                                    "
                                >
                                    <FiPlus />
                                    Create Memory
                                </Link>
                            }
                        />
                    ) : (
                        <div
                            className="
                                mt-12
                                space-y-8
                            "
                        >
                            
                            {currentCycleMemories.map((memory, index) => (
                                <motion.div
                                    key={memory.id}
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
                                    : "Your friends haven't shared this cycle yet."}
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

        </section>
    )
}

export default Feed;