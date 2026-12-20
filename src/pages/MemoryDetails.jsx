import { useParams, useNavigate, Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { useSelector, useDispatch } from "react-redux";
import { motion } from "framer-motion";

import { isMemoryOwner } from "../utils/memoryUtils";
import { useAuth } from "../hooks/useAuth";
import {
    deleteMemory,
    fetchMemories
} from "../store/slices/memoriesSlice";
import { canEditMemory } from "../utils/memoryAccess";
import useImage from "../hooks/useImage";
import useShrinkOnScroll from "../hooks/useShrinkOnScroll";
import Button from "../components/common/Button";
import CommentsSection from "../components/memory/CommentsSection";
import EchoTalk from "../components/memory/EchoTalk";
import UserAvatar from "../components/friends/UserAvatar";
import formatRelativeTime from "../utils/formatRelativeTime";
import MemoryActions from "../components/memory/MemoryActions";
import VibeAura from "../components/memory/VibeAura";
import EchoPhoto from "../components/memory/EchoPhoto";
import LockedPrint from "../components/memory/LockedPrint";
import MoodSongStrip from "../components/memory/MoodSongStrip";
import { getMoodColor } from "../utils/moods";
import { getAuraBackdrop } from "../utils/vibes";
import { getPrintCaption } from "../utils/printCaption";

import {
    FiArrowLeft,
    FiEdit2,
    FiMapPin,
    FiTrash2,
} from "react-icons/fi";

// As wide as a portrait print (see EchoPhoto), so the comments line up
// under it.
const PRINT_COLUMN = "max-w-[calc(min(42rem,80vh)*0.75)]";

// The print's photo height. On a computer the print stays in view beside
// the comments, so it's short enough to fit the screen with its paper; on
// a short screen it stays big enough to read, and scrolls.
const PRINT_HEIGHT = "[--print-h:min(42rem,80vh)] lg:[--print-h:clamp(26rem,calc(100dvh-19rem),40rem)]";

// Brings the comment box into view and puts the cursor in it
function focusCommentInput() {
    const commentInput = document.getElementById("comment-input");

    if (!commentInput) {
        return;
    }

    commentInput.scrollIntoView({
        behavior: "smooth",
        block: "center"
    });

    commentInput.focus();
}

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
    // Which of the talk panel's tabs a phone shows
    const [talkTab, setTalkTab] = useState("comments");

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

    // On a phone the print shrinks at the top as you scroll to the comments
    const { scale: printScale, y: printY, startRef: talkRef, targetRef: printRef } = useShrinkOnScroll();

    const caption = memory?.caption?.trim();
    // A short caption is handwritten on the print instead.
    const isWritten = Boolean(imageUrl) && Boolean(getPrintCaption(caption));
    const moodColor = getMoodColor(memory?.mood);
    const backdrop = memory && !memory.locked
        ? getAuraBackdrop(memory.vibeCounts, memory.vibeCount, moodColor)
        : null;

    const scrollToComments = () => {
        setTalkTab("comments");
        // After the comments tab shows
        requestAnimationFrame(focusCommentInput);
    };

    // Scroll to comments when arriving with #comment-input
    useEffect(() => {
        if (!memory || window.location.hash !== "#comment-input") {
            return;
        }

        // The comments tab is shown when the page opens
        const timeout = setTimeout(focusCommentInput, 200);

        return () => clearTimeout(timeout);
    }, [memory]);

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

    const details = [memory.location, formatRelativeTime(memory.createdAt)].filter(Boolean).join(" · ");
    const nameLink = (
        <Link
            to={`/u/${encodeURIComponent(memory.user.username)}`}
            className={`transition ${isLocked || imageUrl ? "hover:text-purple-700" : "hover:text-purple-300"}`}
        >
            {memory.user.name}
        </Link>
    );

    const backButton = (
        <button
            type="button"
            onClick={() => navigate(-1)}
            className="-ml-2 inline-flex h-10 items-center gap-1.5 rounded-full px-2 text-sm font-medium text-zinc-400 transition hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-500/50"
        >
            <FiArrowLeft aria-hidden="true" className="text-lg" />
            Back
        </button>
    );

    // The owner's Edit and Delete, in a row or (beside the print) a column
    const ownerButtons = (className = "") => isOwner && (
        <div className={`flex shrink-0 items-center ${className}`}>
            {canEdit && (
                <button
                    type="button"
                    onClick={() => navigate(`/memory/${memory.id}/edit`)}
                    aria-label="Edit Echo"
                    title="Edit Echo"
                    className="flex h-10 w-10 items-center justify-center rounded-full text-lg text-zinc-400 transition hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-500/50"
                >
                    <FiEdit2 aria-hidden="true" />
                </button>
            )}

            <button
                type="button"
                onClick={() => setShowDeleteConfirmation(true)}
                disabled={isDeleting}
                aria-label="Delete Echo"
                title="Delete Echo"
                className="flex h-10 w-10 items-center justify-center rounded-full text-lg text-zinc-400 transition hover:bg-red-500/10 hover:text-red-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500/50"
            >
                <FiTrash2 aria-hidden="true" />
            </button>
        </div>
    );

    // A friend's Echo before you post: the same undeveloped print as in the Feed
    if (isLocked) {
        return (
            <div className={`mx-auto px-4 pb-10 pt-4 sm:px-6 sm:pt-8 ${PRINT_COLUMN}`}>
                <h1 className="sr-only">{memory.user.name}'s Echo</h1>
                <div className="mb-4">{backButton}</div>
                <LockedPrint
                    memory={memory}
                    name={nameLink}
                    details={details}
                    onCreate={() => navigate("/create")}
                />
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
        // Clipped without scrolling, so the print can stay in view
        <div className="relative isolate overflow-clip">
            {/* The page glows softly in the Echo's vibe colours */}
            {backdrop && (
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 -z-10"
                    style={{
                        background: backdrop,
                        // Fades in below the navbar, so there's no edge
                        maskImage: "linear-gradient(to bottom, transparent, #000 14rem)",
                        WebkitMaskImage: "linear-gradient(to bottom, transparent, #000 14rem)"
                    }}
                />
            )}

            {imageUrl ? (
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`mx-auto px-4 pb-10 pt-4 sm:px-6 sm:pb-14 sm:pt-8 lg:max-w-[62rem] lg:pt-6 ${PRINT_COLUMN} ${PRINT_HEIGHT}`}
                >
                    {/* Back, and the owner's Edit and Delete; on a computer
                        they're beside the print instead */}
                    <div className="mb-4 flex items-center justify-between lg:hidden">
                        {backButton}
                        {ownerButtons("-mr-2")}
                    </div>

                    {/* Delete confirmation */}
                    {showDeleteConfirmation && (
                        <div className="mb-5 rounded-2xl border border-red-500/20 bg-red-500/5 p-4 sm:p-5">
                            <h2 className="font-semibold text-white">
                                Delete this Echo?
                            </h2>

                            <p className="mt-2 text-sm text-zinc-400">
                                This action cannot be undone. The Echo and its photo
                                will be permanently removed.
                            </p>

                            <div className="mt-4 flex gap-3">
                                <button
                                    type="button"
                                    onClick={() => setShowDeleteConfirmation(false)}
                                    disabled={isDeleting}
                                    className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm text-zinc-300 transition hover:border-white/20 hover:text-white"
                                >
                                    Cancel
                                </button>

                                <button
                                    type="button"
                                    onClick={handleDelete}
                                    disabled={isDeleting}
                                    className="rounded-full bg-red-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    {isDeleting ? "Deleting..." : "Delete Echo"}
                                </button>
                            </div>
                        </div>
                    )}

                    {/* The Echo as one print, as in the Feed: who, where and
                        when on the top edge, the caption handwritten, then
                        the song, the words and the vibes on the paper */}
                    <div ref={talkRef} className="lg:grid lg:grid-cols-[calc(var(--print-h)*0.75)_minmax(0,26rem)] lg:items-start lg:justify-center lg:gap-10">
                    <motion.article
                        ref={printRef}
                        style={{ scale: printScale, y: printY }}
                        className="origin-top lg:sticky lg:top-6"
                    >
                        {/* On a computer: Back, Edit and Delete in a column
                            beside the print, so nothing sits above it */}
                        <div className="absolute right-full top-0 mr-2 hidden flex-col items-center gap-1 lg:flex">
                            <button
                                type="button"
                                onClick={() => navigate(-1)}
                                aria-label="Back"
                                title="Back"
                                className="flex h-10 w-10 items-center justify-center rounded-full text-lg text-zinc-400 transition hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-500/50"
                            >
                                <FiArrowLeft aria-hidden="true" />
                            </button>
                            {ownerButtons("flex-col gap-1")}
                        </div>

                        <EchoPhoto
                            maxHeight="var(--print-h)"
                            image={imageUrl}
                            selfie={memory.selfie}
                            caption={caption}
                            alt={caption || ""}
                            header={
                                <header className="flex min-w-0 flex-1 items-center gap-2.5">
                                    <UserAvatar user={memory.user} size="sm" />
                                    <h1 className="min-w-0 max-w-[55%] shrink-0 truncate font-semibold text-[#26263A]">{nameLink}</h1>
                                    {details && (
                                        <p className="ml-auto min-w-0 truncate pr-[0.2em] font-hand text-lg font-semibold text-zinc-500">
                                            {details}
                                        </p>
                                    )}
                                </header>
                            }
                        >
                            <div className="echo-paper flex flex-col gap-2 pb-4">
                                <MoodSongStrip memory={memory} onPaper />
                                {caption && !isWritten && (
                                    <p className="whitespace-pre-line wrap-break-word px-1 pt-1 text-lg leading-relaxed text-zinc-800">
                                        {caption}
                                    </p>
                                )}
                                <MemoryActions
                                    memory={memory}
                                    isOwnEcho={isOwner}
                                    onComment={scrollToComments}
                                />
                            </div>
                        </EchoPhoto>
                    </motion.article>

                    {/* Who sent which vibe and the comments: beside the
                        print on a computer, a sheet under it on a phone */}
                    <EchoTalk
                        memory={memory}
                        tab={talkTab}
                        onTab={setTalkTab}
                        className="relative z-10 -mx-2 mt-6 sm:mx-0 lg:sticky lg:top-6 lg:mt-0"
                    />
                    </div>
                </motion.div>
            ) : (
                <motion.div
                    initial={{
                        opacity: 0,
                        y: 20
                    }}
                    animate={{
                        opacity: 1,
                        y: 0
                    }}
                    className="mx-auto max-w-2xl px-4 pb-10 pt-4 sm:px-6 sm:pb-14 sm:pt-8"
                >
                    {/* Back */}
                    <button
                        type="button"
                        onClick={() => navigate(-1)}
                        className="-ml-2 mb-4 inline-flex h-10 items-center gap-1.5 rounded-full px-2 text-sm font-medium text-zinc-400 transition hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-500/50"
                    >
                        <FiArrowLeft aria-hidden="true" className="text-lg" />
                        Back
                    </button>

                    {/* The Echo, straight on the page: who, the photo with its aura,
                        their mood and song, their words, the vibes, then the talk */}
                    <article>
                        {/* Who, where and when, with the owner's actions */}
                        <header className="flex items-center gap-3.5 sm:gap-4">
                            {/* Ringed in their mood's colour */}
                            <UserAvatar
                                user={memory.user}
                                size="md"
                                className="sm:h-14 sm:w-14"
                                style={moodColor ? { boxShadow: `0 0 0 2px #0B0B10, 0 0 0 4px ${moodColor}` } : undefined}
                            />

                            <div className="min-w-0 flex-1">
                                <div className="flex min-w-0 flex-wrap items-baseline gap-x-2">
                                    <h1 className="min-w-0 truncate text-lg font-semibold leading-tight tracking-tight text-white sm:text-xl">
                                        <Link
                                            to={`/u/${encodeURIComponent(memory.user.username)}`}
                                            className="transition hover:text-purple-300"
                                        >
                                            {memory.user.name}
                                        </Link>
                                    </h1>
                                    <span className="shrink-0 text-sm text-zinc-500">
                                        {formatRelativeTime(memory.createdAt)}
                                    </span>
                                </div>

                                {memory.location && (
                                    <p className="mt-1 flex min-w-0 items-center gap-1.5 text-sm text-zinc-400 sm:text-[15px]">
                                        <FiMapPin aria-hidden="true" className="shrink-0 text-zinc-500" />
                                        <span className="truncate">{memory.location}</span>
                                    </p>
                                )}
                            </div>

                            {/* Edit and Delete buttons */}
                            {isOwner && (
                                <div className="-mr-2 flex shrink-0 items-center">
                                    {canEdit && (
                                        <button
                                            type="button"
                                            onClick={() => navigate(`/memory/${memory.id}/edit`)}
                                            aria-label="Edit Echo"
                                            title="Edit Echo"
                                            className="flex h-10 w-10 items-center justify-center rounded-full text-lg text-zinc-400 transition hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-500/50"
                                        >
                                            <FiEdit2 aria-hidden="true" />
                                        </button>
                                    )}

                                    <button
                                        type="button"
                                        onClick={() => setShowDeleteConfirmation(true)}
                                        disabled={isDeleting}
                                        aria-label="Delete Echo"
                                        title="Delete Echo"
                                        className="flex h-10 w-10 items-center justify-center rounded-full text-lg text-zinc-400 transition hover:bg-red-500/10 hover:text-red-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500/50"
                                    >
                                        <FiTrash2 aria-hidden="true" />
                                    </button>
                                </div>
                            )}
                        </header>

                        {/* Delete confirmation */}
                        {showDeleteConfirmation && (
                            <div className="mt-5 rounded-2xl border border-red-500/20 bg-red-500/5 p-4 sm:p-5">
                                <h2 className="font-semibold text-white">
                                    Delete this Echo?
                                </h2>

                                <p className="mt-2 text-sm text-zinc-400">
                                    This action cannot be undone. The Echo and its photo
                                    will be permanently removed.
                                </p>

                                <div className="mt-4 flex gap-3">
                                    <button
                                        type="button"
                                        onClick={() => setShowDeleteConfirmation(false)}
                                        disabled={isDeleting}
                                        className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm text-zinc-300 transition hover:border-white/20 hover:text-white"
                                    >
                                        Cancel
                                    </button>

                                    <button
                                        type="button"
                                        onClick={handleDelete}
                                        disabled={isDeleting}
                                        className="rounded-full bg-red-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-50"
                                    >
                                        {isDeleting ? "Deleting..." : "Delete Echo"}
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* What they shared: the photo and its record, as one */}
                        <div className="mt-5 flex flex-col gap-3 sm:mt-6 sm:gap-4">
                            {/* The photo, backlit by the vibe aura; without a
                                photo the aura sits behind the record instead */}
                            {imageUrl ? (
                                <>
                                    <VibeAura memory={memory}>
                                        <EchoPhoto
                                            image={imageUrl}
                                            selfie={memory.selfie}
                                            caption={caption}
                                            alt={caption || ""}
                                        />
                                    </VibeAura>

                                    <MoodSongStrip memory={memory} size="lg" />
                                </>
                            ) : (
                                <VibeAura memory={memory} rounded="rounded-2xl">
                                    {/* Opaque, so the glow stays behind the record */}
                                    <div className="rounded-2xl bg-[#0B0B10] sm:rounded-[1.375rem]">
                                        <MoodSongStrip memory={memory} size="lg" />
                                    </div>
                                </VibeAura>
                            )}
                        </div>

                        {/* Their words, then who gave vibes, React and Comment */}
                        <div className="mt-6 flex flex-col gap-4 sm:mt-8 sm:gap-5">
                            {caption && !isWritten && (
                                <p className="whitespace-pre-line wrap-break-word text-xl leading-relaxed tracking-tight text-white sm:text-2xl">
                                    {caption}
                                </p>
                            )}

                            {/* Lined up with the text: the vibe button pulls left */}
                            <MemoryActions
                                memory={memory}
                                isOwnEcho={isOwner}
                                onComment={scrollToComments}
                                className="pl-2"
                            />
                        </div>

                        {/* The conversation */}
                        <div className="mt-6 border-t border-white/10 pt-7 sm:mt-8 sm:pt-9">
                            <CommentsSection memory={memory} />
                        </div>
                    </article>
                </motion.div>
            )}
        </div>
    );
}

export default MemoryDetails;