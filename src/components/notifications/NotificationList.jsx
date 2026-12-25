import { useCallback, useEffect, useState } from "react";
import { useDispatch, useSelector, useStore } from "react-redux";
import { Link } from "react-router-dom";
import { FiBell, FiCheck, FiMusic } from "react-icons/fi";

import UserAvatar from "../friends/UserAvatar";
import InstaxImage from "../common/InstaxImage";
import formatRelativeTime from "../../utils/formatRelativeTime";
import {
    appendPage,
    countUnread,
    describeNotification,
    getAcceptOutcome,
    getNewestId,
    getNotificationBadge,
    getSongDetail,
    groupByDay,
    isHighlighted
} from "../../utils/notifications";
import {
    acceptFriendRequest,
    selectIsFriendActionLoading
} from "../../store/slices/friendsSlice";
import { getNotifications } from "../../services/notificationService";
import {
    fetchUnreadCount,
    markNotificationsRead,
    selectUnreadNotificationCount
} from "../../store/slices/notificationsSlice";

function errorMessage(error, fallback) {
    return error.response?.data?.message || fallback;
}

const OUTCOME_TEXT = {
    friends: "Friends",
    gone: "Request no longer available",
    error: "Couldn't accept. Try again."
};

/**
 * Accepts a friend request without leaving the list, through the same
 * action as the Friends page, so friends, requests and the Feed reload.
 */
function AcceptRequestButton({ actor }) {
    const dispatch = useDispatch();
    const isAccepting = useSelector((state) => selectIsFriendActionLoading(state, actor.id));
    const [outcome, setOutcome] = useState(null);

    const accept = async () => {
        const result = await dispatch(acceptFriendRequest({ userId: actor.id }));

        // A click while another action for this user runs is skipped.
        if (result.meta.condition) {
            return;
        }

        const next = getAcceptOutcome(acceptFriendRequest.rejected.match(result) ? result.payload : null);
        setOutcome(next);

        if (next !== "error") {
            dispatch(fetchUnreadCount());
        }
    };

    if (outcome === "friends" || outcome === "gone") {
        return (
            <span
                role="status"
                className={`relative z-10 inline-flex shrink-0 items-center gap-1.5 text-sm ${
                    outcome === "friends" ? "text-purple-300" : "max-w-28 text-right text-xs text-zinc-500"
                }`}
            >
                {outcome === "friends" && <FiCheck aria-hidden="true" />}
                {OUTCOME_TEXT[outcome]}
            </span>
        );
    }

    return (
        <span className="relative z-10 flex shrink-0 flex-col items-end gap-1">
            <button
                type="button"
                onClick={accept}
                disabled={isAccepting}
                aria-label={`Accept ${actor.name || actor.username}'s friend request`}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-linear-to-r from-purple-500 to-pink-500 px-3.5 py-1.5 text-sm font-medium text-white transition hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple-400 disabled:cursor-wait disabled:opacity-60"
            >
                <FiCheck aria-hidden="true" />
                {isAccepting ? "Accepting…" : "Accept"}
            </button>
            {outcome === "error" && (
                <span role="alert" className="text-xs text-red-300">
                    {OUTCOME_TEXT.error}
                </span>
            )}
        </span>
    );
}

// What the notification is about, on the right: your Echo as a tiny
// print (its song cover if the photo is missing). A friend's new Echo
// shows nothing here: the 📷 badge says it, and their photo may be locked.
function Thumbnail({ notification }) {
    const memory = notification.memory;
    const print = "@container block w-9 shrink-0 rotate-3 instax-paper instax-paper-sm rounded-[1px] shadow-md shadow-black/40";

    if (memory?.imageUrl) {
        return (
            <span aria-hidden="true" className={print}>
                <span className="block px-(--instax-side) pt-(--instax-top) pb-(--instax-bottom)">
                <InstaxImage src={memory.imageUrl} size="thumb" alt="" className="aspect-[46/62] w-full rounded-[1px] object-cover" />
                </span>
            </span>
        );
    }

    if (memory?.albumArtUrl) {
        return <img src={memory.albumArtUrl} alt="" className="h-10 w-10 shrink-0 rounded-[4px] object-cover" />;
    }

    return null;
}

