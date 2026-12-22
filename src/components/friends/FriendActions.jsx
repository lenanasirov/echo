import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { FiCheck, FiChevronDown, FiClock, FiMoreHorizontal, FiUserCheck, FiUserMinus, FiUserPlus, FiX } from "react-icons/fi";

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
    remove: FiUserMinus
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
    // Remove friend and Cancel request: outlined in red, so they read
    // as buttons without competing with the main action.
    subtle: `
        border
        border-red-400/30
        bg-red-500/5
        text-red-300
        hover:border-red-400/60
        hover:bg-red-500/10
        hover:text-red-200
    `
};

// A short line under an action in the status menu.
const MENU_HINTS = {
    remove: "Stop sharing Echoes",
    cancel: "Withdraw your request"
};

const STATUS_CHIPS = {
    [FRIENDSHIP_STATUS.FRIENDS]: { icon: FiUserCheck, label: "Friends" },
    [FRIENDSHIP_STATUS.PENDING_OUTGOING]: { icon: FiClock, label: "Requested" }
};

// Small buttons for a one-line row (requests): Decline is a round ✕
// and Cancel request is just "Cancel".
const COMPACT_BASE = `
    inline-flex
    h-9
    items-center
    justify-center
    gap-1.5
    whitespace-nowrap
    rounded-full
    text-sm
    font-medium
    transition
    disabled:cursor-not-allowed
    disabled:opacity-50
`;

const COMPACT_LABELS = {
    cancel: "Cancel"
};

const COMPACT_ICON_ONLY = new Set(["decline"]);

const ALIGN = {
    // Stacked under the user on small screens, right-aligned beside it on
    // larger ones.
    end: {
        wrapper: "w-full sm:w-auto items-stretch sm:items-end",
        buttons: "w-full sm:w-auto [&>*]:flex-1 sm:[&>*]:flex-none",
        error: "text-left sm:text-right"
    },
    // Beside the user on every screen.
    inline: {
        wrapper: "shrink-0 items-end",
        buttons: "",
        error: "max-w-48 text-right"
    },
    center: {
        wrapper: "items-center",
        buttons: "justify-center",
        error: "text-center"
    }
};

/**
 * The relationship (Friends, Requested) as a button that opens a small
 * menu holding the action that ends it (Remove friend, Cancel request),
 * so that action is never one click away. Escape, Tab and a click
 * outside close the menu. With `iconOnly`, the button is a round "more"
 * button labelled by the chip's label, and the menu opens to its left.
 */
function StatusMenu({ chip, action, disabled, pendingLabel, onSelect, iconOnly = false }) {
    const [open, setOpen] = useState(false);
    const menuId = useId();
    const containerRef = useRef(null);
    const buttonRef = useRef(null);
    const menuRef = useRef(null);
    const itemRef = useRef(null);
    // Opened with the keyboard: focus goes to the item. Opened with a
    // click: focus goes to the menu itself, so nothing looks selected.
    const openedByKeyboard = useRef(false);
    const Icon = ICONS[action.type];

    useEffect(() => {
        if (!open) {
            return undefined;
        }

        (openedByKeyboard.current ? itemRef.current : menuRef.current)?.focus();

        const handlePointerDown = (event) => {
            if (!containerRef.current?.contains(event.target)) {
                setOpen(false);
            }
        };

        document.addEventListener("pointerdown", handlePointerDown);
        return () => document.removeEventListener("pointerdown", handlePointerDown);
    }, [open]);

    const handleKeyDown = (event) => {
        if ((event.key === "ArrowDown" || event.key === "ArrowUp") && open) {
            event.preventDefault();
            itemRef.current?.focus();
        } else if (event.key === "Escape") {
            event.preventDefault();
            setOpen(false);
            buttonRef.current?.focus();
        } else if (event.key === "Tab") {
            setOpen(false);
        }
    };

    return (
        <div ref={containerRef} className="relative" onKeyDown={handleKeyDown}>
            <button
                ref={buttonRef}
                type="button"
                aria-haspopup="menu"
                aria-expanded={open}
                aria-controls={open ? menuId : undefined}
                disabled={disabled}
                onKeyDown={(event) => {
                    if (["Enter", " ", "ArrowDown"].includes(event.key)) {
                        openedByKeyboard.current = true;
                    }

                    if (event.key === "ArrowDown" && !open) {
                        event.preventDefault();
                        setOpen(true);
                    }
                }}
                onClick={(event) => {
                    // detail is 0 for a keyboard "click"
                    openedByKeyboard.current = event.detail === 0;
                    setOpen((value) => !value);
                }}
                aria-label={iconOnly ? (disabled && pendingLabel ? pendingLabel : chip.label) : undefined}
                className={iconOnly
                    ? "flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-zinc-400 transition hover:bg-white/5 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 disabled:cursor-not-allowed disabled:opacity-50"
                    : `${BUTTON_BASE} border border-purple-400/25 bg-purple-500/10 text-purple-100 hover:border-purple-400/50 hover:bg-purple-500/20`}
            >
                <chip.icon aria-hidden="true" size={iconOnly ? 20 : undefined} />
                {!iconOnly && (disabled && pendingLabel ? pendingLabel : chip.label)}
                {!iconOnly && (
                    <FiChevronDown
                        aria-hidden="true"
                        className={`-mr-1 transition ${open ? "rotate-180" : ""}`}
                    />
                )}
            </button>

            {open && (
                <div
                    ref={menuRef}
                    id={menuId}
                    role="menu"
                    aria-label={chip.label}
                    tabIndex={-1}
                    className={iconOnly
                        ? "absolute right-0 top-full z-20 mt-1 rounded-xl border border-white/10 bg-[#1C1C26] p-1 text-left shadow-xl shadow-black/60 outline-none"
                        : "absolute left-1/2 top-full z-20 mt-2 w-56 -translate-x-1/2 rounded-2xl border border-white/10 bg-[#1C1C26] p-1.5 text-left shadow-2xl shadow-black/60 outline-none"}
                >
                    {iconOnly ? (
                        <button
                            ref={itemRef}
                            type="button"
                            role="menuitem"
                            onClick={() => {
                                setOpen(false);
                                onSelect();
                            }}
                            className="flex w-full items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium text-red-300 outline-none transition hover:bg-red-500/10 hover:text-red-200 focus-visible:bg-red-500/10"
                        >
                            {Icon && <Icon size={15} aria-hidden="true" />}
                            {action.label}
                        </button>
                    ) : (
                    <button
                        ref={itemRef}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                            setOpen(false);
                            onSelect();
                        }}
                        className="group flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left outline-none transition hover:bg-white/5 focus-visible:bg-white/5"
                    >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-red-500/10 text-red-300 transition group-hover:bg-red-500/20">
                            {Icon && <Icon size={15} aria-hidden="true" />}
                        </span>
                        <span className="min-w-0">
                            <span className="block text-sm font-medium text-red-300 group-hover:text-red-200">
                                {action.label}
                            </span>
                            {MENU_HINTS[action.type] && (
                                <span className="block text-xs text-zinc-500">
                                    {MENU_HINTS[action.type]}
                                </span>
                            )}
                        </span>
                    </button>
                    )}
                </div>
            )}
        </div>
    );
}

