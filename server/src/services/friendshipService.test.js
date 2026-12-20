import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
    FRIENDSHIP_STATUS,
    createFriendshipService,
    parseUserId,
    toPair,
    toFriendshipStatus,
    toContainsPattern
} from "./friendshipService.js";
import {
    ALICE,
    BOB,
    CAROL,
    MISSING,
    createFakeRepository
} from "./testing/fakeFriendshipRepository.js";

function createHarness({ getCurrentCycle, ...options } = {}) {
    const fake = createFakeRepository(options);
    return {
        ...fake,
        service: createFriendshipService({ repository: fake.repository, getCurrentCycle })
    };
}

async function makeFriends(service, a, b) {
    await service.sendRequest(a, b);
    await service.acceptRequest(b, a);
}

describe("helpers", () => {
    it("parses positive whole-number user IDs only", () => {
        assert.equal(parseUserId("202"), 202);
        assert.equal(parseUserId(202), 202);

        for (const value of [undefined, null, "", "0", "-1", "1.5", "abc", "1e3", " 2", "99999999999999999", 0, -4, {}]) {
            assert.throws(() => parseUserId(value), { status: 400, code: "invalid_user_id" });
        }
    });

    it("orders a pair with the smaller ID first", () => {
        assert.deepEqual(toPair(BOB, ALICE), { lowId: ALICE, highId: BOB });
        assert.deepEqual(toPair(ALICE, BOB), { lowId: ALICE, highId: BOB });
    });

    it("derives the status from the viewer's side", () => {
        const pending = { status: "pending", requester_id: ALICE };

        assert.equal(toFriendshipStatus(null, ALICE), "none");
        assert.equal(toFriendshipStatus({ status: null }, ALICE), "none");
        assert.equal(toFriendshipStatus(pending, ALICE), "pending_outgoing");
        assert.equal(toFriendshipStatus(pending, BOB), "pending_incoming");
        assert.equal(toFriendshipStatus({ status: "accepted", requester_id: ALICE }, BOB), "friends");
    });

    it("escapes LIKE wildcards in search terms", () => {
        assert.equal(toContainsPattern("100%_a!"), "%100!%!_a!!%");
    });
});

