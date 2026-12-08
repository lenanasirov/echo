import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";

import { getUserProfile } from "../services/friendService";
import {
    FRIENDSHIP_STATUS,
    createLatestRequestTracker
} from "../utils/friendship";
import UserAvatar from "../components/friends/UserAvatar";
import FriendActions from "../components/friends/FriendActions";
import Button from "../components/common/Button";

const STATUS_NOTES = {
    [FRIENDSHIP_STATUS.NONE]: "Become friends to share your Echoes with each other.",
    [FRIENDSHIP_STATUS.PENDING_OUTGOING]: "Waiting for them to accept your request.",
    [FRIENDSHIP_STATUS.PENDING_INCOMING]: "Sent you a friend request.",
    [FRIENDSHIP_STATUS.FRIENDS]: "Their Echoes from this cycle appear in your Feed."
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
            <section className="px-5 py-12 sm:px-8 md:py-16" aria-busy="true">
                <div className="mx-auto flex max-w-3xl flex-col items-center rounded-3xl border border-white/10 bg-[#15151D] p-8">
                    <span className="sr-only">Loading profile...</span>
                    <div className="h-28 w-28 animate-pulse rounded-full bg-white/10" />
                    <div className="mt-6 h-6 w-40 animate-pulse rounded-full bg-white/10" />
                    <div className="mt-3 h-4 w-24 animate-pulse rounded-full bg-white/5" />
                    <div className="mt-8 h-10 w-36 animate-pulse rounded-full bg-white/5" />
                </div>
            </section>
        );
    }

    return (
        <section className="px-5 py-12 sm:px-8 md:py-16">
            <div className="mx-auto max-w-3xl rounded-3xl border border-white/10 bg-[#15151D] p-8">
                <div className="flex flex-col items-center text-center">
                    <UserAvatar user={profile} size="lg" />

                    <h1 className="mt-6 text-3xl font-bold">{profile.name}</h1>
                    <p className="mt-1 text-zinc-400">@{profile.username}</p>

                    {profile.bio && (
                        <p className="mt-4 max-w-md text-zinc-400">{profile.bio}</p>
                    )}

                    <div className="mt-6 rounded-full border border-white/10 bg-white/5 px-4 py-1.5 text-sm text-zinc-400">
                        <span className="font-semibold text-white">{profile.friendCount}</span>{" "}
                        {profile.friendCount === 1 ? "friend" : "friends"}
                    </div>

                    <div className="mt-8 flex w-full max-w-sm flex-col items-center gap-3 border-t border-white/10 pt-8">
                        <FriendActions
                            user={profile}
                            status={profile.friendshipStatus}
                            align="center"
                            showStatus
                            // Reload so the status and friend count both
                            // come from the backend.
                            onStatusChange={loadProfile}
                        />

                        {STATUS_NOTES[profile.friendshipStatus] && (
                            <p className="text-sm text-zinc-500">
                                {STATUS_NOTES[profile.friendshipStatus]}
                            </p>
                        )}
                    </div>
                </div>
            </div>
        </section>
    );
}

export default PublicProfile;
