import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { NOTIFICATION_PAGE_SIZE } from "./notificationRules.js";
import { createNotificationService } from "./notificationService.js";
import { createFakeNotificationRepository } from "./testing/fakeNotificationRepository.js";

const ALICE = 101;
const BOB = 202;
const CAROL = 303;
const DAN = 404;

const NOW = new Date("2026-12-12T12:00:00Z");
const DAY = 24 * 60 * 60 * 1000;

function createHarness(options = {}) {
    const fake = createFakeNotificationRepository({
        memories: new Map([
            [5, { song_title: "Song", song_artist: "Artist", song_album_art_url: "art.jpg", image_url: "photo.jpg" }],
            [6, { song_title: "Other", song_artist: "Artist", song_album_art_url: null }]
        ]),
        comments: new Map([[9, { content: "Nice!" }]]),
        ...options
    });

    return {
        ...fake,
        service: createNotificationService({ repository: fake.repository, now: () => NOW })
    };
}

// Friend requests, which are never grouped.
async function addRequests(repository, count, userId = ALICE) {
    for (let index = 0; index < count; index += 1) {
        await repository.add({ userId, actorId: BOB, type: "friend_request" });
    }
}

async function like(repository, actorId, memoryId = 5, userId = ALICE) {
    await repository.add({ userId, actorId, type: "memory_like", memoryId });
}

describe("createNotificationService", () => {
    it("requires a repository", () => {
        assert.throws(() => createNotificationService({}), /repository is required/);
    });
});

describe("list", () => {
    it("returns only the signed-in user's notifications, newest first", async () => {
        const { repository, service } = createHarness();

        await repository.add({ userId: ALICE, actorId: BOB, type: "friend_request" });
        await repository.add({ userId: BOB, actorId: ALICE, type: "friend_accepted" });
        await repository.add({ userId: ALICE, actorId: CAROL, type: "memory_comment", memoryId: 5, commentId: 9 });

        const { notifications, nextBefore } = await service.list(ALICE);

        assert.deepEqual(notifications.map((n) => n.type), ["memory_comment", "friend_request"]);
        assert.equal(nextBefore, null);
        assert.deepEqual(notifications[0].actor, { id: CAROL, name: "Carol Cole", username: "carol", avatarUrl: null });
        assert.deepEqual(notifications[0].memory, { id: 5, songTitle: "Song", songArtist: "Artist", albumArtUrl: "art.jpg", imageUrl: "photo.jpg" });
        assert.deepEqual(notifications[0].comment, { id: 9, excerpt: "Nice!" });
        assert.ok(!JSON.stringify(notifications).includes("@example.com"));
    });

    it(`pages ${NOTIFICATION_PAGE_SIZE} at a time with before`, async () => {
        const { repository, service } = createHarness();
        await addRequests(repository, NOTIFICATION_PAGE_SIZE + 5);

        const first = await service.list(ALICE);
        assert.equal(first.notifications.length, NOTIFICATION_PAGE_SIZE);
        assert.equal(first.nextBefore, first.notifications.at(-1).id);

        const second = await service.list(ALICE, String(first.nextBefore));
        assert.equal(second.notifications.length, 5);
        assert.equal(second.nextBefore, null);
        assert.ok(second.notifications.every((n) => n.id < first.nextBefore));
    });

    it("says there are no more when the last page is exactly full", async () => {
        const { repository, service } = createHarness();
        await addRequests(repository, NOTIFICATION_PAGE_SIZE);

        assert.equal((await service.list(ALICE)).nextBefore, null);
    });

    it("deletes read notifications older than 90 days, and keeps unread and recent ones", async () => {
        const { repository, rows, service } = createHarness();

        const old = new Date(NOW - 100 * DAY);
        await repository.add({ userId: ALICE, actorId: BOB, type: "friend_request", createdAt: old }); // 1: old, read
        await repository.add({ userId: ALICE, actorId: BOB, type: "friend_accepted", createdAt: old }); // 2: old, unread
        await repository.add({ userId: ALICE, actorId: CAROL, type: "friend_request", createdAt: new Date(NOW - 10 * DAY) }); // 3: recent, read
        await repository.add({ userId: BOB, actorId: ALICE, type: "friend_request", createdAt: old }); // 4: another user's, read
        for (const id of [1, 3, 4]) {
            rows.find((row) => row.id === id).read_at = old;
        }

        const { notifications } = await service.list(ALICE);

        assert.deepEqual(notifications.map((n) => n.id), [3, 2]);
        assert.ok(rows.some((row) => row.user_id === BOB), "other users' notifications are untouched");
    });

    it("rejects an invalid before with 400 before reading anything", async () => {
        const { service } = createHarness();

        await assert.rejects(service.list(ALICE, "abc"), { status: 400, code: "invalid_notification_id" });
    });
});