function NotificationRow({ notification, highlighted, onNavigate }) {
    const { people, action, text, quote, detail, href, profileHref } = describeNotification(notification);
    const badge = getNotificationBadge(notification);
    const song = getSongDetail(notification);
    const avatar = (
        <span className="relative block">
            <UserAvatar user={notification.actor} size="sm" />
            {badge && (
                <span
                    aria-hidden="true"
                    className="absolute -bottom-1 -right-1.5 flex h-[1.375rem] w-[1.375rem] items-center justify-center rounded-full bg-[#1F1F2A] text-[13px] leading-none shadow-[0_0_0_2px_var(--surface,#15151D)]"
                >
                    {badge}
                </span>
            )}
        </span>
    );

    // The whole row opens the notification; the name and avatar sit
    // above that link and open the person's profile.
    return (
        <li
            className={`
                relative
                flex
                items-center
                gap-3
                rounded-2xl
                py-3
                pl-4
                pr-3
                transition
                hover:bg-white/5
                has-[.notification-link:focus-visible]:outline-2
                has-[.notification-link:focus-visible]:outline-purple-400
                ${highlighted ? "bg-purple-500/[0.08]" : ""}
            `}
        >
            {/* New ones: a dot at the left edge */}
            {highlighted && (
                <>
                    <span aria-hidden="true" className="absolute left-1 top-1/2 h-2 w-2 -translate-y-1/2 rounded-full bg-pink-500 shadow-[0_0_8px_rgba(236,72,153,0.7)]" />
                    <span className="sr-only">New: </span>
                </>
            )}

            {profileHref ? (
                <Link
                    to={profileHref}
                    onClick={onNavigate}
                    tabIndex={-1}
                    aria-hidden="true"
                    className="relative z-10 shrink-0 rounded-full"
                >
                    {avatar}
                </Link>
            ) : (
                <span className="shrink-0">{avatar}</span>
            )}

            <span className="min-w-0 flex-1">
                {/* One sentence; a comment's words follow the action
                    and stop at two lines */}
                <span className={`block text-sm text-pretty ${quote ? "line-clamp-2 wrap-break-word" : ""} ${highlighted ? "text-zinc-200" : "text-zinc-400"}`}>
                    {people.map((part, index) =>
                        part.type === "text" ? (
                            <span key={index}>{part.text}</span>
                        ) : part.href ? (
                            <Link
                                key={index}
                                to={part.href}
                                onClick={onNavigate}
                                className="relative z-10 font-semibold text-white transition hover:text-purple-300 focus-visible:rounded focus-visible:outline-2 focus-visible:outline-purple-400"
                            >
                                {part.name}
                            </Link>
                        ) : (
                            <span key={index} className="font-semibold text-white">
                                {part.name}
                            </span>
                        )
                    )}{" "}
                    <Link
                        to={href}
                        onClick={onNavigate}
                        aria-label={quote ? `${text}: “${quote}”` : detail ? `${text}: ${detail}` : text}
                        className="notification-link outline-none after:absolute after:inset-0 after:rounded-2xl"
                    >
                        {action}{quote && ":"}
                    </Link>
                    {quote && (
                        <span aria-hidden="true">{" "}“{quote}”</span>
                    )}
                </span>
                {song ? (
                    <span className="mt-1 flex min-w-0 items-center gap-1.5 text-sm">
                        <FiMusic aria-hidden="true" className="shrink-0 text-xs text-purple-300" />
                        <span className="sr-only">Song: </span>
                        <span className="truncate">
                            <span className="text-zinc-200">{song.title}</span>
                            {song.artist && <span className="text-zinc-500"> · {song.artist}</span>}
                        </span>
                    </span>
                ) : detail && (
                    <span className="mt-0.5 block truncate text-sm text-zinc-400">
                        {detail}
                    </span>
                )}
                <span className={`mt-1 block text-xs ${highlighted ? "text-pink-300/80" : "text-zinc-500"}`}>
                    <time dateTime={notification.createdAt}>
                        {formatRelativeTime(notification.createdAt)}
                    </time>
                </span>
            </span>

            <Thumbnail notification={notification} />

            {notification.type === "friend_request" && notification.actor?.id && (
                <AcceptRequestButton actor={notification.actor} />
            )}
        </li>
    );
}

function RowSkeleton() {
    return (
        <li className="flex items-center gap-3 px-3 py-3">
            <div className="h-10 w-10 shrink-0 animate-pulse rounded-full bg-white/10" />
            <div className="flex-1 space-y-2">
                <div className="h-3 w-3/4 animate-pulse rounded bg-white/10" />
                <div className="h-3 w-1/3 animate-pulse rounded bg-white/5" />
            </div>
        </li>
    );
}

function PillButton({ children = "Try again", ...props }) {
    return (
        <button
            type="button"
            {...props}
            className="rounded-full border border-white/10 px-4 py-2 text-sm font-medium text-white transition hover:bg-white/5 disabled:cursor-wait disabled:opacity-60"
        >
            {children}
        </button>
    );
}

