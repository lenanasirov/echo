import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { findMentionedUsers, parseParentId, planCommentNotifications, planEditedMentions, resolveReplyParent, resolveReplyTarget } from "./commentRules.js";

const users = [
    { id: 1, username: "lena" },
    { id: 2, username: "lena2" },
    { id: 3, username: "queen_lena" },
    { id: 4, username: "a.b" }
];
const ids = (list) => list.map((user) => user.id);

describe("findMentionedUsers", () => {
    it("finds whole @names, ignoring case", () => {
        assert.deepEqual(ids(findMentionedUsers("hi @Lena2 and @QUEEN_LENA!", users)), [2, 3]);
        assert.deepEqual(ids(findMentionedUsers("@lena", users)), [1]);
    });

    it("doesn't take a longer name for a shorter one", () => {
        assert.deepEqual(ids(findMentionedUsers("@lena2 only", users)), [2]);
        assert.deepEqual(ids(findMentionedUsers("@lenaX", users)), []);
    });

    it("ends a name at punctuation, including a full stop", () => {
        assert.deepEqual(ids(findMentionedUsers("thanks @lena.", users)), [1]);
        assert.deepEqual(ids(findMentionedUsers("(@lena2), @a.b?", users)), [2, 4]);
        assert.deepEqual(ids(findMentionedUsers("@a.bc", users)), []);
    });

    it("ignores @ inside words and email addresses", () => {
        assert.deepEqual(ids(findMentionedUsers("mail me at me@lena.com", users)), []);
        assert.deepEqual(ids(findMentionedUsers("x@lena2", users)), []);
    });

    it("finds a name used twice once, and copes with nothing", () => {
        assert.deepEqual(ids(findMentionedUsers("@lena @lena", users)), [1]);
        assert.deepEqual(findMentionedUsers("", users), []);
        assert.deepEqual(findMentionedUsers(null, users), []);
        assert.deepEqual(findMentionedUsers("@lena", []), []);
    });

    it("never matches a username with a space", () => {
        assert.deepEqual(findMentionedUsers("@Queen Lena", [{ id: 9, username: "Queen Lena" }]), []);
    });
});

describe("resolveReplyTarget", () => {
    it("quotes only a reply that answers a reply", () => {
        assert.equal(resolveReplyTarget(undefined), null);
        assert.equal(resolveReplyTarget({ id: 7, parent_id: null }), null);
        assert.equal(resolveReplyTarget({ id: 9, parent_id: 7 }), 9);
    });
});

describe("resolveReplyParent", () => {
    it("is null for a comment on the Echo", () => {
        assert.equal(resolveReplyParent(null, undefined, 5), null);
        assert.equal(resolveReplyParent(undefined, undefined, 5), null);
    });

    it("saves a reply under the top comment of its thread", () => {
        assert.equal(resolveReplyParent("10", { id: 10, memory_id: 5, parent_id: null }, 5), 10);
        assert.equal(resolveReplyParent("11", { id: 11, memory_id: 5, parent_id: 10 }, 5), 10);
    });

    it("refuses a missing comment or one on another Echo", () => {
        assert.throws(() => resolveReplyParent("10", undefined, 5), { status: 404, code: "comment_not_found" });
        assert.throws(() => resolveReplyParent("10", { id: 10, memory_id: 6, parent_id: null }, 5), { status: 404 });
    });
});

describe("parseParentId", () => {
    it("reads a positive whole number or nothing", () => {
        assert.equal(parseParentId(undefined), null);
        assert.equal(parseParentId(""), null);
        assert.equal(parseParentId(12), "12");
        assert.equal(parseParentId("12"), "12");

        for (const value of ["0", "-1", "1.5", "abc", "1; DROP"]) {
            assert.throws(() => parseParentId(value), { status: 400, code: "invalid_parent_id" }, value);
        }
    });
});

describe("planCommentNotifications", () => {
    it("tells the replied-to author, the mentioned and the owner", () => {
        const plan = planCommentNotifications({ commenterId: 1, ownerId: 2, repliedToId: 3, mentionedIds: [4] });

        assert.deepEqual(plan, [
            { userId: 3, type: "comment_reply" },
            { userId: 4, type: "comment_mention" },
            { userId: 2, type: "memory_comment" }
        ]);
    });

    it("tells each person once: a reply, then a mention, then a comment", () => {
        const plan = planCommentNotifications({ commenterId: 1, ownerId: 2, repliedToId: 2, mentionedIds: [2, 3, 3] });

        assert.deepEqual(plan, [
            { userId: 2, type: "comment_reply" },
            { userId: 3, type: "comment_mention" }
        ]);
    });

    it("never tells the commenter", () => {
        assert.deepEqual(planCommentNotifications({ commenterId: 1, ownerId: 1, repliedToId: 1, mentionedIds: [1] }), []);
    });

    it("skips people who can't see the Echo", () => {
        const plan = planCommentNotifications({
            commenterId: 1,
            ownerId: 2,
            repliedToId: 3,
            mentionedIds: [4],
            canSee: (userId) => userId === 2
        });

        assert.deepEqual(plan, [{ userId: 2, type: "memory_comment" }]);
    });

    it("compares IDs as values, whatever their type", () => {
        const plan = planCommentNotifications({ commenterId: "1", ownerId: 1, mentionedIds: ["2", 2] });

        assert.deepEqual(plan, [{ userId: "2", type: "comment_mention" }]);
    });
});

describe("planEditedMentions", () => {
    it("tells only people newly mentioned", () => {
        const plan = planEditedMentions({ commenterId: 1, mentionedIds: [2, 3, 1], toldIds: [2], canSee: (userId) => userId !== 4 });

        assert.deepEqual(plan, [{ userId: 3, type: "comment_mention" }]);
    });
});
