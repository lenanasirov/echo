import { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useSearchParams } from "react-router-dom";
import { FiInbox, FiSearch, FiSend, FiUsers, FiX } from "react-icons/fi";

import {
    fetchFriends,
    fetchFriendRequests
} from "../store/slices/friendsSlice";
import { useFriendSuggestions } from "../hooks/useFriendSuggestions";
import { searchUsers } from "../services/friendService";
import {
    FRIENDSHIP_STATUS,
    SEARCH_MIN_LENGTH,
    createLatestRequestTracker,
    normalizeSearchQuery
} from "../utils/friendship";
import formatRelativeTime from "../utils/formatRelativeTime";
import UserRow, { UserList, UserRowSkeleton } from "../components/friends/UserRow";
import FriendActions from "../components/friends/FriendActions";
import AddFriendButton from "../components/friends/AddFriendButton";

const TABS = [
    { id: "friends", label: "Friends" },
    { id: "requests", label: "Requests" },
    { id: "find", label: "Find" }
];

const SEARCH_DELAY_MS = 300;

// The search box takes focus only with a mouse or trackpad: on a touch
// screen that would open the keyboard over the suggestions.
function canAutoFocus() {
    return typeof window !== "undefined"
        && window.matchMedia?.("(pointer: fine)").matches === true;
}

function formatFriendsSince(date) {
    if (!date) {
        return null;
    }

    return `since ${new Date(date).toLocaleDateString(undefined, {
        month: "short",
        year: "numeric"
    })}`;
}

function SkeletonList({ count = 3 }) {
    return (
        <UserList className="mt-4 sm:mt-6" aria-label="Loading">
            {Array.from({ length: count }, (_, index) => (
                <UserRowSkeleton key={index} />
            ))}
        </UserList>
    );
}

function EmptyPanel({ icon: Icon, title, description, action }) {
    return (
        <div className="mt-10 flex flex-col items-center px-6 text-center sm:mt-14">
            <Icon aria-hidden="true" className="text-2xl text-zinc-600" />
            <p className="mt-3 font-medium text-zinc-200">{title}</p>
            {description && (
                <p className="mt-1 max-w-xs text-sm text-zinc-500">{description}</p>
            )}
            {action && <div className="mt-5">{action}</div>}
        </div>
    );
}

function ErrorBanner({ children }) {
    return (
        <p
            role="alert"
            className="mt-6 rounded-2xl border border-red-500/20 bg-red-500/5 px-4 py-3 text-sm text-red-300"
        >
            {children}
        </p>
    );
}

