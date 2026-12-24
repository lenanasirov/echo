import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
    COMMENT_EXCERPT_LENGTH,
    NOTIFICATION_RETENTION_DAYS,
    getRetentionCutoff,
    parseNotificationId,
    presentNotification,
    shouldNotify,
    toExcerpt,
    withoutLeadingMention
} from "./notificationRules.js";

describe("shouldNotify", () => {
    it("never notifies users about their own actions", () => {
        assert.equal(shouldNotify(101, 202), true);
        assert.equal(shouldNotify(101, 101), false);
        assert.equal(shouldNotify("101", 101), false);
        assert.equal(shouldNotify(null, 101), false);
        assert.equal(shouldNotify(101, undefined), false);
    });
});

describe("parseNotificationId", () => {
    it("reads a missing ID as none", () => {
        for (const value of [undefined, null, ""]) {
            assert.equal(parseNotificationId(value), null);
        }
    });

    it("accepts positive whole numbers", () => {
        assert.equal(parseNotificationId("42"), 42);
        assert.equal(parseNotificationId(42), 42);
    });

    it("rejects anything else with 400 invalid_notification_id", () => {
        for (const value of ["0", "-1", "1.5", "abc", " 2", "1e3", "99999999999999999", 0, -3, {}, []]) {
            assert.throws(() => parseNotificationId(value), { status: 400, code: "invalid_notification_id" });
        }
    });
});

describe("getRetentionCutoff", () => {
    it(`is ${NOTIFICATION_RETENTION_DAYS} days before now`, () => {
        const now = new Date("2026-12-12T12:00:00Z");
        assert.equal(getRetentionCutoff(now).toISOString(), "2026-09-13T12:00:00.000Z");
    });
});

describe("toExcerpt", () => {
    it("keeps short comments and collapses whitespace", () => {
        assert.equal(toExcerpt("  Love   this\nsong  "), "Love this song");
        assert.equal(toExcerpt(null), "");
    });

    it(`shortens long comments to ${COMMENT_EXCERPT_LENGTH} characters`, () => {
        const excerpt = toExcerpt("a".repeat(500));

        assert.equal([...excerpt].length, COMMENT_EXCERPT_LENGTH);
        assert.ok(excerpt.endsWith("…"));
    });

    it("never cuts an emoji in half", () => {
        const excerpt = toExcerpt("🎧".repeat(200));

        assert.equal([...excerpt].length, COMMENT_EXCERPT_LENGTH);
        assert.ok([...excerpt].slice(0, -1).every((character) => character === "🎧"));
    });
});

describe("presentNotification", () => {
    const base = {
        id: 7,
        type: "memory_comment",
        created_at: new Date("2026-12-12T10:00:00Z"),
        read_at: null,
        actor_id: 202,
        actor_name: "Bob Brown",
        actor_username: "bob",
        actor_email: "bob@example.com",
        memory_id: 5,
        memory_song_title: "Song",
        memory_song_artist: "Artist",
        memory_album_art_url: "art.jpg",
        memory_image_url: "photo.jpg",
        comment_id: 9,
        comment_content: "Nice!",
        cycle_id: null
    };

    it("shows only the Echo's ID for a reply or mention, which may be on someone else's", () => {
        for (const type of ["comment_reply", "comment_mention"]) {
            const notification = presentNotification({ ...base, type });

            assert.deepEqual(notification.memory, { id: 5, songTitle: null, songArtist: null, albumArtUrl: null, imageUrl: null }, type);
            assert.deepEqual(notification.comment, { id: 9, excerpt: "Nice!" }, type);
        }
    });

    it("drops the reader's own @name from the start of a reply or mention", () => {
        const row = { ...base, recipient_username: "queen_lena", comment_content: "@Queen_Lena funny" };

        assert.equal(presentNotification({ ...row, type: "comment_reply" }).comment.excerpt, "funny");
        assert.equal(presentNotification({ ...row, type: "comment_mention" }).comment.excerpt, "funny");
        // A comment on your Echo is shown as written.
        assert.equal(presentNotification({ ...row, type: "memory_comment" }).comment.excerpt, "@Queen_Lena funny");
    });

    it("shows who did what, and on which memory and comment", () => {
        assert.deepEqual(presentNotification(base), {
            id: 7,
            type: "memory_comment",
            createdAt: base.created_at,
            read: false,
            actor: { id: 202, name: "Bob Brown", username: "bob", avatarUrl: null },
            memory: { id: 5, songTitle: "Song", songArtist: "Artist", albumArtUrl: "art.jpg", imageUrl: "photo.jpg" },
            comment: { id: 9, excerpt: "Nice!" },
            cycleId: null,
            vibe: null,
            othersCount: 0,
            secondActor: null
        });
    });

    it("includes the vibe on a vibe notification", () => {
        assert.equal(presentNotification({ ...base, type: "memory_like", actor_vibe: "dying" }).vibe, "dying");
    });

    it("never includes an email address", () => {
        assert.ok(!JSON.stringify(presentNotification(base)).includes("@example.com"));
    });

    it("has no memory or comment for friendship notifications, and reports read ones", () => {
        const notification = presentNotification({
            ...base,
            type: "friend_request",
            memory_id: null,
            comment_id: null,
            read_at: new Date()
        });

        assert.equal(notification.memory, null);
        assert.equal(notification.comment, null);
        assert.equal(notification.read, true);
    });
});

describe("withoutLeadingMention", () => {
    it("drops the reader's @name at the start, with the space or comma after it", () => {
        assert.equal(withoutLeadingMention("@lena funny", "lena"), "funny");
        assert.equal(withoutLeadingMention("  @lena, thank you", "lena"), "thank you");
        assert.equal(withoutLeadingMention("@a.b hi", "a.b"), "hi");
    });

    it("keeps other names, longer names, and the name later in the text", () => {
        assert.equal(withoutLeadingMention("@lena2 funny", "lena"), "@lena2 funny");
        assert.equal(withoutLeadingMention("@lena.x hi", "lena"), "@lena.x hi");
        assert.equal(withoutLeadingMention("@dana and @lena come", "lena"), "@dana and @lena come");
        assert.equal(withoutLeadingMention("so true @lena", "lena"), "so true @lena");
    });

    it("keeps a comment that is only the @name, or without a username", () => {
        assert.equal(withoutLeadingMention("@lena", "lena"), "@lena");
        assert.equal(withoutLeadingMention("@lena hi", null), "@lena hi");
    });
});
