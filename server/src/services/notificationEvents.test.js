import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
    commentDeleted,
    commentPosted,
    friendRemoved,
    friendRequestAccepted,
    friendRequestDeleted,
    friendRequestSent,
    memoryCommented,
    memoryLiked,
    memoryPosted,
    memoryUnliked
} from "./notificationEvents.js";
import { createFakeNotificationRepository } from "./testing/fakeNotificationRepository.js";

const ALICE = 101;
const BOB = 202;
const CAROL = 303;

// Alice's memory.
const MEMORY = { id: 5, user_id: ALICE, cycle_id: "cycle-1" };

function summary(rows) {
    return rows.map(({ user_id, actor_id, type, memory_id, comment_id }) =>
        ({ user_id, actor_id, type, memory_id, comment_id })
    );
}

describe("likes", () => {
    it("tells the memory's owner when a friend likes it", async () => {
        const { repository, rows } = createFakeNotificationRepository();

        await memoryLiked(repository, { memory: MEMORY, likerId: BOB });

        assert.deepEqual(summary(rows), [
            { user_id: ALICE, actor_id: BOB, type: "memory_like", memory_id: 5, comment_id: null }
        ]);
    });

    it("tells nobody when owners like their own memory", async () => {
        const { repository, rows } = createFakeNotificationRepository();

        await memoryLiked(repository, { memory: MEMORY, likerId: ALICE });

        assert.equal(rows.length, 0);
    });

    it("removes the notification on unlike, and liking again creates only one", async () => {
        const { repository, rows } = createFakeNotificationRepository();

        await memoryLiked(repository, { memory: MEMORY, likerId: BOB });
        await memoryLiked(repository, { memory: MEMORY, likerId: CAROL });
        await memoryUnliked(repository, { memory: MEMORY, likerId: BOB });

        assert.deepEqual(rows.map((row) => row.actor_id), [CAROL]);

        await memoryLiked(repository, { memory: MEMORY, likerId: BOB });

        assert.equal(rows.filter((row) => row.actor_id === BOB).length, 1);
    });
});

describe("comments", () => {
    it("tells the memory's owner about a friend's comment", async () => {
        const { repository, rows } = createFakeNotificationRepository();

        await memoryCommented(repository, { memory: MEMORY, commenterId: BOB, commentId: 9 });

        assert.deepEqual(summary(rows), [
            { user_id: ALICE, actor_id: BOB, type: "memory_comment", memory_id: 5, comment_id: 9 }
        ]);
    });

    it("tells nobody about comments on your own memory", async () => {
        const { repository, rows } = createFakeNotificationRepository();

        await memoryCommented(repository, { memory: MEMORY, commenterId: ALICE, commentId: 9 });

        assert.equal(rows.length, 0);
    });

    it("removes only the deleted comment's notification", async () => {
        const { repository, rows } = createFakeNotificationRepository();

        await memoryCommented(repository, { memory: MEMORY, commenterId: BOB, commentId: 9 });
        await memoryCommented(repository, { memory: MEMORY, commenterId: BOB, commentId: 10 });
        await commentDeleted(repository, { commentId: 9 });

        assert.deepEqual(rows.map((row) => row.comment_id), [10]);
    });
});

describe("friendships", () => {
    it("tells the addressee about a request, never the sender", async () => {
        const { repository, rows } = createFakeNotificationRepository();

        await friendRequestSent(repository, { requesterId: ALICE, addresseeId: BOB });

        assert.deepEqual(summary(rows), [
            { user_id: BOB, actor_id: ALICE, type: "friend_request", memory_id: null, comment_id: null }
        ]);
    });

    it("replaces the answered request with an acceptance for the requester", async () => {
        const { repository, rows } = createFakeNotificationRepository();

        await friendRequestSent(repository, { requesterId: ALICE, addresseeId: BOB });
        await friendRequestSent(repository, { requesterId: CAROL, addresseeId: BOB });
        await friendRequestAccepted(repository, { accepterId: BOB, requesterId: ALICE });

        assert.deepEqual(summary(rows).map(({ user_id, actor_id, type }) => ({ user_id, actor_id, type })), [
            { user_id: BOB, actor_id: CAROL, type: "friend_request" },
            { user_id: ALICE, actor_id: BOB, type: "friend_accepted" }
        ]);
    });

    it("removes a declined or cancelled request", async () => {
        const { repository, rows } = createFakeNotificationRepository();

        await friendRequestSent(repository, { requesterId: ALICE, addresseeId: BOB });
        await friendRequestDeleted(repository, { userId: BOB, otherUserId: ALICE });
        assert.equal(rows.length, 0);

        await friendRequestSent(repository, { requesterId: ALICE, addresseeId: BOB });
        await friendRequestDeleted(repository, { userId: ALICE, otherUserId: BOB });
        assert.equal(rows.length, 0);
    });

    it("removes the friendship's notifications, but not likes or comments", async () => {
        const { repository, rows } = createFakeNotificationRepository();

        await friendRequestAccepted(repository, { accepterId: BOB, requesterId: ALICE });
        await memoryLiked(repository, { memory: MEMORY, likerId: BOB });
        await friendRemoved(repository, { userId: ALICE, otherUserId: BOB });

        assert.deepEqual(rows.map((row) => row.type), ["memory_like"]);
    });

    it("removes the former friend's post notification, but keeps other friends'", async () => {
        const { repository, rows } = createFakeNotificationRepository({
            friendsOf: new Map([[BOB, [ALICE]], [CAROL, [ALICE]]])
        });

        await memoryPosted(repository, { posterId: BOB, cycleId: "cycle-1" });
        await memoryPosted(repository, { posterId: CAROL, cycleId: "cycle-2" });
        await friendRemoved(repository, { userId: ALICE, otherUserId: BOB });

        assert.deepEqual(rows.map((row) => [row.actor_id, row.cycle_id]), [[CAROL, "cycle-2"]]);
    });
});

