import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { filterMentionCandidates, getMentionQuery, getReplyPrefill, getReplyQuote, groupCommentThreads, insertMention, splitMentions } from "./comments.js";

const at = (minutes) => new Date(Date.UTC(2026, 11, 24, 10, minutes)).toISOString();

describe("groupCommentThreads", () => {
    it("puts replies under their top comment, oldest first", () => {
        const comments = [
            { id: 3, parentId: 1, createdAt: at(3) },
            { id: 1, parentId: null, createdAt: at(1) },
            { id: 2, parentId: null, createdAt: at(2) },
            { id: 4, parentId: 1, createdAt: at(4) }
        ];

        const threads = groupCommentThreads(comments);

        assert.deepEqual(threads.map(({ comment, replies }) => [comment.id, replies.map((reply) => reply.id)]), [[1, [3, 4]], [2, []]]);
    });

    it("shows a reply without its top comment as a top comment", () => {
        const threads = groupCommentThreads([{ id: 5, parentId: 99, createdAt: at(1) }]);

        assert.deepEqual(threads.map(({ comment }) => comment.id), [5]);
    });

    it("copes with nothing", () => {
        assert.deepEqual(groupCommentThreads(), []);
    });
});

describe("splitMentions", () => {
    it("links only the mentions the server found", () => {
        assert.deepEqual(splitMentions("hi @lena2 and @nobody!", [{ id: 2, username: "lena2" }]), [
            { text: "hi " },
            { text: "@lena2", username: "lena2" },
            { text: " and @nobody!" }
        ]);
    });

    it("matches whole names, ignoring case, longest first", () => {
        const mentions = [{ id: 1, username: "lena" }, { id: 2, username: "lena2" }];

        assert.deepEqual(splitMentions("@Lena2 @lena. @lenax", mentions), [
            { text: "@Lena2", username: "lena2" },
            { text: " " },
            { text: "@lena", username: "lena" },
            { text: ". @lenax" }
        ]);
    });

    it("leaves email addresses alone", () => {
        assert.deepEqual(splitMentions("me@lena.com", [{ id: 1, username: "lena" }]), [{ text: "me@lena.com" }]);
    });

    it("gives plain text without mentions", () => {
        assert.deepEqual(splitMentions("hello", []), [{ text: "hello" }]);
        assert.deepEqual(splitMentions("", []), []);
    });
});

describe("getMentionQuery", () => {
    it("finds the name being typed after @", () => {
        assert.deepEqual(getMentionQuery("hey @le"), { query: "le", start: 4 });
        assert.deepEqual(getMentionQuery("@"), { query: "", start: 0 });
        assert.deepEqual(getMentionQuery("hey @le there", 7), { query: "le", start: 4 });
    });

    it("ignores @ inside words and after a space", () => {
        assert.equal(getMentionQuery("me@le"), null);
        assert.equal(getMentionQuery("hey @lena "), null);
        assert.equal(getMentionQuery("hey"), null);
    });
});

describe("filterMentionCandidates", () => {
    const people = [
        { id: 1, name: "Lena Nasirov", username: "lena" },
        { id: 2, name: "Queen Lena", username: "queen_lena" },
        { id: 3, name: "Taylor", username: "tay" }
    ];

    it("matches the start of the username or of a word in the name", () => {
        assert.deepEqual(filterMentionCandidates(people, "le").map((person) => person.id), [1, 2]);
        assert.deepEqual(filterMentionCandidates(people, "QUE").map((person) => person.id), [2]);
        assert.deepEqual(filterMentionCandidates(people, "x"), []);
    });

    it("suggests everyone for a bare @, up to the limit", () => {
        assert.equal(filterMentionCandidates(people, "").length, 3);
        assert.equal(filterMentionCandidates(people, "", 2).length, 2);
    });
});

describe("insertMention", () => {
    it("replaces the typed part with the full @name and a space", () => {
        assert.deepEqual(insertMention("hey @le", 4, 7, "lena2"), { text: "hey @lena2 ", caret: 11 });
        assert.deepEqual(insertMention("hey @le there", 4, 7, "lena2"), { text: "hey @lena2 there", caret: 11 });
    });
});

describe("getReplyPrefill", () => {
    it("starts a reply with the author's @name, but not your own", () => {
        assert.equal(getReplyPrefill({ user: { id: 2, username: "lena2" } }, 1), "@lena2 ");
        assert.equal(getReplyPrefill({ user: { id: 1, username: "lena" } }, 1), "");
        assert.equal(getReplyPrefill({ user: { id: 3, username: "Queen Lena" } }, 1), "");
    });
});

describe("getReplyQuote", () => {
    const comments = [
        { id: 1, parentId: null, replyToId: null, content: "Amazing memory" },
        { id: 2, parentId: 1, replyToId: null, content: "Liking my own comment" },
        { id: 3, parentId: 1, replyToId: 2, content: "@queen_lena funny" },
        { id: 4, parentId: 1, replyToId: 99, content: "answering a deleted reply" }
    ];

    it("finds the reply a reply answers", () => {
        assert.equal(getReplyQuote(comments[2], comments).content, "Liking my own comment");
    });

    it("quotes nothing for top comments, replies to them, or deleted replies", () => {
        assert.equal(getReplyQuote(comments[0], comments), null);
        assert.equal(getReplyQuote(comments[1], comments), null);
        assert.equal(getReplyQuote(comments[3], comments), null);
    });
});
