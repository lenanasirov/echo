import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
    appendPage,
    countUnread,
    describeNotification,
    describePeople,
    describeUnreadCount,
    formatBadgeCount,
    getAcceptOutcome,
    getCommentAnchor,
    getNewestId,
    getNotificationBadge,
    getSongDetail,
    groupByDay,
    isHighlighted,
    parseCommentHash,
    shouldRefresh
} from "./notifications.js";

const actor = { id: 2, name: "Dana", username: "dana.k", avatar: "🎧" };
const eli = { id: 3, name: "Eli", username: "eli", avatar: null };
const memory = { id: 7, songTitle: "Holocene", songArtist: "Bon Iver", albumArtUrl: null };

describe("describeNotification", () => {
    it("sends friend requests to the Requests tab", () => {
        assert.deepEqual(describeNotification({ type: "friend_request", actor }), {
            people: [{ type: "person", name: "Dana", href: "/u/dana.k" }],
            action: "sent you a friend request",
            text: "Dana sent you a friend request",
            quote: null,
            detail: null,
            href: "/friends?tab=requests",
            profileHref: "/u/dana.k"
        });
    });

    it("sends an accepted request to the friend's profile", () => {
        const result = describeNotification({ type: "friend_accepted", actor });
        assert.equal(result.text, "Dana accepted your friend request");
        assert.equal(result.href, "/u/dana.k");
    });

    it("encodes the username and falls back to Friends without one", () => {
        assert.equal(
            describeNotification({ type: "friend_accepted", actor: { ...actor, username: "a b" } }).href,
            "/u/a%20b"
        );
        const noUsername = describeNotification({ type: "friend_accepted", actor: { name: "Dana" } });
        assert.equal(noUsername.href, "/friends");
        assert.equal(noUsername.profileHref, null);
    });

    it("says who replied or mentioned you, quotes the comment and opens it", () => {
        const echo = { id: 7, songTitle: null, songArtist: null, albumArtUrl: null, imageUrl: null };
        const reply = describeNotification({ type: "comment_reply", actor, memory: echo, comment: { id: 12, excerpt: "same!" } });
        const mention = describeNotification({ type: "comment_mention", actor, memory: echo, comment: { id: 13, excerpt: "@lena look" } });

        assert.equal(reply.text, "Dana replied");
        assert.equal(reply.quote, "same!");
        assert.equal(reply.detail, null);
        assert.equal(reply.href, "/memory/7#comment-12");
        assert.equal(mention.text, "Dana mentioned you");
        assert.equal(mention.quote, "@lena look");
        assert.equal(mention.href, "/memory/7#comment-13");
        assert.equal(getNotificationBadge({ type: "comment_reply" }), "↩️");
        assert.equal(getNotificationBadge({ type: "comment_mention" }), "@");
        assert.equal(getSongDetail({ type: "comment_reply", memory: { ...echo, songTitle: "x" } }), null);
    });

    it("uses the full wording when there are no words to show", () => {
        const echo = { id: 7 };
        const reply = describeNotification({ type: "comment_reply", actor, memory: echo, comment: { id: 12, excerpt: "" } });
        const mention = describeNotification({ type: "comment_mention", actor, memory: echo, comment: { id: 13 } });

        assert.equal(reply.text, "Dana replied to your comment");
        assert.equal(reply.quote, null);
        assert.equal(mention.text, "Dana mentioned you in a comment");
    });

    it("names the vibe, shows the song and opens the memory", () => {
        const result = describeNotification({ type: "memory_like", actor, memory, vibe: "dying" });
        assert.equal(result.text, "Dana vibed 😂 on your Echo");
        assert.equal(result.detail, "Holocene · Bon Iver");
        assert.equal(result.href, "/memory/7");
    });

    it("quotes the comment and opens the memory at that comment", () => {
        const result = describeNotification({
            type: "memory_comment",
            actor,
            memory,
            comment: { id: 3, excerpt: "Love this one" }
        });
        assert.equal(result.text, "Dana commented");
        assert.equal(result.quote, "Love this one");
        assert.equal(result.detail, null);
        assert.equal(result.href, "/memory/7#comment-3");
    });

    it("shows the song and opens the memory when the comment is missing", () => {
        const result = describeNotification({ type: "memory_comment", actor, memory, comment: null });
        assert.equal(result.detail, "Holocene · Bon Iver");
        assert.equal(result.href, "/memory/7");
    });

    it("names both people when two liked, and counts the rest beyond two", () => {
        assert.equal(
            describeNotification({ type: "memory_like", actor, memory, othersCount: 1, secondActor: eli }).text,
            "Dana and Eli vibed on your Echo"
        );
        assert.equal(
            describeNotification({ type: "memory_like", actor, memory, othersCount: 2, secondActor: eli }).text,
            "Dana, Eli and 1 other vibed on your Echo"
        );
        assert.equal(
            describeNotification({ type: "memory_like", actor, memory, othersCount: 4, secondActor: eli }).text,
            "Dana, Eli and 3 others vibed on your Echo"
        );
    });

    it("says which friends posted an Echo, and opens the Feed", () => {
        const alone = describeNotification({ type: "friends_posted", actor, othersCount: 0 });
        assert.equal(alone.text, "Dana posted an Echo");
        assert.equal(alone.href, "/feed");
        assert.equal(
            describeNotification({ type: "friends_posted", actor, othersCount: 1, secondActor: eli }).text,
            "Dana and Eli posted Echoes"
        );
        assert.equal(
            describeNotification({ type: "friends_posted", actor, othersCount: 3, secondActor: eli }).text,
            "Dana, Eli and 2 others posted Echoes"
        );
    });

    it("never says memory or cycle", () => {
        const types = ["friend_request", "friend_accepted", "memory_like", "memory_comment", "friends_posted"];
        for (const type of types) {
            for (const othersCount of [0, 1, 3]) {
                const { text } = describeNotification({ type, actor, memory, othersCount, secondActor: eli, comment: null });
                assert.doesNotMatch(text, /memor|cycle/i, `${type}: ${text}`);
            }
        }
    });

    it("sends unknown types to the Feed", () => {
        const result = describeNotification({ type: "something_new", actor });
        assert.equal(result.text, "Dana sent you a notification");
        assert.equal(result.href, "/feed");
    });

    it("names the actor by username, then Someone", () => {
        assert.equal(
            describeNotification({ type: "memory_like", actor: { name: " ", username: "dana.k" }, memory }).text,
            "dana.k vibed on your Echo"
        );
        assert.equal(
            describeNotification({ type: "memory_like", actor: null, memory: null }).text,
            "Someone vibed on your Echo"
        );
        assert.equal(
            describeNotification({ type: "memory_like", actor, memory, vibe: "gone" }).text,
            "Dana vibed on your Echo"
        );
        assert.equal(describeNotification({ type: "memory_like", actor, memory: null }).href, "/feed");
    });
});