describe("friends' posts", () => {
    const friendsOf = new Map([[BOB, [ALICE, CAROL]], [CAROL, [ALICE, BOB]]]);

    it("tells each of the poster's friends, never the poster", async () => {
        const { repository, rows } = createFakeNotificationRepository({ friendsOf });

        assert.equal(await memoryPosted(repository, { posterId: BOB, cycleId: "cycle-1" }), 2);

        assert.deepEqual(
            rows.map(({ user_id, actor_id, type, cycle_id }) => [user_id, actor_id, type, cycle_id]),
            [[ALICE, BOB, "friends_posted", "cycle-1"], [CAROL, BOB, "friends_posted", "cycle-1"]]
        );
    });

    it("keeps one notification per friend per cycle, moved up and unread for each new post", async () => {
        const { repository, rows } = createFakeNotificationRepository({ friendsOf });

        await memoryPosted(repository, { posterId: BOB, cycleId: "cycle-1" });
        await repository.markRead({ userId: ALICE });
        await memoryPosted(repository, { posterId: CAROL, cycleId: "cycle-1" });

        const alices = rows.filter((row) => row.user_id === ALICE);
        assert.equal(alices.length, 1);
        assert.equal(alices[0].actor_id, CAROL);
        assert.equal(alices[0].read_at, null);
        assert.ok(alices[0].id > 2, "the replacement is newer than the first post's notifications");
    });

    it("keeps separate notifications for separate cycles", async () => {
        const { repository, rows } = createFakeNotificationRepository({ friendsOf });

        await memoryPosted(repository, { posterId: BOB, cycleId: "cycle-1" });
        await memoryPosted(repository, { posterId: BOB, cycleId: "cycle-2" });

        assert.deepEqual(
            rows.filter((row) => row.user_id === ALICE).map((row) => row.cycle_id),
            ["cycle-1", "cycle-2"]
        );
    });

    it("does nothing without a poster or a cycle", async () => {
        const { repository, rows } = createFakeNotificationRepository({ friendsOf });

        assert.equal(await memoryPosted(repository, { posterId: null, cycleId: "cycle-1" }), 0);
        assert.equal(await memoryPosted(repository, { posterId: BOB, cycleId: null }), 0);
        assert.deepEqual(rows, []);
    });
});

describe("replies and mentions", () => {
    it("tells each person in the plan, never the commenter", async () => {
        const { repository, rows } = createFakeNotificationRepository();

        await commentPosted(repository, {
            memory: MEMORY,
            commenterId: BOB,
            commentId: 9,
            plan: [
                { userId: CAROL, type: "comment_reply" },
                { userId: BOB, type: "comment_mention" },
                { userId: ALICE, type: "memory_comment" }
            ]
        });

        assert.deepEqual(summary(rows), [
            { user_id: CAROL, actor_id: BOB, type: "comment_reply", memory_id: 5, comment_id: 9 },
            { user_id: ALICE, actor_id: BOB, type: "memory_comment", memory_id: 5, comment_id: 9 }
        ]);
        assert.deepEqual(await repository.listCommentRecipients({ commentId: 9 }), [String(CAROL), String(ALICE)]);
    });

    it("removes every notification about a deleted comment", async () => {
        const { repository, rows } = createFakeNotificationRepository();

        await commentPosted(repository, {
            memory: MEMORY,
            commenterId: BOB,
            commentId: 9,
            plan: [{ userId: CAROL, type: "comment_mention" }, { userId: ALICE, type: "memory_comment" }]
        });
        await commentDeleted(repository, { commentId: 9 });

        assert.equal(rows.length, 0);
    });
});
