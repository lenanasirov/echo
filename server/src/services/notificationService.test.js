import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { NOTIFICATION_PAGE_SIZE } from "./notificationRules.js";
import { createNotificationService } from "./notificationService.js";
import { createFakeNotificationRepository } from "./testing/fakeNotificationRepository.js";

const ALICE = 101;
const BOB = 202;
const CAROL = 303;

const NOW = new Date("2026-12-12T12:00:00Z");
const DAY = 24 * 60 * 60 * 1000;

function createHarness() {
    const fake = createFakeNotificationRepository({
        memories: new Map([[5, { song_title: "Song", song_artist: "Artist", song_album_art_url: "art.jpg" }]]),
        comments: new Map([[9, { content: "Nice!" }]])
    });

    return {
        ...fake,
        service: createNotificationService({ repository: fake.repository, now: () => NOW })
    };
}

async function addLikes(repository, count, userId = ALICE) {
    for (let index = 0; index < count; index += 1) {
        await repository.add({ userId, actorId: BOB, type: "memory_like", memoryId: 5 });
    }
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
        assert.deepEqual(notifications[0].actor, { id: CAROL, name: "Carol Cole", username: "carol", avatar: null });
        assert.deepEqual(notifications[0].memory, { id: 5, songTitle: "Song", songArtist: "Artist", albumArtUrl: "art.jpg" });
        assert.deepEqual(notifications[0].comment, { id: 9, excerpt: "Nice!" });
        assert.ok(!JSON.stringify(notifications).includes("@example.com"));
    });

    it(`pages ${NOTIFICATION_PAGE_SIZE} at a time with before`, async () => {
        const { repository, service } = createHarness();
        await addLikes(repository, NOTIFICATION_PAGE_SIZE + 5);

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
        await addLikes(repository, NOTIFICATION_PAGE_SIZE);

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
        await addLikes(repository, 3);
        await addLikes(repository, 2, BOB);

        assert.deepEqual(await service.unreadCount(ALICE), { unreadCount: 3 });
    });

    it("marks up to the given notification, so newer ones stay unread", async () => {
        const { repository, service } = createHarness();
        await addLikes(repository, 3);

        // The list was opened showing notifications 1 to 2; 3 arrived later.
        assert.deepEqual(await service.markRead(ALICE, 2), { unreadCount: 1 });

        const { notifications } = await service.list(ALICE);
        assert.deepEqual(notifications.map((n) => [n.id, n.read]), [[3, false], [2, true], [1, true]]);
    });

    it("marks all of them without upTo, and never another user's", async () => {
        const { repository, service } = createHarness();
        await addLikes(repository, 3);
        await addLikes(repository, 2, BOB);

        assert.deepEqual(await service.markRead(ALICE), { unreadCount: 0 });
        assert.deepEqual(await service.unreadCount(BOB), { unreadCount: 2 });
    });

    it("rejects an invalid upTo with 400", async () => {
        const { service } = createHarness();

        await assert.rejects(service.markRead(ALICE, "-1"), { status: 400, code: "invalid_notification_id" });
    });
});
