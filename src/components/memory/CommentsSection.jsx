import { useState, useEffect, useRef } from "react";
import { useSelector, useDispatch } from "react-redux";
import { Link, useLocation } from "react-router-dom";

import {
    FiArrowUp,
    FiEdit2,
    FiTrash2
} from "react-icons/fi";

import { 
    fetchMemoryComments,
    createMemoryComment,
    editMemoryComment,
    removeMemoryComment,
    selectCommentsLoading,
    selectCreateCommentLoading
} from "../../store/slices/memoriesSlice";

import { useAuth } from "../../hooks/useAuth";
import formatRelativeTime from "../../utils/formatRelativeTime";
import { getCommentAnchor, parseCommentHash } from "../../utils/notifications";

import UserAvatar from "../friends/UserAvatar";

/**
 * The comments under an Echo and the box to add one. `inPanel` is for the
 * Echo page's side panel: a small heading (only on a computer, where the
 * phone's tabs aren't shown), and on a computer the comments scroll in
 * the panel, above the box.
 */
function CommentsSection({ memory, inPanel = false }) {
    const [newComment, setNewComment] = useState("");
    const [editingCommentId, setEditingCommentId] = useState(null);
    const [editingText, setEditingText] = useState("");

    const dispatch = useDispatch();

    const { user } = useAuth();

    const isCommentsLoading = useSelector(
        (state) => selectCommentsLoading(state, memory?.id)
    );

    const isCreatingComment = useSelector(
        (state) => selectCreateCommentLoading(state, memory?.id)
    );

    const interactionStatus = useSelector(
        (state) => state.memories.interactionStatus
    );

    useEffect(() => {
        if (!memory?.id) {
            return;
        }

        dispatch(fetchMemoryComments(memory.id));
    }, [memory?.id, dispatch]);

    const comments = memory?.comments || [];
    const commentCount = memory?.commentCount ?? comments.length;

    // Arriving with #comment-12 (from a notification) scrolls to that
    // comment, focuses it and highlights it for a moment.
    const location = useLocation();
    const targetCommentId = parseCommentHash(location.hash);
    const scrolledToRef = useRef(null);
    const [fadedKey, setFadedKey] = useState(null);
    const hasTargetComment = !isCommentsLoading
        && comments.some((comment) => comment.id === targetCommentId);

    useEffect(() => {
        if (!hasTargetComment || scrolledToRef.current === location.key) {
            return undefined;
        }

        const element = document.getElementById(getCommentAnchor(targetCommentId));

        if (!element) {
            return undefined;
        }

        scrolledToRef.current = location.key;
        const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        element.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
        element.focus({ preventScroll: true });

        const timeout = setTimeout(() => setFadedKey(location.key), 3000);
        return () => clearTimeout(timeout);
    }, [hasTargetComment, targetCommentId, location.key]);

    const handleSubmit = () => {
        if (
            !newComment.trim() || 
            !user || 
            !memory || 
            isCreatingComment
        ){
            return;
        }

        dispatch(
            createMemoryComment({
                memoryId: memory.id,
                content: newComment.trim()
            })
        );

        setNewComment("");
    };

    const handleEditStart =(comment) => {
        setEditingCommentId(comment.id);
        setEditingText(comment.content);
    };
    
    const handleEditCancel = () => {
        setEditingCommentId(null);
        setEditingText("");
    };

    const handleEditSave = async (commentId) => {
        const commentKey = `${memory.id}-${commentId}`;
        const isSavingEdit = interactionStatus.comments.edit[commentKey] === "loading";

        if(!editingText.trim() || isSavingEdit){
            return;
        }

        try {
            await dispatch(
                editMemoryComment({
                    memoryId: memory.id,
                    commentId,
                    content: editingText.trim()
                })
            ).unwrap();

            setEditingCommentId(null);
            setEditingText("");
        } catch {
            // Keep edit mode open so the user can retry.
        }
    };

    const handleDelete = (commentId) => {
        const commentKey = `${memory.id}-${commentId}`;
        const isDeletingComment = interactionStatus.comments.delete[commentKey] === "loading";

        if (isDeletingComment) {
            return;
        }

        dispatch(
            removeMemoryComment({
                memoryId: memory.id,
                commentId
            })
        );
    };

    
    const handleKeyDown = (event) => {
        if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            handleSubmit();
        }
    };


    return (
        <section className={inPanel ? "flex min-h-0 flex-1 flex-col" : ""}>

            {/* Header, with the count beside it once there are some */}
            {inPanel ? (
                <h2 className="sr-only text-xs font-semibold uppercase tracking-[0.08em] text-zinc-400 lg:not-sr-only">
                    Comments{commentCount > 0 ? ` · ${commentCount}` : ""}
                </h2>
            ) : (
            <h2 className="flex items-center gap-2.5 text-xl font-semibold tracking-tight text-white sm:text-2xl">
                Comments
                {commentCount > 0 && (
                    <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-sm font-medium tracking-normal text-zinc-300">
                        {commentCount}
                    </span>
                )}
            </h2>
            )}

            {/* Comments; with none yet, the box below invites the first */}
            {(isCommentsLoading || comments.length > 0) && (
            <div className={inPanel ? "mt-2 space-y-5 lg:-mr-3 lg:mt-2 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:py-2 lg:pr-3" : "mt-5 space-y-6 sm:mt-6"}>

                {isCommentsLoading ? (
                    <div className="py-6 text-sm text-zinc-500">
                        Loading comments...
                    </div>
                ) : (
                    comments.map((comment) => {

                        const isCommentOwner =
                            comment.user.id === user?.id;

                        const isEditing =
                            editingCommentId === comment.id;

                        const commentKey = `${memory.id}-${comment.id}`;

                        const isSavingEdit = interactionStatus.comments.edit[commentKey] === "loading";
                        
                        const isDeletingComment = interactionStatus.comments.delete[commentKey] === "loading";

                        const isTarget = comment.id === targetCommentId;
                        const isHighlighted = isTarget && fadedKey !== location.key;

                        return (
                            <div
                                key={comment.id}
                                id={getCommentAnchor(comment.id)}
                                tabIndex={isTarget ? -1 : undefined}
                                className="
                                    group
                                    flex
                                    gap-3
                                    outline-none
                                    sm:gap-3.5
                                "
                            >

                                {/* Avatar */}
                                <UserAvatar
                                    user={comment.user}
                                    size="sm"
                                />

                                {/* Comment content: tinted for a moment
                                    when a notification led here */}
                                <div
                                    className={`
                                        -my-2
                                        -mr-3
                                        min-w-0
                                        flex-1
                                        rounded-2xl
                                        py-2
                                        pr-3
                                        transition-colors
                                        duration-1000
                                        ${isHighlighted ? "-ml-3 bg-purple-500/15 pl-3" : ""}
                                    `}
                                >

                                    {isEditing ? (

                                        /* Edit mode */
                                        <div>

                                            <input
                                                value={editingText}
                                                disabled={isSavingEdit}
                                                onChange={(event) =>
                                                    setEditingText(
                                                        event.target.value
                                                    )
                                                }
                                                onKeyDown={(event) => {

                                                    if (
                                                        event.key === "Enter" &&
                                                        !event.shiftKey
                                                    ) {
                                                        event.preventDefault();

                                                        handleEditSave(
                                                            comment.id
                                                        );
                                                    }

                                                    if (
                                                        event.key === "Escape"
                                                    ) {
                                                        handleEditCancel();
                                                    }
                                                }}
                                                autoFocus
                                                className="
                                                    w-full
                                                    rounded-xl
                                                    border
                                                    border-white/10
                                                    bg-black/20
                                                    px-3
                                                    py-2
                                                    text-base sm:text-sm
                                                    text-white
                                                    outline-none
                                                    transition
                                                    focus:border-purple-500/50
                                                "
                                            />

                                            <div
                                                className="
                                                    mt-3
                                                    flex
                                                    gap-2
                                                "
                                            >

                                                <button
                                                    type="button"
                                                    onClick={() => handleEditSave(comment.id)}
                                                    disabled={
                                                        !editingText.trim() ||
                                                        isSavingEdit
                                                    }
                                                    className="
                                                        rounded-full
                                                        bg-purple-500
                                                        px-3
                                                        py-1.5
                                                        text-xs
                                                        font-medium
                                                        text-white
                                                        transition
                                                        hover:bg-purple-600
                                                        disabled:cursor-not-allowed
                                                        disabled:opacity-50
                                                    "
                                                >
                                                    {isSavingEdit ? "Saving..." : "Save"}
                                                </button>

                                                <button
                                                    type="button"
                                                    onClick={handleEditCancel}
                                                    disabled={isSavingEdit}
                                                    className="
                                                        rounded-full
                                                        border
                                                        border-white/10
                                                        bg-white/5
                                                        px-3
                                                        py-1.5
                                                        text-xs
                                                        text-zinc-400
                                                        transition
                                                        hover:text-white
                                                    "
                                                >
                                                    Cancel
                                                </button>

                                            </div>

                                        </div>

                                    ) : (

                                        /* Normal comment */
                                        <>
                                            <div
                                                className="
                                                    flex
                                                    flex-wrap
                                                    items-center
                                                    justify-between
                                                    gap-x-2
                                                    gap-y-1
                                                "
                                            >

                                                {/* Name + timestamp */}
                                                <div
                                                    className="
                                                        flex
                                                        min-w-0
                                                        flex-wrap
                                                        items-baseline
                                                        gap-x-2
                                                    "
                                                >

                                                    <Link
                                                        to={`/u/${encodeURIComponent(comment.user.username)}`}
                                                        className="font-semibold text-white transition hover:text-purple-300"
                                                    >
                                                        {comment.user.name || `@${comment.user.username}`}
                                                    </Link>

                                                    <span
                                                        className="
                                                            text-xs
                                                            text-zinc-500
                                                        "
                                                    >
                                                        {formatRelativeTime(
                                                            comment.createdAt
                                                        )}
                                                    </span>

                                                </div>

                                                {/* Owner actions */}
                                                {isCommentOwner && (
                                                    <div
                                                        className="
                                                            flex
                                                            items-center
                                                            gap-1
                                                            opacity-100
                                                            transition
                                                            sm:opacity-0
                                                            sm:group-hover:opacity-100
                                                            sm:group-focus-within:opacity-100
                                                        "
                                                    >
                                                        <button
                                                            onClick={() => handleEditStart(comment)}
                                                            className="
                                                                rounded-full
                                                                p-1.5
                                                                text-zinc-500
                                                                transition
                                                                hover:bg-white/5
                                                                hover:text-purple-400
                                                            "
                                                            aria-label="Edit comment"
                                                        >
                                                            <FiEdit2 size={14} />
                                                        </button>
                                                
                                                        <button
                                                            onClick={() => handleDelete(comment.id)}
                                                            disabled={isDeletingComment}
                                                            className="
                                                                rounded-full
                                                                p-1.5
                                                                text-zinc-500
                                                                transition
                                                                hover:bg-red-500/10
                                                                hover:text-red-400
                                                            "
                                                            aria-label="Delete comment"
                                                        >
                                                            {isDeletingComment ? (
                                                                <span
                                                                    className="
                                                                        inline-block
                                                                        h-3.5
                                                                        w-3.5
                                                                        animate-spin
                                                                        rounded-full
                                                                        border-2
                                                                        border-white/20
                                                                        border-t-red-400
                                                                    "
                                                                />
                                                            ) : (
                                                                <FiTrash2 size={14} />
                                                            )}
                                                        </button>
                                                    </div>
                                                )}

                                            </div>

                                            {/* Comment text */}
                                            <p
                                                className="
                                                    mt-0.5
                                                    wrap-break-word
                                                    text-[15px]
                                                    leading-relaxed
                                                    text-zinc-200
                                                    sm:text-base
                                                "
                                            >
                                                {comment.content}
                                            </p>
                                        </>
                                    )}

                                </div>

                            </div>
                        );
                    })
                )}

            </div>
            )}

            {/* New comment: one box with their avatar, the text and a send button */}
            <div
                className={`
                    ${comments.length > 0 ? (inPanel ? "mt-4" : "mt-7") : inPanel ? "mt-3" : "mt-5"}
                    ${inPanel ? "shrink-0 bg-[#1E1E29] focus-within:bg-[#24242F]" : "bg-white/5 focus-within:bg-white/[0.07]"}
                    flex
                    items-center
                    gap-2
                    rounded-full
                    border
                    border-white/10
                    p-1.5
                    transition
                    focus-within:border-purple-500/50
                `}
            >
                <UserAvatar user={user} size="xs" />

                <input
                    id="comment-input"
                    disabled={isCreatingComment}
                    value={newComment}
                    onChange={(event) =>
                        setNewComment(event.target.value)
                    }
                    onKeyDown={handleKeyDown}
                    placeholder={comments.length > 0 ? "Add a comment..." : "Be the first to comment..."}
                    aria-label="Add a comment"
                    enterKeyHint="send"
                    className="
                        h-9
                        min-w-0
                        flex-1
                        bg-transparent
                        px-1.5
                        text-base sm:text-[15px]
                        text-white
                        outline-none
                        placeholder:text-zinc-500
                    "
                />

                <button
                    type="button"
                    onClick={handleSubmit}
                    disabled={
                        !newComment.trim() ||
                        !user ||
                        isCreatingComment
                    }
                    aria-label={isCreatingComment ? "Posting comment" : "Post comment"}
                    className="
                        flex
                        h-9
                        w-9
                        shrink-0
                        items-center
                        justify-center
                        rounded-full
                        bg-linear-to-r
                        from-purple-500
                        to-pink-500
                        text-white
                        transition
                        hover:scale-105
                        focus:outline-none
                        focus-visible:ring-2
                        focus-visible:ring-purple-300/60
                        disabled:scale-100
                        disabled:cursor-not-allowed
                        disabled:from-white/10
                        disabled:to-white/10
                        disabled:text-zinc-500
                        motion-reduce:transition-none
                        motion-reduce:hover:scale-100
                    "
                >
                    {isCreatingComment ? (
                        <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                    ) : (
                        <FiArrowUp aria-hidden="true" className="text-lg" />
                    )}
                </button>
            </div>

        </section>
    );
}

export default CommentsSection;