describe("friend requests", () => {
    it("sends a request that each side sees from its own direction", async () => {
        const { service, pairs } = createHarness();

        assert.deepEqual(await service.sendRequest(BOB, String(ALICE)), {
            status: FRIENDSHIP_STATUS.PENDING_OUTGOING
        });

        const row = pairs.get(`${ALICE}:${BOB}`);
        assert.equal(row.requester_id, BOB);
        assert.equal(row.status, "pending");

        const bobRequests = await service.listRequests(BOB);
        const aliceRequests = await service.listRequests(ALICE);

        assert.deepEqual(bobRequests.outgoing.map((r) => r.user.id), [ALICE]);
        assert.deepEqual(bobRequests.incoming, []);
        assert.deepEqual(aliceRequests.incoming.map((r) => r.user.id), [BOB]);
        assert.deepEqual(aliceRequests.outgoing, []);
    });

    it("rejects requests to yourself and to users who don't exist", async () => {
        const { service } = createHarness();

        await assert.rejects(service.sendRequest(ALICE, ALICE), { status: 400, code: "cannot_friend_self" });
        await assert.rejects(service.sendRequest(ALICE, MISSING), { status: 404, code: "user_not_found" });
        await assert.rejects(service.sendRequest(ALICE, "nope"), { status: 400, code: "invalid_user_id" });
    });

    it("rejects a duplicate request with 409", async () => {
        const { service } = createHarness();

        await service.sendRequest(ALICE, BOB);

        await assert.rejects(service.sendRequest(ALICE, BOB), { status: 409, code: "request_already_sent" });
    });

    it("rejects a request between friends with 409", async () => {
        const { service } = createHarness();

        await makeFriends(service, ALICE, BOB);

        await assert.rejects(service.sendRequest(ALICE, BOB), { status: 409, code: "already_friends" });
        await assert.rejects(service.sendRequest(BOB, ALICE), { status: 409, code: "already_friends" });
    });

    it("accepts automatically when the other user already sent a request", async () => {
        const { service } = createHarness();

        await service.sendRequest(BOB, ALICE);

        assert.deepEqual(await service.sendRequest(ALICE, BOB), { status: FRIENDSHIP_STATUS.FRIENDS });
        assert.deepEqual(await service.getFriendIds(ALICE), [BOB]);
        assert.deepEqual(await service.getFriendIds(BOB), [ALICE]);
    });

    it("turns concurrent crossed requests into one friendship", async () => {
        // Bob's request is saved between Alice's read and Alice's insert.
        let raced = false;
        const { service, pairs } = createHarness({
            hooks: {
                beforeInsert: async ({ lowId, highId }) => {
                    if (!raced) {
                        raced = true;
                        pairs.set(`${lowId}:${highId}`, {
                            user_low_id: lowId,
                            user_high_id: highId,
                            requester_id: BOB,
                            status: "pending",
                            created_at: new Date(),
                            accepted_at: null
                        });
                    }
                }
            }
        });

        assert.deepEqual(await service.sendRequest(ALICE, BOB), { status: FRIENDSHIP_STATUS.FRIENDS });
        assert.equal(pairs.size, 1);
        assert.equal(pairs.get(`${ALICE}:${BOB}`).status, "accepted");
    });

    it("treats a concurrent identical request as a duplicate", async () => {
        let raced = false;
        const { service, pairs } = createHarness({
            hooks: {
                beforeInsert: async ({ lowId, highId, requesterId }) => {
                    if (!raced) {
                        raced = true;
                        pairs.set(`${lowId}:${highId}`, {
                            user_low_id: lowId,
                            user_high_id: highId,
                            requester_id: requesterId,
                            status: "pending",
                            created_at: new Date(),
                            accepted_at: null
                        });
                    }
                }
            }
        });

        await assert.rejects(service.sendRequest(ALICE, BOB), { status: 409, code: "request_already_sent" });
        assert.equal(pairs.size, 1);
    });

    it("sends a fresh request if the crossed one was cancelled meanwhile", async () => {
        const fake = createFakeRepository();
        const service = createFriendshipService({ repository: fake.repository });
        await service.sendRequest(BOB, ALICE);

        // Bob cancels just before Alice's automatic accept runs.
        fake.repository.acceptPendingRequest = (original => async (args) => {
            fake.pairs.delete(`${ALICE}:${BOB}`);
            fake.repository.acceptPendingRequest = original;
            return original(args);
        })(fake.repository.acceptPendingRequest);

        assert.deepEqual(await service.sendRequest(ALICE, BOB), { status: FRIENDSHIP_STATUS.PENDING_OUTGOING });
        assert.equal(fake.pairs.get(`${ALICE}:${BOB}`).requester_id, ALICE);
    });
});

