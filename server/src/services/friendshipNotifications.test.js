import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createFriendshipService, toPair } from "./friendshipService.js";
import { ALICE, BOB, CAROL, createFakeRepository } from "./testing/fakeFriendshipRepository.js";
import {
    createFakeNotificationRepository,
    createFakeTransaction
} from "./testing/fakeNotificationRepository.js";

// Friendship changes and the notifications they cause (issue #45).

function createHarness(options) {
    const friendships = createFakeRepository(options);
    const notifications = createFakeNotificationRepository();

    return {
        friendships,
        rows: notifications.rows,
        service: createFriendshipService({
            repository: friendships.repository,
            transaction: createFakeTransaction({
                friendships: friendships.repository,
                notifications: notifications.repository
            })
        })
    };
}

function summary(rows) {
    return rows.map(({ user_id, actor_id, type }) => ({ user_id, actor_id, type }));
}

describe("friendship notifications", () => {
    it("tells the addressee about a request", async () => {
        const { service, rows } = createHarness();

        await service.sendRequest(ALICE, BOB);

        assert.deepEqual(summary(rows), [{ user_id: BOB, actor_id: ALICE, type: "friend_request" }]);
    });

    it("tells the requester when the request is accepted, and clears the request", async () => {
        const { service, rows } = createHarness();

        await service.sendRequest(ALICE, BOB);
        await service.acceptRequest(BOB, ALICE);

        assert.deepEqual(summary(rows), [{ user_id: ALICE, actor_id: BOB, type: "friend_accepted" }]);
    });

    it("treats a request back as accepting, and tells the first requester", async () => {
        const { service, rows } = createHarness();

        await service.sendRequest(ALICE, BOB);
        await service.sendRequest(BOB, ALICE);

        assert.deepEqual(summary(rows), [{ user_id: ALICE, actor_id: BOB, type: "friend_accepted" }]);
    });

    it("removes the request when it is declined or cancelled", async () => {
        const { service, rows } = createHarness();

        await service.sendRequest(ALICE, BOB);
        await service.deleteRequest(BOB, ALICE); // declined
        assert.equal(rows.length, 0);

        await service.sendRequest(ALICE, BOB);
        await service.deleteRequest(ALICE, BOB); // cancelled
        assert.equal(rows.length, 0);
    });

    it("removes the acceptance when the friend is removed, leaving other friends' alone", async () => {
        const { service, rows } = createHarness();

        await service.sendRequest(ALICE, BOB);
        await service.acceptRequest(BOB, ALICE);
        await service.sendRequest(ALICE, CAROL);
        await service.acceptRequest(CAROL, ALICE);
        await service.removeFriend(BOB, ALICE);

        assert.deepEqual(summary(rows), [{ user_id: ALICE, actor_id: CAROL, type: "friend_accepted" }]);
    });

    it("creates nothing when the action fails", async () => {
        const { service, rows } = createHarness();

        await assert.rejects(service.acceptRequest(BOB, ALICE), { status: 404 });
        await assert.rejects(service.deleteRequest(BOB, ALICE), { status: 404 });
        await assert.rejects(service.removeFriend(BOB, ALICE), { status: 404 });
        await assert.rejects(service.sendRequest(ALICE, ALICE), { status: 400 });

        assert.equal(rows.length, 0);
    });

    it("creates one notification when a request for the same pair is saved at the same moment", async () => {
        // Bob's request lands first, so Alice's insert fails and her send
        // accepts his request instead: Bob is told it was accepted, and
        // the failed insert leaves no notification behind.
        let raced = false;
        const { service, rows, friendships } = createHarness({
            hooks: {
                async beforeInsert() {
                    if (!raced) {
                        raced = true;
                        const { lowId, highId } = toPair(ALICE, BOB);
                        await friendships.repository.insertPendingRequest({ lowId, highId, requesterId: BOB });
                    }
                }
            }
        });

        assert.deepEqual(await service.sendRequest(ALICE, BOB), { status: "friends" });
        assert.deepEqual(summary(rows), [{ user_id: BOB, actor_id: ALICE, type: "friend_accepted" }]);
    });
});