// The gradient button when finding friends is the next step; outlined
// where it is only one of the ways on.
function GoToFindButton({ onClick, outlined = false, children = "Find friends" }) {
    return (
        <button
            type="button"
            onClick={onClick}
            className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium transition ${outlined
                ? "border border-purple-400/40 text-purple-200 hover:border-purple-300 hover:text-white"
                : "bg-linear-to-r from-purple-500 to-pink-500 text-white hover:opacity-90"}`}
        >
            <FiSearch aria-hidden="true" />
            {children}
        </button>
    );
}

function FriendsTab({ onFind }) {
    const { friends, friendsStatus, friendsError } = useSelector(
        (state) => state.friends
    );

    const isFirstLoad =
        friends.length === 0 && (friendsStatus === "idle" || friendsStatus === "loading");

    return (
        <>
            {friendsError && <ErrorBanner>{friendsError}</ErrorBanner>}

            {isFirstLoad && <SkeletonList />}

            {friends.length === 0 && friendsStatus === "succeeded" && (
                <EmptyPanel
                    icon={FiUsers}
                    title="No friends yet"
                    description="Find the people you know and share your Echoes with them."
                    action={<GoToFindButton onClick={onFind} />}
                />
            )}

            {friends.length > 0 && (
                <UserList className="mt-4 sm:mt-6">
                    {friends.map((friend) => (
                        <UserRow
                            key={friend.id}
                            user={friend}
                            detail={formatFriendsSince(friend.friendsSince)}
                            inline
                        >
                            <FriendActions
                                user={friend}
                                status={FRIENDSHIP_STATUS.FRIENDS}
                                asMoreMenu
                            />
                        </UserRow>
                    ))}
                </UserList>
            )}
        </>
    );
}

function RequestSection({ title, requests, status }) {
    if (requests.length === 0) {
        return null;
    }

    return (
        <section className="mt-6 sm:mt-8">
            <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                {title}
                <span className="rounded-full bg-white/5 px-2 py-0.5 text-xs text-zinc-300">
                    {requests.length}
                </span>
            </h2>

            <UserList className="mt-3">
                {requests.map((request) => (
                    <UserRow
                        key={request.user.id}
                        user={request.user}
                        detail={formatRelativeTime(request.createdAt)}
                        inline
                    >
                        <FriendActions user={request.user} status={status} compact />
                    </UserRow>
                ))}
            </UserList>
        </section>
    );
}

function RequestsTab({ onFind }) {
    const { requests, requestsStatus, requestsError } = useSelector(
        (state) => state.friends
    );

    const isEmpty =
        requests.incoming.length === 0 && requests.outgoing.length === 0;
    const isFirstLoad =
        isEmpty && (requestsStatus === "idle" || requestsStatus === "loading");

    return (
        <>
            {requestsError && <ErrorBanner>{requestsError}</ErrorBanner>}

            {isFirstLoad && <SkeletonList count={2} />}

            {isEmpty && requestsStatus === "succeeded" && (
                <EmptyPanel
                    icon={FiInbox}
                    title="No pending requests"
                    description="Requests you send or receive will show up here."
                    action={<GoToFindButton onClick={onFind} outlined />}
                />
            )}

            <RequestSection
                title="Received"
                requests={requests.incoming}
                status={FRIENDSHIP_STATUS.PENDING_INCOMING}
            />

            <RequestSection
                title="Sent"
                requests={requests.outgoing}
                status={FRIENDSHIP_STATUS.PENDING_OUTGOING}
            />
        </>
    );
}

// People the user may know, shown before they search.
function Suggestions() {
    const friendCount = useSelector((state) => state.friends.friends.length);
    const suggestions = useFriendSuggestions({ enabled: true, reloadKey: friendCount });

    if (suggestions.length === 0) {
        return null;
    }

    return (
        <section className="mt-6 sm:mt-8" aria-labelledby="suggestions-title">
            <h2 id="suggestions-title" className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                People you may know
            </h2>

            <UserList className="mt-3">
                {suggestions.map((person) => (
                    <UserRow
                        key={person.id}
                        user={person}
                        detail={person.mutualFriends > 0
                            ? `${person.mutualFriends} mutual ${person.mutualFriends === 1 ? "friend" : "friends"}`
                            : null}
                        inline
                    >
                        <AddFriendButton person={person} size="md" />
                    </UserRow>
                ))}
            </UserList>
        </section>
    );
}

function FindTab() {
    const [text, setText] = useState("");
    const [autoFocus] = useState(canAutoFocus);

    // The latest finished search. Loading and empty states are derived
    // from whether it belongs to the current query.
    const [result, setResult] = useState({ query: "", users: [], error: "" });

    const tracker = useMemo(() => createLatestRequestTracker(), []);
    const query = normalizeSearchQuery(text);

    useEffect(() => {
        tracker.invalidate();

        if (!query) {
            return undefined;
        }

        const controller = new AbortController();

        const timer = setTimeout(async () => {
            const requestId = tracker.start();

            try {
                const users = await searchUsers(query, { signal: controller.signal });

                if (tracker.isLatest(requestId)) {
                    setResult({ query, users, error: "" });
                }
            } catch (searchError) {
                if (!tracker.isLatest(requestId) || controller.signal.aborted) {
                    return;
                }

                // Keep the previous results visible; only report the failure.
                setResult((previous) => ({
                    ...previous,
                    query,
                    error:
                        searchError.response?.data?.message ||
                        "Search failed. Check your connection and try again."
                }));
            }
        }, SEARCH_DELAY_MS);

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [query, tracker]);

    const isCurrent = Boolean(query) && result.query === query;
    const isSearching = Boolean(query) && !isCurrent;
    const error = isCurrent ? result.error : "";
    const results = query ? result.users : [];

    const updateResultStatus = async (userId, status) => {
        if (status) {
            setResult((previous) => ({
                ...previous,
                users: previous.users.map((user) =>
                    user.id === userId ? { ...user, friendshipStatus: status } : user
                )
            }));
            return;
        }

        // The friendship changed elsewhere: reload this search.
        try {
            const users = await searchUsers(query);
            setResult({ query, users, error: "" });
        } catch {
            // Keep the current results; the action already showed an error.
        }
    };

    return (
        <div className="mt-4 sm:mt-6">
            <label htmlFor="friend-search" className="sr-only">
                Search by name or username
            </label>

            <div className="relative">
                <FiSearch
                    aria-hidden="true"
                    className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500"
                />

                <input
                    id="friend-search"
                    type="text"
                    inputMode="search"
                    value={text}
                    onChange={(event) => setText(event.target.value)}
                    maxLength={50}
                    placeholder="Search by name or username"
                    autoComplete="off"
                    autoFocus={autoFocus}
                    className="
                        w-full
                        rounded-full
                        border
                        border-white/10
                        bg-[#15151D]
                        py-3
                        pl-11
                        pr-12
                        text-white
                        placeholder:text-zinc-500
                        transition
                        focus:border-purple-500
                        focus:outline-none
                    "
                />

                <div className="absolute right-3 top-1/2 flex -translate-y-1/2 items-center">
                    {isSearching ? (
                        <span
                            aria-label="Searching"
                            className="mr-1 h-4 w-4 animate-spin rounded-full border-2 border-white/20 border-t-purple-400"
                        />
                    ) : text && (
                        <button
                            type="button"
                            onClick={() => setText("")}
                            aria-label="Clear search"
                            className="rounded-full p-1.5 text-zinc-500 transition hover:bg-white/5 hover:text-white"
                        >
                            <FiX aria-hidden="true" />
                        </button>
                    )}
                </div>
            </div>

            {!query && text.trim() && (
                <p className="mt-3 px-4 text-sm text-zinc-500">
                    Keep typing: at least {SEARCH_MIN_LENGTH} characters.
                </p>
            )}

            {!text.trim() && <Suggestions />}

            {error && <ErrorBanner>{error}</ErrorBanner>}

            {isSearching && results.length === 0 && <SkeletonList count={2} />}

            {isCurrent && !error && results.length === 0 && (
                <EmptyPanel
                    icon={FiSend}
                    title={`No one matches “${query}”`}
                    description="Check the spelling, or try their username."
                />
            )}

            {query && results.length > 0 && (
                <UserList
                    aria-busy={isSearching}
                    className={`mt-4 transition sm:mt-6 ${isSearching ? "opacity-60" : ""}`}
                >
                    {results.map((user) => (
                        <UserRow key={user.id} user={user}>
                            <FriendActions
                                user={user}
                                status={user.friendshipStatus}
                                showStatus
                                onStatusChange={(status) => updateResultStatus(user.id, status)}
                            />
                        </UserRow>
                    ))}
                </UserList>
            )}
        </div>
    );
}

function Friends() {
    const dispatch = useDispatch();
    const [searchParams, setSearchParams] = useSearchParams();
    const { friends, requests } = useSelector((state) => state.friends);

    const requestedTab = searchParams.get("tab");
    const activeTab = TABS.some((tab) => tab.id === requestedTab)
        ? requestedTab
        : "friends";

    const counts = {
        friends: friends.length,
        requests: requests.incoming.length
    };

    const showTab = (id) => setSearchParams({ tab: id }, { replace: true });

    useEffect(() => {
        dispatch(fetchFriends());
        dispatch(fetchFriendRequests());
    }, [dispatch]);

    return (
        <section className="px-4 pt-5 pb-10 sm:px-8 sm:py-12 md:py-16">
            <div className="mx-auto max-w-3xl">
                <h1 className="text-2xl font-bold sm:text-4xl">Friends</h1>
                <p className="mt-2 hidden text-zinc-400 sm:block">
                    Share your Echoes with the people who matter.
                </p>

                <div
                    role="tablist"
                    aria-label="Friends"
                    className="mt-4 grid grid-cols-3 gap-1 rounded-full border border-white/10 bg-[#15151D] p-1 sm:mt-8"
                >
                    {TABS.map((tab) => {
                        const isActive = tab.id === activeTab;
                        const count = counts[tab.id];
                        const highlight = tab.id === "requests" && count > 0;

                        return (
                            <button
                                key={tab.id}
                                type="button"
                                role="tab"
                                aria-selected={isActive}
                                onClick={() => showTab(tab.id)}
                                className={`
                                    flex
                                    items-center
                                    justify-center
                                    gap-2
                                    rounded-full
                                    px-3
                                    py-2
                                    text-sm
                                    font-medium
                                    transition
                                    ${isActive
                                        ? "bg-white/10 text-white"
                                        : "text-zinc-400 hover:text-white"}
                                `}
                            >
                                {tab.label}

                                {count > 0 && (
                                    <span
                                        className={`
                                            min-w-5
                                            rounded-full
                                            px-1.5
                                            text-xs
                                            leading-5
                                            ${highlight ? "bg-pink-500 text-white" : "bg-white/10 text-zinc-300"}
                                        `}
                                    >
                                        {count}
                                    </span>
                                )}
                            </button>
                        );
                    })}
                </div>

                <div role="tabpanel">
                    {activeTab === "friends" && <FriendsTab onFind={() => showTab("find")} />}
                    {activeTab === "requests" && <RequestsTab onFind={() => showTab("find")} />}
                    {activeTab === "find" && <FindTab />}
                </div>
            </div>
        </section>
    );
}

export default Friends;