describe("accept, decline, cancel, and remove", () => {
    it("lets only the addressee accept", async () => {
        const { service } = createHarness();
        await service.sendRequest(ALICE, BOB);

        await assert.rejects(service.acceptRequest(ALICE, BOB), { status: 404, code: "request_not_found" });
        await assert.rejects(service.acceptRequest(CAROL, ALICE), { status: 404, code: "request_not_found" });
        await assert.rejects(service.acceptRequest(CAROL, BOB), { status: 404, code: "request_not_found" });

        assert.deepEqual(await service.acceptRequest(BOB, ALICE), { status: FRIENDSHIP_STATUS.FRIENDS });
        await assert.rejects(service.acceptRequest(BOB, ALICE), { status: 404, code: "request_not_found" });
    });

    it("lets the addressee decline and the requester cancel, so a new request can follow", async () => {
        const { service, pairs } = createHarness();

        await service.sendRequest(ALICE, BOB);
        assert.deepEqual(await service.deleteRequest(BOB, ALICE), { status: "none" });
        assert.equal(pairs.size, 0);

        await service.sendRequest(ALICE, BOB);
        assert.deepEqual(await service.deleteRequest(ALICE, BOB), { status: "none" });
        assert.equal(pairs.size, 0);

        assert.deepEqual(await service.sendRequest(BOB, ALICE), { status: "pending_outgoing" });
    });

    it("doesn't let a third user decline or cancel someone else's request", async () => {
        const { service, pairs } = createHarness();
        await service.sendRequest(ALICE, BOB);

        await assert.rejects(service.deleteRequest(CAROL, ALICE), { status: 404, code: "request_not_found" });
        await assert.rejects(service.deleteRequest(CAROL, BOB), { status: 404, code: "request_not_found" });
        assert.equal(pairs.size, 1);
    });

    it("doesn't treat an accepted friendship as a request", async () => {
        const { service } = createHarness();
        await makeFriends(service, ALICE, BOB);

        await assert.rejects(service.deleteRequest(ALICE, BOB), { status: 404, code: "request_not_found" });
        assert.deepEqual(await service.getFriendIds(ALICE), [BOB]);
    });

    it("removes a friend for both users", async () => {
        const { service } = createHarness();
        await makeFriends(service, ALICE, BOB);

        assert.deepEqual(await service.removeFriend(BOB, ALICE), { status: "none" });
        assert.deepEqual(await service.getFriendIds(ALICE), []);
        assert.deepEqual(await service.getFriendIds(BOB), []);

        await assert.rejects(service.removeFriend(ALICE, BOB), { status: 404, code: "friendship_not_found" });
    });

    it("doesn't remove a pending request as if it were a friendship", async () => {
        const { service, pairs } = createHarness();
        await service.sendRequest(ALICE, BOB);

        await assert.rejects(service.removeFriend(BOB, ALICE), { status: 404, code: "friendship_not_found" });
        assert.equal(pairs.size, 1);
    });

    it("lists friends with public fields only", async () => {
        const { service } = createHarness();
        await makeFriends(service, ALICE, BOB);

        const [friend] = await service.listFriends(ALICE);

        assert.deepEqual(Object.keys(friend).sort(), ["avatarUrl", "friendsSince", "id", "name", "username"]);
        assert.equal(friend.id, BOB);
    });
});

describe("user search", () => {
    it("requires 2 to 50 characters after trimming", async () => {
        const { service } = createHarness();

        await assert.rejects(service.searchUsers(ALICE, " b "), { status: 400, code: "query_too_short" });
        await assert.rejects(service.searchUsers(ALICE, undefined), { status: 400, code: "query_too_short" });
        await assert.rejects(service.searchUsers(ALICE, "x".repeat(51)), { status: 400, code: "query_too_long" });
    });

    it("returns matches with each user's friendship status and no private fields", async () => {
        const { service } = createHarness();
        await service.sendRequest(ALICE, BOB);
        await service.sendRequest(CAROL, ALICE);

        const results = await service.searchUsers(ALICE, "ro");

        assert.deepEqual(
            results.map((user) => [user.username, user.friendshipStatus]),
            [["bob", "pending_outgoing"], ["carol", "pending_incoming"]]
        );

        for (const user of results) {
            assert.deepEqual(Object.keys(user).sort(), ["avatarUrl", "friendshipStatus", "id", "name", "username"]);
        }
    });

    it("excludes the current user and treats wildcards literally", async () => {
        const { service } = createHarness();

        assert.deepEqual(await service.searchUsers(ALICE, "alice"), []);
        assert.deepEqual((await service.searchUsers(ALICE, "0%_")).map((u) => u.username), ["carol"]);
        assert.deepEqual(await service.searchUsers(ALICE, "%%"), []);
    });
});

describe("friend suggestions", () => {
    it("suggests people with no friendship or request yet, mutual friends first", async () => {
        const { service, users } = createHarness({ lastEchoAt: { [CAROL]: 5 } });
        users.set(404, { id: 404, name: "Dan Dee", username: "dan", email: "dan@example.com", password_hash: "x" });
        users.set(505, { id: 505, name: "Eve Eden", username: "eve", email: "eve@example.com", password_hash: "x" });

        // Alice and Bob are friends; Bob is friends with Dan, so Dan has one
        // mutual friend with Alice. Alice has asked Eve: no suggestion.
        await makeFriends(service, ALICE, BOB);
        await makeFriends(service, BOB, 404);
        await service.sendRequest(ALICE, 505);

        const suggestions = await service.suggestFriends(ALICE);

        assert.deepEqual(suggestions, [
            { id: 404, name: "Dan Dee", username: "dan", avatarUrl: null, mutualFriends: 1 },
            { id: CAROL, name: "Carol 100%_done", username: "carol", avatarUrl: null, mutualFriends: 0 }
        ]);
    });

    it("orders people without mutual friends by their latest Echo, then newest", async () => {
        const { service, users } = createHarness({ lastEchoAt: { [BOB]: 1, [CAROL]: 9 } });
        users.set(404, { id: 404, name: "Dan Dee", username: "dan", email: "dan@example.com", password_hash: "x" });

        assert.deepEqual((await service.suggestFriends(ALICE)).map((user) => user.username), ["carol", "bob", "dan"]);
    });

    it("has no suggestions when there is no one left to add", async () => {
        const { service } = createHarness();
        await makeFriends(service, ALICE, BOB);
        await service.sendRequest(CAROL, ALICE);

        assert.deepEqual(await service.suggestFriends(ALICE), []);
    });
});

