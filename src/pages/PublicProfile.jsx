import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";

import { getUserProfile } from "../services/friendService";
import {
    FRIENDSHIP_STATUS,
    createLatestRequestTracker
} from "../utils/friendship";
import ProfileHeader from "../components/profile/ProfileHeader";
import FriendActions from "../components/friends/FriendActions";
import Button from "../components/common/Button";
import MemoryCard from "../components/memory/MemoryCard";
import { fetchMemories } from "../store/slices/memoriesSlice";

// A line under the friend buttons, where the buttons alone don't say
// enough. Friends and Requested need none.
const STATUS_NOTES = {
    [FRIENDSHIP_STATUS.NONE]: "Become friends to share your Echoes with each other.",
    [FRIENDSHIP_STATUS.PENDING_INCOMING]: "Sent you a friend request."
};

async function fetchProfile(username) {
    try {
        return { username, profile: await getUserProfile(username), error: null };
    } catch (error) {
        return {
            username,
            profile: null,
            error: error.response?.status === 404 ? "not_found" : "failed"
        };
    }
}

function PublicProfile() {
    const { username } = useParams();

    // The loaded profile is stored with the username it belongs to, so a
    // profile from a previous page is never shown under the new URL.
    const [loaded, setLoaded] = useState({ username: null, profile: null, error: null });
    const tracker = useMemo(() => createLatestRequestTracker(), []);

    // Starts a load and applies its result only if no newer load started.
    const loadProfile = useCallback(() => {
        const requestId = tracker.start();

        return fetchProfile(username).then((result) => {
            if (tracker.isLatest(requestId)) {
                setLoaded(result);
            }
        });
    }, [username, tracker]);

    useEffect(() => {
        const requestId = tracker.start();

        fetchProfile(username).then((result) => {
            if (tracker.isLatest(requestId)) {
                setLoaded(result);
            }
        });

        return () => tracker.invalidate();
    }, [username, tracker]);

    const isCurrent = loaded.username === username;
    const profile = isCurrent ? loaded.profile : null;
    const error = isCurrent ? loaded.error : null;

    // A friend's Echo from today (this cycle), from the same list as the Feed:
    // the server sends friends' current Echoes (locked until you post)
    // and nobody else's. Reloaded when you become friends.
    const dispatch = useDispatch();
    const { memories, status: memoriesStatus } = useSelector((state) => state.memories);
    const { cycle } = useSelector((state) => state.echoCycle);
    const isFriend = profile?.friendshipStatus === FRIENDSHIP_STATUS.FRIENDS;

    useEffect(() => {
        if (isFriend) {
            dispatch(fetchMemories());
        }
    }, [isFriend, dispatch]);

    const currentEchoes = isFriend
        ? memories.filter((memory) =>
            String(memory.user?.id) === String(profile.id) &&
            (!cycle?.id || memory.cycleId === cycle.id))
        : [];

    if (profile?.friendshipStatus === FRIENDSHIP_STATUS.SELF) {
        return <Navigate to="/profile" replace />;
    }

    if (error) {
        return (
            <div className="flex min-h-[60vh] items-center justify-center px-6 text-center">
                <div className="max-w-md">
                    <h1 className="text-3xl font-bold">
                        {error === "not_found" ? "User not found" : "Couldn't load this profile"}
                    </h1>
                    <p className="mt-4 text-zinc-400">
                        {error === "not_found"
                            ? "This account doesn't exist or may have been removed."
                            : "Check your connection and try again."}
                    </p>
                    {error === "not_found" ? (
                        <Link to="/friends?tab=find">
                            <Button className="mt-8">Find friends</Button>
                        </Link>
                    ) : (
                        <Button className="mt-8" onClick={loadProfile}>
                            Try again
                        </Button>
                    )}
                </div>
            </div>
        );
    }

    if (!profile) {
        return (
            <section className="px-5 pb-12 pt-6 sm:px-8 md:pb-16 md:pt-8" aria-busy="true">
                <div className="mx-auto flex max-w-5xl flex-col items-center rounded-3xl border border-white/10 bg-[#15151D] px-5 pb-8 pt-12">
                    <span className="sr-only">Loading profile...</span>
                    <div className="h-56 w-56 animate-pulse rounded-full bg-white/10 sm:h-64 sm:w-64" />
                    <div className="mt-10 h-7 w-40 animate-pulse rounded-full bg-white/10" />
                    <div className="mt-3 h-4 w-24 animate-pulse rounded-full bg-white/5" />
                    <div className="mt-8 h-10 w-36 animate-pulse rounded-full bg-white/5" />
                </div>
            </section>
        );
    }

    return (
        // overflow-x-clip: the record's glow may reach past the screen.
        <section className="overflow-x-clip px-5 pb-12 pt-6 sm:px-8 md:pb-16 md:pt-8">
            <div className="mx-auto max-w-5xl">
                <ProfileHeader
                    user={profile}
                    joinedAt={profile.joinedAt}
                    topMood={profile.topMood}
                    // Everyone sees the Echo count, streak and mood, even at 0.
                    showStreak
                    showMood
                    counts={[
                        {
                            label: profile.echoCount === 1 ? "Echo" : "Echoes",
                            value: profile.echoCount
                        },
                        {
                            label: profile.friendCount === 1 ? "Friend" : "Friends",
                            value: profile.friendCount
                        }
                    ]}
                    actions={
                        <>
                            <FriendActions
                                user={profile}
                                status={profile.friendshipStatus}
                                align="center"
                                showStatus
                                asMenu
                                // Reload so the status and friend count both
                                // come from the backend.
                                onStatusChange={loadProfile}
                            />
                            {STATUS_NOTES[profile.friendshipStatus] && (
                                <p className="mt-2 text-center text-sm text-zinc-500">
                                    {STATUS_NOTES[profile.friendshipStatus]}
                                </p>
                            )}
                        </>
                    }
                />

                {/* Their Echo from today, for friends; nothing when
                    they haven't shared one. */}
                {/* Said once today's Echoes have loaded, so it doesn't
                    flash before their Echo shows */}
                {isFriend && currentEchoes.length === 0 && memoriesStatus === "success" && (
                    <p className="mt-8 text-center text-sm text-zinc-500">
                        {profile.name} hasn&apos;t shared today&apos;s Echo yet.
                    </p>
                )}

                {currentEchoes.length > 0 && (
                    // The same print as in the Feed, to vibe and comment on
                    <section className="mx-auto mt-10 max-w-lg" aria-labelledby="today-echo-heading">
                        <h2 id="today-echo-heading" className="text-center text-xs font-semibold uppercase tracking-[0.15em] text-zinc-400">
                            Today&apos;s Echo
                        </h2>
                        <div className="mt-4 space-y-6">
                            {currentEchoes.map((memory) => (
                                <MemoryCard
                                    key={memory.id}
                                    memory={memory}
                                    isLocked={memory.locked}
                                />
                            ))}
                        </div>
                    </section>
                )}
            </div>
        </section>
    );
}

export default PublicProfile;
