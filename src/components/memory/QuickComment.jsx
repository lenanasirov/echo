import { useId, useState } from "react";
import { useDispatch, useSelector } from "react-redux";

import UserAvatar from "../friends/UserAvatar";
import { useAuth } from "../../hooks/useAuth";
import {
    createMemoryComment,
    selectCreateCommentLoading
} from "../../store/slices/memoriesSlice";

/**
 * "Add a comment…" under an Echo on the Feed: your photo, a one-line box
 * and Post (shown once there's something to post). Enter posts. The new
 * comment becomes the Echo's latest comment straight away.
 */
function QuickComment({ memory }) {
    const dispatch = useDispatch();
    const { user } = useAuth();
    const inputId = useId();
    const isPosting = useSelector((state) => selectCreateCommentLoading(state, memory?.id));
    const [text, setText] = useState("");
    const [error, setError] = useState("");

    if (!memory || memory.locked || !user) {
        return null;
    }

    const content = text.trim();

    const post = async () => {
        if (!content || isPosting) {
            return;
        }

        setError("");

        try {
            await dispatch(createMemoryComment({ memoryId: memory.id, content })).unwrap();
            setText("");
        } catch (postError) {
            setError(typeof postError === "string" && postError ? postError : "Couldn't post your comment.");
        }
    };

    return (
        <form
            // Inside a card, a click or key would otherwise open the Echo.
            onClick={(event) => event.stopPropagation()}
            onKeyDown={(event) => event.stopPropagation()}
            onSubmit={(event) => {
                event.preventDefault();
                post();
            }}
            className="mt-3"
        >
            <div className="flex items-center gap-3">
                <UserAvatar user={user} size="tab" />

                <label htmlFor={inputId} className="sr-only">
                    Add a comment
                </label>
                <input
                    id={inputId}
                    type="text"
                    value={text}
                    onChange={(event) => setText(event.target.value)}
                    disabled={isPosting}
                    placeholder="Add a comment…"
                    autoComplete="off"
                    className="min-w-0 flex-1 bg-transparent py-1.5 text-base sm:text-sm text-white outline-none paper:text-[#26263A] placeholder:text-zinc-500 disabled:opacity-60"
                />

                {content && (
                    <button
                        type="submit"
                        disabled={isPosting}
                        className="shrink-0 rounded-full px-2 py-1 text-sm font-semibold text-purple-300 transition hover:text-purple-200 paper:text-purple-700 paper:hover:text-purple-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-500/50 disabled:opacity-50"
                    >
                        {isPosting ? "Posting…" : "Post"}
                    </button>
                )}
            </div>

            {error && (
                <p role="alert" className="mt-1 text-xs text-red-400">
                    {error}
                </p>
            )}
        </form>
    );
}

export default QuickComment;