/**
 * The newest notifications, loaded fresh each time the list is shown.
 * Showing them marks them read; the ones that were new stay highlighted
 * until the list is closed.
 */
function NotificationList({ onNavigate }) {
    const dispatch = useDispatch();
    const store = useStore();

    const [status, setStatus] = useState("loading");
    const [error, setError] = useState("");
    const [notifications, setNotifications] = useState([]);
    const [nextBefore, setNextBefore] = useState(null);
    const [unreadAtOpen, setUnreadAtOpen] = useState(0);
    const [moreStatus, setMoreStatus] = useState("idle");
    const [moreError, setMoreError] = useState("");
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        let active = true;

        getNotifications()
            .then((page) => {
                if (!active) {
                    return;
                }

                const unread = countUnread(page.notifications);

                setNotifications(page.notifications);
                setNextBefore(page.nextBefore);
                // Unread ones are always the newest, so the badge's count
                // also covers any on older pages.
                setUnreadAtOpen(Math.max(unread, selectUnreadNotificationCount(store.getState())));
                setStatus("ready");

                if (unread > 0) {
                    dispatch(markNotificationsRead(getNewestId(page.notifications)));
                } else {
                    dispatch(fetchUnreadCount());
                }
            })
            .catch((loadError) => {
                if (active) {
                    setError(errorMessage(loadError, "Couldn't load your notifications."));
                    setStatus("error");
                }
            });

        return () => {
            active = false;
        };
    }, [dispatch, store, attempt]);

    const loadMore = useCallback(async () => {
        setMoreStatus("loading");
        setMoreError("");

        try {
            const page = await getNotifications(nextBefore);
            setNotifications((shown) => appendPage(shown, page.notifications));
            setNextBefore(page.nextBefore);
            setMoreStatus("idle");
        } catch (loadError) {
            setMoreError(errorMessage(loadError, "Couldn't load more notifications."));
            setMoreStatus("error");
        }
    }, [nextBefore]);

    if (status === "loading") {
        return (
            <div role="status" aria-label="Loading notifications">
                <ul className="space-y-1">
                    <RowSkeleton />
                    <RowSkeleton />
                    <RowSkeleton />
                </ul>
            </div>
        );
    }

    if (status === "error") {
        return (
            <div className="flex flex-col items-center gap-4 px-4 py-10 text-center">
                <p role="alert" className="text-sm text-red-300">
                    {error}
                </p>
                <PillButton
                    onClick={() => {
                        setStatus("loading");
                        setError("");
                        setAttempt((value) => value + 1);
                    }}
                />
            </div>
        );
    }

    if (notifications.length === 0) {
        return (
            <div className="flex flex-col items-center px-4 py-10 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-purple-500/10 text-xl text-purple-300">
                    <FiBell aria-hidden="true" />
                </div>
                <p className="mt-4 font-semibold text-white">No notifications yet</p>
                <p className="mt-1 max-w-xs text-sm text-zinc-400 text-pretty">
                    Friend requests, vibes, comments and your friends' new Echoes will show up here.
                </p>
            </div>
        );
    }

    // Each row's place in the whole list, for which were new on opening
    const positions = new Map(notifications.map((notification, index) => [notification.id, index]));

    return (
        <div>
            {groupByDay(notifications).map((section) => (
                <section key={section.key} aria-labelledby={`notifications-${section.key}`} className="mt-2 first:mt-0">
                    <h3
                        id={`notifications-${section.key}`}
                        className="px-4 pb-1 pt-2 text-xs font-semibold uppercase tracking-[0.08em] text-zinc-500"
                    >
                        {section.label}
                    </h3>
                    <ul className="space-y-1">
                        {section.notifications.map((notification) => (
                            <NotificationRow
                                key={notification.id}
                                notification={notification}
                                highlighted={isHighlighted(notification, positions.get(notification.id), unreadAtOpen)}
                                onNavigate={onNavigate}
                            />
                        ))}
                    </ul>
                </section>
            ))}

            {nextBefore !== null && (
                <div className="mt-3 flex flex-col items-center gap-3 pb-2">
                    {moreStatus === "error" && (
                        <p role="alert" className="text-sm text-red-300">
                            {moreError}
                        </p>
                    )}
                    <PillButton
                        onClick={loadMore}
                        disabled={moreStatus === "loading"}
                    >
                        {moreStatus === "loading"
                            ? "Loading…"
                            : moreStatus === "error" ? "Try again" : "Load more"}
                    </PillButton>
                </div>
            )}
        </div>
    );
}

export default NotificationList;
