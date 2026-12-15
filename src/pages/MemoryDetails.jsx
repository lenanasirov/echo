import { useParams, useNavigate, Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { useSelector, useDispatch } from "react-redux";
import { motion } from "framer-motion";

import { isMemoryOwner } from "../utils/memoryUtils";
import { useAuth } from "../hooks/useAuth";
import {
    deleteMemory,
    fetchMemories,
    likeMemory,
    unlikeMemory,
    selectLikeLoading
} from "../store/slices/memoriesSlice";
import { canEditMemory } from "../utils/memoryAccess";
import useImage from "../hooks/useImage";
import useSpotifyPlayer from "../components/spotify/useSpotifyPlayer";
import Button from "../components/common/Button";
import CommentsSection from "../components/memory/CommentsSection";
import UserAvatar from "../components/friends/UserAvatar";
import formatRelativeTime from "../utils/formatRelativeTime";
import LikedBy from "../components/memory/LikedBy";
import MoodBadge from "../components/memory/MoodBadge";
import SpotifyConnectModal from "../components/spotify/SpotifyConnectModal";
import { savePendingSpotifyPlayback } from "../services/spotifyAuthService";
import { activateSpotifyPlayer } from "../services/spotifyPlayerService";

import {
    FiHeart,
    FiMessageCircle,
    FiMapPin,
    FiArrowLeft,
    FiEdit2,
    FiTrash2,
    FiMusic,
    FiPlay,
    FiPause,
} from "react-icons/fi";

function MemoryDetails() {
    const { user, isLoading: isAuthLoading } = useAuth();

    const { memories, status } = useSelector(
        (state) => state.memories
    );

    const { cycle, status: cycleStatus } = useSelector(
        (state) => state.echoCycle
    );

    const navigate = useNavigate();
    const dispatch = useDispatch();
    const { id } = useParams();

    const [showDeleteConfirmation, setShowDeleteConfirmation] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    // Spotify playback
    const {
        playerState,
        isReady,
        isConnected,
        isAvailable: isSpotifyAvailable,
        status: spotifyStatus,
        connectSpotify,
        playTrack,
        pause,
        resume,
    } = useSpotifyPlayer();
    const isSpotifyRestoring = !isConnected && spotifyStatus === "connecting";

    const [isPlaybackLoading, setIsPlaybackLoading] = useState(false);
    const [playbackError, setPlaybackError] = useState("");
    const [isConnectModalOpen, setIsConnectModalOpen] = useState(false);
    const [pendingSong, setPendingSong] = useState(null);

    useEffect(() => {
        if (status === "idle") {
            dispatch(fetchMemories());
        }
    }, [status, dispatch]);

    // Find the memory with the given ID
    const memory = memories.find(
        (memory) => memory.id === Number(id)
    );

    // Check if the memory is owned by the user
    const isOwner = isMemoryOwner(memory, user);

    // The backend returns only memories the viewer may see, and marks
    // other users' current-cycle memories as locked until the viewer posts.
    const isLocked = Boolean(memory?.locked);

    const canEdit = canEditMemory(memory, user, cycle);

    const { imageUrl, isLoading } = useImage(memory?.image);

    // Check if the user has liked this memory
    const liked = memory?.likedByCurrentUser;

    const isLikeLoading = useSelector(
        (state) => selectLikeLoading(state, memory?.id)
    );

    // Determine whether this memory's song is playing
    const currentTrackId =
        playerState?.track_window?.current_track?.id;

    const isCurrentTrack =
        Boolean(memory?.song?.id) &&
        String(currentTrackId) === String(memory.song.id);

    const isPlaying = Boolean(
        playerState && !playerState.paused
    );

    const handlePlaybackClick = async (event) => {
        event.stopPropagation();
    
        if (!memory?.song?.id || isPlaybackLoading) {
            return;
        }

        // Avoid showing a reconnect modal while Echo is still checking the
        // saved Spotify authorization after login.
        if (isSpotifyRestoring) {
            return;
        }
    
        if (!isConnected) {
            setPendingSong(memory.song);
            setIsConnectModalOpen(true);
            return;
        }
    
        if (!isReady) {
            return;
        }
    
        setIsPlaybackLoading(true);
        setPlaybackError("");
    
        try {
            if (isCurrentTrack) {
                if (isPlaying) {
                    await pause();
                } else {
                    await resume();
                }
            } else {
                // Unlock browser audio inside the click gesture before the
                // asynchronous Web API calls, as MemoryCard does.
                await activateSpotifyPlayer();
                await playTrack(memory.song.id);
            }
        } catch (error) {
            console.error("Failed to control Spotify playback:", error);
            setPlaybackError(
                "Playback couldn't start. Please try again."
            );
        } finally {
            setIsPlaybackLoading(false);
        }
    };

    const handleConnectSpotify = async () => {
        if (!pendingSong?.id) {
            return;
        }
    
        savePendingSpotifyPlayback({ id: pendingSong.id });
        await connectSpotify();
    };

    const scrollToComments = () => {
        const commentInput = document.getElementById("comment-input");

        if (!commentInput) {
            return;
        }

        commentInput.scrollIntoView({
            behavior: "smooth",
            block: "center"
        });

        commentInput.focus();
    };

    // Scroll to comments when arriving with #comment-input
    useEffect(() => {
        if (!memory || window.location.hash !== "#comment-input") {
            return;
        }

        const timeout = setTimeout(() => {
            scrollToComments();
        }, 200);

        return () => clearTimeout(timeout);
    }, [memory]);

    const handleLike = () => {
        if (!user || !memory || isLikeLoading) {
            return;
        }

        if (memory.likedByCurrentUser) {
            dispatch(unlikeMemory(memory.id));
        } else {
            dispatch(likeMemory(memory.id));
        }
    };

    const handleDelete = async () => {
        if (!isOwner || isDeleting) {
            return;
        }

        setIsDeleting(true);

        try {
            await dispatch(deleteMemory(memory.id)).unwrap();
            navigate(-1);
        } catch (error) {
            console.error("Failed to delete memory:", error);
            setIsDeleting(false);
        }
    };

    if (status === "loading") {
        return (
            <div className="mx-auto max-w-4xl px-6 py-16 text-center text-zinc-400">
                Loading Echo...
            </div>
        );
    }

    if (!memory) {
        if (isDeleting) {
            return null;
        }

        return (
            <div className="flex min-h-[70vh] items-center justify-center px-6 text-center">
                <div>
                    <h1 className="text-3xl font-bold text-white">
                        Echo not found
                    </h1>

                    <p className="mt-4 text-zinc-400">
                        The Echo you're looking for doesn't exist or may have been removed.
                    </p>

                    <Link to="/feed">
                        <Button className="mt-8">
                            Back to Feed
                        </Button>
                    </Link>
                </div>
            </div>
        );
    }

    if (
        isAuthLoading ||
        cycleStatus === "idle" ||
        cycleStatus === "loading"
    ) {
        return (
            <div className="mx-auto max-w-4xl px-6 py-16 text-center text-zinc-400">
                Loading Echo...
            </div>
        );
    }

    if (isLocked) {
        return (
            <div className="flex min-h-[70vh] items-center justify-center px-6 text-center">
                <div className="max-w-md">
                    <h1 className="text-3xl font-bold">
                        Your Echo is waiting.
                    </h1>

                    <p className="mt-4 text-zinc-400">
                        Share your own Echo to unlock this one.
                    </p>

                    <Link to="/create">
                        <Button className="mt-8">
                            Create Echo
                        </Button>
                    </Link>
                </div>
            </div>
        );
    }

    if (isLoading) {
        return (
            <div className="mx-auto max-w-4xl px-6 py-16 text-center text-zinc-400">
                Loading Echo...
            </div>
        );
    }

    return (
        <motion.div
            initial={{
                opacity: 0,
                y: 20
            }}
            animate={{
                opacity: 1,
                y: 0
            }}
            className="mx-auto max-w-4xl px-6 py-10 lg:px-8"
        >
            {/* Back button */}
            <button
                onClick={() => navigate(-1)}
                className="mb-8 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm text-zinc-400 transition hover:border-purple-500 hover:text-white"
            >
                <FiArrowLeft className="text-lg" />
                Back
            </button>

            {/* Image */}
            <div className="relative overflow-hidden rounded-3xl border border-white/10">
                {imageUrl ? (
                    <>
                        <img
                            src={imageUrl}
                            alt={memory.caption || ""}
                            className="aspect-video w-full object-cover transition duration-500 hover:scale-[1.02]"
                        />
                        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-linear-to-t from-black/50 via-transparent to-transparent" />
                        <MoodBadge
                            mood={memory.mood}
                            size="lg"
                            className="pointer-events-none absolute bottom-3 left-3 sm:bottom-4 sm:left-4"
                        />
                    </>
                ) : (
                    <div className="flex aspect-video w-full items-center justify-center bg-white/5 text-zinc-500">
                        <div className="text-center">
                            <div className="text-4xl">📷</div>
                            <p className="mt-3">
                                Image unavailable
                            </p>
                        </div>
                    </div>
                )}
            </div>

            {/* User */}
            <div className="mt-8 flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <UserAvatar user={memory.user} size="md" />

                    <div>
                        <h2 className="text-xl font-semibold">
                            <Link
                                to={`/u/${encodeURIComponent(memory.user.username)}`}
                                className="transition hover:text-purple-300"
                            >
                                {memory.user.name}
                            </Link>
                        </h2>

                        <p className="text-sm text-zinc-500">
                            {formatRelativeTime(memory.createdAt)}
                        </p>
                    </div>
                </div>

                {/* Edit and Delete buttons */}
                {isOwner && (
                    <div className="flex items-center gap-3">
                        {canEdit && (
                            <button
                                onClick={() => navigate(`/memory/${memory.id}/edit`)}
                                className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm text-zinc-400 transition hover:border-purple-500 hover:text-white"
                            >
                                <FiEdit2 />
                                Edit
                            </button>
                        )}

                        <button
                            onClick={() => setShowDeleteConfirmation(true)}
                            disabled={isDeleting}
                            className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm text-zinc-400 transition hover:border-red-500 hover:text-red-400"
                        >
                            <FiTrash2 />
                            Delete
                        </button>
                    </div>
                )}
            </div>

            {/* Delete confirmation */}
            {showDeleteConfirmation && (
                <div className="mt-6 rounded-2xl border border-red-500/20 bg-red-500/5 p-5">
                    <h3 className="font-semibold text-white">
                        Delete this Echo?
                    </h3>

                    <p className="mt-2 text-sm text-zinc-400">
                        This action cannot be undone. The Echo and its photo
                        will be permanently removed.
                    </p>

                    <div className="mt-5 flex gap-3">
                        <button
                            onClick={() => setShowDeleteConfirmation(false)}
                            disabled={isDeleting}
                            className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm text-zinc-300 transition hover:border-white/20 hover:text-white"
                        >
                            Cancel
                        </button>

                        <button
                            onClick={handleDelete}
                            disabled={isDeleting}
                            className="rounded-full bg-red-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            {isDeleting ? "Deleting..." : "Delete Echo"}
                        </button>
                    </div>
                </div>
            )}

            {/* Caption, when there is one */}
            {memory.caption?.trim() && (
                <div className="mt-10">
                    <p className="whitespace-pre-line wrap-break-word text-2xl font-medium leading-relaxed tracking-tight text-white">
                        <span aria-hidden="true" className="text-purple-300/70">“</span>
                        {memory.caption.trim()}
                        <span aria-hidden="true" className="text-purple-300/70">”</span>
                    </p>
                </div>
            )}

            {/* Song */}
            <div className="mt-8 rounded-2xl border border-white/10 bg-linear-to-br from-purple-500/10 to-pink-500/5 p-6">
                <p className="text-xs font-medium uppercase tracking-[0.25em] text-purple-300">
                    Soundtrack
                </p>

                <div className="mt-4 flex items-center gap-4 sm:gap-5">
                    {memory.song?.albumArtUrl ? (
                        <img
                            src={memory.song.albumArtUrl}
                            alt=""
                            className="h-20 w-20 shrink-0 rounded-xl object-cover sm:h-28 sm:w-28"
                        />
                    ) : (
                        <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl bg-zinc-800 text-zinc-400 sm:h-28 sm:w-28">
                            <FiMusic size={36} />
                        </div>
                    )}

                    <div className="flex min-w-0 flex-1 items-center gap-4">
                        <div className="min-w-0 flex-1">
                            <h3 className="wrap-break-word text-xl font-semibold text-white sm:text-2xl">
                                {memory.song?.title}
                            </h3>

                            <p className="mt-2 wrap-break-word text-zinc-400">
                                {memory.song?.artist}
                            </p>
                        </div>

                        {memory.song?.id && isSpotifyAvailable && (
                            <button
                                type="button"
                                onClick={handlePlaybackClick}
                                disabled={isSpotifyRestoring || (isConnected && !isReady) || isPlaybackLoading}
                                aria-label={
                                    isPlaybackLoading
                                        ? "Loading Spotify playback"
                                        : isCurrentTrack && isPlaying
                                            ? "Pause song"
                                            : isCurrentTrack
                                                ? "Resume song"
                                                : "Play song"
                                }
                                title={
                                    isSpotifyRestoring
                                        ? "Checking Spotify connection"
                                        : isConnected && !isReady
                                        ? "Spotify player is not ready"
                                        : isCurrentTrack && isPlaying
                                            ? "Pause song"
                                            : isCurrentTrack
                                                ? "Resume song"
                                                : "Play song"
                                }
                                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-purple-400/30 bg-purple-500/10 text-purple-300 transition hover:border-purple-400/60 hover:bg-purple-500/20 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                            >
                                {isPlaybackLoading ? (
                                    <span
                                        className="h-4 w-4 animate-spin rounded-full border-2 border-purple-300/30 border-t-purple-300"
                                        aria-hidden="true"
                                    />
                                ) : isCurrentTrack && isPlaying ? (
                                    <FiPause size={18} />
                                ) : (
                                    <FiPlay size={18} className="ml-0.5" />
                                )}
                            </button>
                        )}
                    </div>
                </div>

                {playbackError && (
                    <p className="mt-3 text-sm text-red-400" role="status">
                        {playbackError}
                    </p>
                )}
            </div>

            {/* Extra information */}
            {/* The mood sits on the photo; here only without one. */}
            {((!imageUrl && memory.mood) || memory.location) && (
                <div className="mt-8 flex flex-wrap items-center gap-3">
                    {!imageUrl && <MoodBadge mood={memory.mood} />}

                    {memory.location && (
                        <span className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm text-zinc-400">
                            <FiMapPin aria-hidden="true" />
                            {memory.location}
                        </span>
                    )}
                </div>
            )}

            {/* Actions */}
            <div className="mt-8 flex items-center gap-3 border-t border-white/10 pt-5">
                {/* Like */}
                <button
                    type="button"
                    disabled={isLikeLoading}
                    onClick={handleLike}
                    aria-label={liked ? "Unlike Echo" : "Like Echo"}
                    className="group flex items-center gap-2 rounded-full px-2 py-1.5 text-sm text-zinc-400 transition hover:bg-white/5 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-500/50"
                >
                    {isLikeLoading ? (
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/20 border-t-purple-400" />
                    ) : (
                        <FiHeart
                            className={`text-lg transition duration-200 group-hover:scale-110 ${
                                liked ? "fill-pink-500 text-pink-500" : ""
                            }`}
                        />
                    )}

                    <span>{memory.likes}</span>
                </button>

                {/* Comments */}
                <button
                    type="button"
                    onClick={scrollToComments}
                    aria-label={`View ${memory.commentCount ?? 0} comments`}
                    className="group flex items-center gap-2 rounded-full px-2 py-1.5 text-sm text-zinc-400 transition hover:bg-white/5 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-500/50"
                >
                    <FiMessageCircle className="text-lg transition duration-200 group-hover:scale-110" />

                    <span>{memory.commentCount ?? 0}</span>
                </button>
            </div>

            <LikedBy memory={memory} className="mt-3" />

            <hr className="my-8 border-white/10" />

            <CommentsSection memory={memory} />

            <SpotifyConnectModal
                isOpen={isConnectModalOpen}
                onClose={() => setIsConnectModalOpen(false)}
                song={pendingSong}
                onConnect={handleConnectSpotify}
            />
        </motion.div>
    );
}

export default MemoryDetails;