describe("getNotificationBadge", () => {
    it("shows the vibe given, or a mark for each kind", () => {
        assert.equal(getNotificationBadge({ type: "memory_like", vibe: "dying" }), "😂");
        assert.equal(getNotificationBadge({ type: "memory_like", vibe: "gone" }), "💜");
        assert.equal(getNotificationBadge({ type: "memory_comment" }), "💬");
        assert.equal(getNotificationBadge({ type: "friends_posted" }), "📷");
        assert.equal(getNotificationBadge({ type: "friend_request" }), "👋");
        assert.equal(getNotificationBadge({ type: "friend_accepted" }), "🤝");
        assert.equal(getNotificationBadge({ type: "something_new" }), null);
    });
});

describe("getSongDetail", () => {
    it("names the song on vibes, and on comments only without text", () => {
        assert.deepEqual(getSongDetail({ type: "memory_like", memory }), { title: "Holocene", artist: "Bon Iver" });
        assert.deepEqual(getSongDetail({ type: "memory_comment", memory, comment: null }), { title: "Holocene", artist: "Bon Iver" });
        assert.equal(getSongDetail({ type: "memory_comment", memory, comment: { excerpt: "Nice" } }), null);
        assert.equal(getSongDetail({ type: "memory_like", memory: { id: 7, songTitle: null } }), null);
        assert.equal(getSongDetail({ type: "friends_posted", memory }), null);
    });
});

describe("groupByDay", () => {
    const now = new Date(2026, 11, 21, 15, 0);
    const at = (day, hour) => ({ id: `${day}-${hour}`, createdAt: new Date(2026, 11, day, hour).toISOString() });

    it("puts each in Today, Yesterday or Earlier, by the local day", () => {
        const sections = groupByDay([at(21, 14), at(21, 0), at(20, 23), at(20, 1), at(19, 22), at(3, 9)], now);
        assert.deepEqual(
            sections.map((section) => [section.label, section.notifications.map((n) => n.id)]),
            [["Today", ["21-14", "21-0"]], ["Yesterday", ["20-23", "20-1"]], ["Earlier", ["19-22", "3-9"]]]
        );
    });

    it("leaves out empty sections, and puts a bad date under Earlier", () => {
        assert.deepEqual(groupByDay([at(19, 1), { id: "x", createdAt: "nope" }], now).map((s) => s.key), ["earlier"]);
        assert.deepEqual(groupByDay([], now), []);
    });
});