describe("profiles", () => {
    it("returns public fields, friend count, and status without private data", async () => {
        const { service } = createHarness();
        await makeFriends(service, ALICE, BOB);
        await service.sendRequest(CAROL, ALICE);

        const bob = await service.getProfile(ALICE, "bob");
        assert.deepEqual(bob, {
            id: BOB,
            name: "Bob Brown",
            username: "bob",
            avatarUrl: null,
            bio: null,
            joinedAt: null,
            topMood: null,
            echoCount: 0,
            streak: 0,
            profileSong: null,
            favoriteGenres: [],
            friendCount: 1,
            friendshipStatus: "friends"
        });

        const alice = await service.getProfile(BOB, "alice");
        assert.equal(alice.avatarUrl, "https://res.cloudinary.com/demo/alice.jpg");
        assert.deepEqual(alice.profileSong, {
            id: "4uLU6hMCjMI75M1A2tKUQC",
            title: "Song",
            artist: "Artist",
            albumArtUrl: null
        });
        assert.deepEqual(alice.favoriteGenres, ["pop", "jazz"]);

        assert.equal((await service.getProfile(ALICE, "carol")).friendshipStatus, "pending_incoming");
        assert.equal((await service.getProfile(CAROL, "alice")).friendshipStatus, "pending_outgoing");
        assert.equal((await service.getProfile(ALICE, "alice")).friendshipStatus, "self");
    });

    it("shows the top mood to everyone", async () => {
        const { service } = createHarness({ topMoods: { [BOB]: "😊 Happy" } });
        await makeFriends(service, ALICE, BOB);

        assert.equal((await service.getProfile(ALICE, "bob")).topMood, "😊 Happy");
        assert.equal((await service.getProfile(BOB, "bob")).topMood, "😊 Happy");
        assert.equal((await service.getProfile(CAROL, "bob")).topMood, "😊 Happy");
        assert.equal((await service.getProfile(ALICE, "carol")).topMood, null);
    });

    it("shows the Echo count and streak to everyone, even at 0", async () => {
        const { service } = createHarness({
            echoCounts: { [BOB]: 7 },
            streaks: {
                [BOB]: { streak: 4, last_streak_cycle_id: 10 },
                [CAROL]: { streak: 3, last_streak_cycle_id: 2 }
            },
            getCurrentCycle: async () => ({ id: 11, previous_cycle_id: 10 })
        });
        await makeFriends(service, ALICE, BOB);
        await makeFriends(service, ALICE, CAROL);

        const bob = await service.getProfile(ALICE, "bob");
        assert.equal(bob.echoCount, 7);
        assert.equal(bob.streak, 4);
        assert.equal((await service.getProfile(BOB, "bob")).streak, 4);

        // Carol missed a cycle, so her streak reads 0.
        const carol = await service.getProfile(ALICE, "carol");
        assert.equal(carol.echoCount, 0);
        assert.equal(carol.streak, 0);

        // People who aren't friends see the same numbers.
        const stranger = await service.getProfile(CAROL, "bob");
        assert.equal(stranger.echoCount, 7);
        assert.equal(stranger.streak, 4);
    });

    it("returns 404 for unknown usernames", async () => {
        const { service } = createHarness();

        await assert.rejects(service.getProfile(ALICE, "nobody"), { status: 404, code: "user_not_found" });
        await assert.rejects(service.getProfile(ALICE, "  "), { status: 404, code: "user_not_found" });
    });
});