/**
 * The friend actions for one user, based on the friendship status the
 * backend returned. onStatusChange receives the new status after the
 * backend confirms an action, or null when the status must be reloaded.
 *
 * Set showStatus to label the relationship (Friends, Requested) next to
 * the action, as search results and profiles do. With asMenu as well, the
 * label is a button whose menu holds the action instead (profiles). With
 * asMoreMenu, a single action sits in the menu of a round "more" button,
 * for compact lists (the friends list). With compact, small buttons sit
 * beside the user on every screen (requests).
 */
function FriendActions({
    user,
    status,
    onStatusChange,
    align = "end",
    showStatus = false,
    asMenu = false,
    asMoreMenu = false,
    compact = false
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
    const moreChip = asMoreMenu && actions.length === 1
        ? { icon: FiMoreHorizontal, label: `More options for ${user.name}` }
        : null;
    const chip = moreChip ?? (showStatus ? STATUS_CHIPS[status] : null);
    const layout = moreChip
        ? ALIGN.center
        : compact ? ALIGN.inline : (ALIGN[align] ?? ALIGN.end);
    const menuAction = (asMenu || moreChip) && chip && actions.length === 1 ? actions[0] : null;

    if (actions.length === 0 && !chip) {
        return null;
    }

    return (
        <div className={`flex flex-col gap-2 ${layout.wrapper}`}>
            <div className={`flex items-center gap-2 ${layout.buttons}`}>
                {menuAction ? (
                    <StatusMenu
                        chip={chip}
                        action={menuAction}
                        disabled={isLoading}
                        pendingLabel={pendingType ? PENDING_LABELS[pendingType] : null}
                        iconOnly={Boolean(moreChip)}
                        onSelect={() =>
                            menuAction.confirm
                                ? setIsConfirmingRemove(true)
                                : run(menuAction.type)
                        }
                    />
                ) : chip && (
                    <span className="inline-flex items-center justify-center gap-1.5 rounded-full bg-purple-500/10 px-3 py-2 text-sm font-medium text-purple-200">
                        <chip.icon aria-hidden="true" />
                        {chip.label}
                    </span>
                )}

                {!menuAction && actions.map((action) => {
                    const Icon = ICONS[action.type];
                    const isThisPending = isLoading && pendingType === action.type;
                    const variant = action.primary
                        ? "primary"
                        : action.type === "remove" || action.type === "cancel"
                            ? (chip ? "subtle" : "secondary")
                            : "secondary";

                    const iconOnly = compact && COMPACT_ICON_ONLY.has(action.type);
                    const label = isThisPending
                        ? PENDING_LABELS[action.type]
                        : (compact && COMPACT_LABELS[action.type]) || action.label;
                    const size = compact
                        ? `${COMPACT_BASE} ${iconOnly ? "w-9" : "px-4"}`
                        : BUTTON_BASE;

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
                            aria-label={compact && (iconOnly || COMPACT_LABELS[action.type])
                                ? `${action.label}: ${user.name}`
                                : undefined}
                            title={iconOnly ? action.label : undefined}
                            className={`${size} ${VARIANTS[variant]}`}
                        >
                            {Icon && !(compact && action.type === "cancel") && <Icon aria-hidden="true" />}
                            {!iconOnly && label}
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