describe("describePeople", () => {
    it("links each named person to their profile", () => {
        assert.deepEqual(describePeople({ actor, othersCount: 3, secondActor: eli }), [
            { type: "person", name: "Dana", href: "/u/dana.k" },
            { type: "text", text: ", " },
            { type: "person", name: "Eli", href: "/u/eli" },
            { type: "text", text: " and 2 others" }
        ]);
    });

    it("counts everyone else when the second person is missing", () => {
        assert.deepEqual(describePeople({ actor, othersCount: 2, secondActor: null }), [
            { type: "person", name: "Dana", href: "/u/dana.k" },
            { type: "text", text: " and 2 others" }
        ]);
    });

    it("names only the actor without others", () => {
        assert.deepEqual(describePeople({ actor }), [{ type: "person", name: "Dana", href: "/u/dana.k" }]);
    });
});

describe("getAcceptOutcome", () => {
    it("is friends after accepting, or when already friends", () => {
        assert.equal(getAcceptOutcome(null), "friends");
        assert.equal(getAcceptOutcome({ status: 409, code: "already_friends" }), "friends");
    });

    it("is gone when the request was cancelled or answered elsewhere", () => {
        assert.equal(getAcceptOutcome({ status: 404, code: "request_not_found" }), "gone");
        assert.equal(getAcceptOutcome({ status: 404, code: "user_not_found" }), "gone");
    });

    it("offers another try for anything else", () => {
        assert.equal(getAcceptOutcome({ status: 409, code: "friendship_changed" }), "error");
        assert.equal(getAcceptOutcome({ status: 500, code: null }), "error");
        assert.equal(getAcceptOutcome({ status: null, code: null }), "error");
    });
});

describe("comment anchors", () => {
    it("round-trips a comment ID through the hash", () => {
        assert.equal(getCommentAnchor(12), "comment-12");
        assert.equal(parseCommentHash(`#${getCommentAnchor(12)}`), 12);
    });

    it("ignores other hashes", () => {
        assert.equal(parseCommentHash(""), null);
        assert.equal(parseCommentHash(undefined), null);
        assert.equal(parseCommentHash("#comment-input"), null);
        assert.equal(parseCommentHash("#comment-0"), null);
        assert.equal(parseCommentHash("#comment-12x"), null);
    });
});

describe("formatBadgeCount and describeUnreadCount", () => {
    it("caps the badge at 9+ and hides it at zero", () => {
        assert.equal(formatBadgeCount(0), "");
        assert.equal(formatBadgeCount(-1), "");
        assert.equal(formatBadgeCount(undefined), "");
        assert.equal(formatBadgeCount(1), "1");
        assert.equal(formatBadgeCount(9), "9");
        assert.equal(formatBadgeCount(10), "9+");
    });

    it("announces the unread count in the bell's name", () => {
        assert.equal(describeUnreadCount(0), "Notifications");
        assert.equal(describeUnreadCount(null), "Notifications");
        assert.equal(describeUnreadCount(1), "Notifications, 1 unread");
        assert.equal(describeUnreadCount(42), "Notifications, 42 unread");
    });
});

describe("list helpers", () => {
    const list = [
        { id: 9, read: false },
        { id: 8, read: false },
        { id: 5, read: true }
    ];

    it("finds the newest ID and counts unread ones", () => {
        assert.equal(getNewestId(list), 9);
        assert.equal(getNewestId([{ id: 3 }, { id: 11 }]), 11);
        assert.equal(getNewestId([]), null);
        assert.equal(countUnread(list), 2);
    });

    it("appends an older page without repeating a notification", () => {
        assert.deepEqual(
            appendPage(list, [{ id: 5, read: true }, { id: 4, read: true }]).map((n) => n.id),
            [9, 8, 5, 4]
        );
    });

    it("keeps rows that were unread at open highlighted after marking", () => {
        assert.equal(isHighlighted({ read: false }, 5, 0), true);
        assert.equal(isHighlighted({ read: true }, 1, 2), true);
        assert.equal(isHighlighted({ read: true }, 2, 2), false);
    });

    it("refreshes at most once per gap", () => {
        assert.equal(shouldRefresh(null, 1000), true);
        assert.equal(shouldRefresh(1000, 2500, 2000), false);
        assert.equal(shouldRefresh(1000, 3000, 2000), true);
    });
});
