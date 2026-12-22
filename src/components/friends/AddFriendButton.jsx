import { useState } from "react";
import { useDispatch } from "react-redux";
import { FiCheck, FiClock, FiUserPlus } from "react-icons/fi";

import { sendFriendRequest } from "../../store/slices/friendsSlice";

const SIZES = {
    sm: "gap-1.5 px-3 py-1.5 text-xs",
    md: "h-9 gap-1.5 px-4 text-sm"
};

/**
 * A small Add button for someone the user may know. After Add it says
 * Requested; someone who had already asked the user becomes a friend
 * right away. size "md" matches the other buttons of a list row.
 */
function AddFriendButton({ person, size = "sm" }) {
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

    if (state === "sent" || state === "friends") {
        return (
            <span className={`flex shrink-0 items-center gap-1 text-zinc-400 ${size === "md" ? "text-sm" : "text-xs"}`}>
                {state === "sent"
                    ? <><FiClock aria-hidden="true" /> Requested</>
                    : <><FiCheck aria-hidden="true" /> Friends</>}
            </span>
        );
    }

    return (
        <button
            type="button"
            onClick={add}
            disabled={state === "sending"}
            className={`flex shrink-0 items-center rounded-full border border-purple-400/40 bg-purple-500/10 font-medium text-purple-200 ${SIZES[size] ?? SIZES.sm} transition hover:border-purple-300 hover:bg-purple-500/20 hover:text-white disabled:opacity-50`}
            aria-label={`Add ${person.name} as a friend`}
        >
            <FiUserPlus aria-hidden="true" />
            {state === "sending" ? "Adding..." : state === "failed" ? "Try again" : "Add"}
        </button>
    );
}

export default AddFriendButton;
