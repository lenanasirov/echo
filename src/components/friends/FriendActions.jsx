import { useCallback, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { FiCheck, FiClock, FiUserCheck, FiUserPlus, FiX } from "react-icons/fi";

import {
    sendFriendRequest,
    acceptFriendRequest,
    deleteFriendRequest,
    removeFriend,
    selectIsFriendActionLoading
} from "../../store/slices/friendsSlice";
import {
    FRIENDSHIP_STATUS,
    getFriendActions,
    getStatusAfterConflict
} from "../../utils/friendship";
import ConfirmDialog from "../common/ConfirmDialog";

const THUNKS = {
    send: sendFriendRequest,
    accept: acceptFriendRequest,
    decline: deleteFriendRequest,
    cancel: deleteFriendRequest,
    remove: removeFriend
};

const ICONS = {
    send: FiUserPlus,
    accept: FiCheck,
    decline: FiX,
    cancel: FiX,
    remove: null
};

const PENDING_LABELS = {
    send: "Sending...",
    accept: "Accepting...",
    decline: "Declining...",
    cancel: "Cancelling...",
    remove: "Removing..."
};

const BUTTON_BASE = `
    inline-flex
    items-center
    justify-center
    gap-2
    whitespace-nowrap
    rounded-full
    px-4
    py-2
    text-sm
    font-medium
    transition
    disabled:cursor-not-allowed
    disabled:opacity-50
`;

const VARIANTS = {
    primary: `
        bg-linear-to-r
        from-purple-500
        to-pink-500
        text-white
        hover:opacity-90
    `,
    secondary: `
        border
        border-white/10
        bg-white/5
        text-zinc-300
        hover:border-white/25
        hover:text-white
    `,
    subtle: `
        text-zinc-400
        hover:bg-white/5
        hover:text-red-300
    `
};

const STATUS_CHIPS = {
    [FRIENDSHIP_STATUS.FRIENDS]: { icon: FiUserCheck, label: "Friends" },
    [FRIENDSHIP_STATUS.PENDING_OUTGOING]: { icon: FiClock, label: "Requested" }
};

const ALIGN = {
    // Stacked under the user on small screens, right-aligned beside it on
    // larger ones.
    end: {
        wrapper: "w-full sm:w-auto items-stretch sm:items-end",
        buttons: "w-full sm:w-auto [&>*]:flex-1 sm:[&>*]:flex-none",
        error: "text-left sm:text-right"
    },
    center: {
        wrapper: "items-center",
        buttons: "justify-center",
        error: "text-center"
    }
};

/**
 * The friend actions for one user, based on the friendship status the
 * backend returned. onStatusChange receives the new status after the
 * backend confirms an action, or null when the status must be reloaded.
 *
 * Set showStatus to label the relationship (Friends, Requested) next to
 * the action, as search results and profiles do.
 */
function FriendActions({
    user,
    status,
    onStatusChange,
    align = "end",
    showStatus = false
}) {
    const dispatch = useDispatch();
    const isLoading = useSelector(
        (state) => selectIsFriendActionLoading(state, user.id)
    );

    const [error, setError] = useState("");
    const [pendingType, setPendingType] = useState(null);
    const [isConfirmingRemove, setIsConfirmingRemove] = useState(false);

    const run = async (type) => {
        setError("");
        setPendingType(type);

        try {
            const result = await dispatch(
                THUNKS[type]({ userId: user.id })
            ).unwrap();

            setIsConfirmingRemove(false);
            onStatusChange?.(result.status);
        } catch (rejection) {
            // A repeated click was skipped while the first one runs.
            if (rejection?.name === "ConditionError") {
                return;
            }

            setIsConfirmingRemove(false);
            setError(rejection?.message || "Something went wrong. Please try again.");

            if (rejection?.status === 404 || rejection?.status === 409) {
                onStatusChange?.(getStatusAfterConflict(rejection.code));
            }
        } finally {
            setPendingType(null);
        }
    };

    const closeConfirm = useCallback(() => setIsConfirmingRemove(false), []);

    const actions = getFriendActions(status);
    const chip = showStatus ? STATUS_CHIPS[status] : null;
    const layout = ALIGN[align] ?? ALIGN.end;

    if (actions.length === 0 && !chip) {
        return null;
    }

    return (
        <div className={`flex flex-col gap-2 ${layout.wrapper}`}>
            <div className={`flex items-center gap-2 ${layout.buttons}`}>
                {chip && (
                    <span className="inline-flex items-center justify-center gap-1.5 rounded-full bg-purple-500/10 px-3 py-2 text-sm font-medium text-purple-200">
                        <chip.icon aria-hidden="true" />
                        {chip.label}
                    </span>
                )}

                {actions.map((action) => {
                    const Icon = ICONS[action.type];
                    const isThisPending = isLoading && pendingType === action.type;
                    const variant = action.primary
                        ? "primary"
                        : action.type === "remove" || action.type === "cancel"
                            ? (chip ? "subtle" : "secondary")
                            : "secondary";

                    return (
                        <button
                            key={action.type}
                            type="button"
                            disabled={isLoading}
                            onClick={() =>
                                action.confirm
                                    ? setIsConfirmingRemove(true)
                                    : run(action.type)
                            }
                            className={`${BUTTON_BASE} ${VARIANTS[variant]}`}
                        >
                            {Icon && <Icon aria-hidden="true" />}
                            {isThisPending ? PENDING_LABELS[action.type] : action.label}
                        </button>
                    );
                })}
            </div>

            {error && (
                <p role="alert" className={`text-sm text-red-400 ${layout.error}`}>
                    {error}
                </p>
            )}

            <ConfirmDialog
                open={isConfirmingRemove}
                title={`Remove ${user.name}?`}
                description="You'll stop seeing each other's Echoes. You can send a new friend request later."
                confirmLabel="Remove friend"
                pendingLabel="Removing..."
                cancelLabel="Keep"
                isPending={isLoading && pendingType === "remove"}
                onConfirm={() => run("remove")}
                onCancel={closeConfirm}
            />
        </div>
    );
}

export default FriendActions;