describe("unread count and marking as read", () => {
    it("counts only the user's unread notifications", async () => {
        const { repository, service } = createHarness();
        await addRequests(repository, 3);
        await addRequests(repository, 2, BOB);

        assert.deepEqual(await service.unreadCount(ALICE), { unreadCount: 3 });
    });

    it("marks up to the given notification, so newer ones stay unread", async () => {
        const { repository, service } = createHarness();
        await addRequests(repository, 3);

        // The list was opened showing notifications 1 to 2; 3 arrived later.
        assert.deepEqual(await service.markRead(ALICE, 2), { unreadCount: 1 });

        const { notifications } = await service.list(ALICE);
        assert.deepEqual(notifications.map((n) => [n.id, n.read]), [[3, false], [2, true], [1, true]]);
    });

    it("marks all of them without upTo, and never another user's", async () => {
        const { repository, service } = createHarness();
        await addRequests(repository, 3);
        await addRequests(repository, 2, BOB);

        assert.deepEqual(await service.markRead(ALICE), { unreadCount: 0 });
        assert.deepEqual(await service.unreadCount(BOB), { unreadCount: 2 });
    });

    it("rejects an invalid upTo with 400", async () => {
        const { service } = createHarness();

        await assert.rejects(service.markRead(ALICE, "-1"), { status: 400, code: "invalid_notification_id" });
    });
});

describe("grouping likes", () => {
    it("shows unread likes on the same memory as one, the newest with the others counted", async () => {
        const { repository, service } = createHarness();
        await like(repository, BOB);                    // 1
        await like(repository, CAROL, 6);               // 2: another memory
        await like(repository, CAROL);                  // 3
        await repository.add({ userId: ALICE, actorId: BOB, type: "friend_request" }); // 4

        const { notifications } = await service.list(ALICE);

        assert.deepEqual(
            notifications.map((n) => [n.id, n.type, n.memory?.id ?? null, n.actor.id, n.othersCount, n.secondActor?.id ?? null]),
            [[4, "friend_request", null, BOB, 0, null], [3, "memory_like", 5, CAROL, 1, BOB], [2, "memory_like", 6, CAROL, 0, null]]
        );
        assert.deepEqual(notifications[1].secondActor, { id: BOB, name: "Bob Brown", username: "bob", avatarUrl: null });
        assert.ok(!JSON.stringify(notifications).includes("@example.com"));
        assert.deepEqual(await service.unreadCount(ALICE), { unreadCount: 3 });
    });

    it("keeps a group together after it is read, and starts a new one for later likes", async () => {
        const { repository, service } = createHarness();
        await like(repository, BOB);    // 1
        await like(repository, CAROL);  // 2
        await service.markRead(ALICE, 2);
        await like(repository, DAN);    // 3: after the list was read

        const { notifications } = await service.list(ALICE);

        assert.deepEqual(notifications.map((n) => [n.id, n.read, n.othersCount]), [[3, false, 0], [2, true, 1]]);
        assert.deepEqual(await service.unreadCount(ALICE), { unreadCount: 1 });
    });

    it("marking the newest like reads the whole group", async () => {
        const { repository, service } = createHarness();
        await like(repository, BOB);
        await like(repository, CAROL);

        assert.deepEqual(await service.markRead(ALICE, 2), { unreadCount: 0 });
    });

    it("never counts the hidden likes of a group on a later page", async () => {
        const { repository, service } = createHarness();
        await like(repository, BOB);                    // 1: grouped under the last like
        await addRequests(repository, NOTIFICATION_PAGE_SIZE - 1);
        await like(repository, CAROL);

        const first = await service.list(ALICE);

        assert.equal(first.notifications.length, NOTIFICATION_PAGE_SIZE);
        assert.equal(first.notifications[0].othersCount, 1);
        assert.equal(first.nextBefore, null);
        assert.deepEqual((await service.list(ALICE, "2")).notifications, []);
    });
});

describe("friends' posts", () => {
    it("counts the other friends who posted in the cycle", async () => {
        const { repository, service } = createHarness({
            friendsOf: new Map([[ALICE, [BOB, CAROL]]]),
            postersOf: new Map([["cycle-1", [BOB, CAROL, ALICE]]])
        });
        await repository.add({ userId: ALICE, actorId: CAROL, type: "friends_posted", cycleId: "cycle-1" });

        const [notification] = (await service.list(ALICE)).notifications;

        assert.equal(notification.type, "friends_posted");
        assert.equal(notification.cycleId, "cycle-1");
        assert.equal(notification.actor.id, CAROL);
        assert.equal(notification.othersCount, 1);
        assert.equal(notification.secondActor.id, BOB);
    });
});
