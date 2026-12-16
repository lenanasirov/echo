import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createMemoryVibeService } from "./memoryVibeService.js";
import { CURRENT, PAST, createFakeMemoryVibeRepository } from "./testing/fakeMemoryVibeRepository.js";

const VIEWER = 1;
const OWNER = 2;
const LATE = 3; // a friend who hasn't posted today
const STRANGER = 4;
const OTHER_FRIEND = 5;

const ECHO = 10; // OWNER's, today
const OWN_ECHO = 11; // VIEWER's, today
const OLD_ECHO = 12; // OWNER's, a past cycle

const friend = (name) => ({ friendIds: [OWNER], hasPosted: true, name });

function setup(extraPeople = {}) {
    const fake = createFakeMemoryVibeRepository({
        memories: [
            { id: ECHO, user_id: OWNER, cycle_id: CURRENT },
            { id: OWN_ECHO, user_id: VIEWER, cycle_id: CURRENT },
            { id: OLD_ECHO, user_id: OWNER, cycle_id: PAST }
        ],
        people: {
            [VIEWER]: friend("Viewer"),
            [OWNER]: { friendIds: [VIEWER, LATE, OTHER_FRIEND], hasPosted: true, name: "Owner" },
            [LATE]: { friendIds: [OWNER], hasPosted: false, name: "Late" },
            [STRANGER]: { friendIds: [], hasPosted: true, name: "Stranger" },
            [OTHER_FRIEND]: friend("Other"),
            ...extraPeople
        }
    });

    return { ...fake, service: createMemoryVibeService({ repository: fake.repository }) };
}

const rejectsWith = (promise, status, code) =>
    assert.rejects(promise, (error) => error.status === status && error.code === code);

describe("setting a vibe", () => {
    it("saves it, tells the Echo's owner, and makes it the one-tap vibe", async () => {
        const { service, vibeOf, lastVibeOf, notifications } = setup();

        const result = await service.setMemoryVibe(ECHO, VIEWER, "dying");

        assert.equal(vibeOf(ECHO, VIEWER).vibe, "dying");
        assert.equal(lastVibeOf(VIEWER), "dying");
        assert.deepEqual(notifications(), [{ userId: OWNER, actorId: VIEWER, type: "memory_like", memoryId: ECHO }]);
        assert.equal(result.vibes.vibe_count, 1);
        assert.equal(result.vibes.viewer_vibe, "dying");
        assert.equal(result.vibes.last_vibe, "dying");
        assert.equal(result.previousPhotoPublicId, null);
    });

    it("changes it in place: still one per person, and no new notification", async () => {
        const { service, vibeCount, notifications } = setup();

        await service.setMemoryVibe(ECHO, VIEWER, "dying");
        const result = await service.setMemoryVibe(ECHO, VIEWER, "wow");

        assert.equal(vibeCount(ECHO), 1);
        assert.equal(result.vibes.viewer_vibe, "wow");
        assert.deepEqual(result.vibes.vibe_counts, { wow: 1 });
        assert.equal(notifications().length, 1);
    });

    it("counts each friend's vibe once", async () => {
        const { service } = setup();

        await service.setMemoryVibe(ECHO, VIEWER, "dying");
        await service.setMemoryVibe(ECHO, OTHER_FRIEND, "dying");
        const result = await service.setMemoryVibe(ECHO, OTHER_FRIEND, "aww");

        assert.equal(result.vibes.vibe_count, 2);
        assert.deepEqual(result.vibes.vibe_counts, { dying: 1, aww: 1 });
    });

    it("trims the vibe it's given", async () => {
        const { service, vibeOf } = setup();

        await service.setMemoryVibe(ECHO, VIEWER, "  hyped ");

        assert.equal(vibeOf(ECHO, VIEWER).vibe, "hyped");
    });
});

describe("snapped reactions", () => {
    const photo = { url: "https://img/moment.jpg", publicId: "moment-1" };

    it("keep their photo, and don't become the one-tap vibe", async () => {
        const { service, vibeOf, lastVibeOf } = setup();

        await service.setMemoryVibe(ECHO, VIEWER, "love");
        await service.setMemoryVibe(ECHO, VIEWER, "party", { photo });

        assert.equal(vibeOf(ECHO, VIEWER).vibe, "party");
        assert.equal(vibeOf(ECHO, VIEWER).photo_public_id, "moment-1");
        assert.equal(lastVibeOf(VIEWER), "love");
    });

    it("hand back the photo a new vibe replaces, so it can be deleted", async () => {
        const { service, vibeOf } = setup();

        await service.setMemoryVibe(ECHO, VIEWER, "party", { photo });
        const snappedAgain = await service.setMemoryVibe(ECHO, VIEWER, "omg", { photo: { url: "u2", publicId: "moment-2" } });
        const regular = await service.setMemoryVibe(ECHO, VIEWER, "wow");

        assert.equal(snappedAgain.previousPhotoPublicId, "moment-1");
        assert.equal(regular.previousPhotoPublicId, "moment-2");
        assert.equal(vibeOf(ECHO, VIEWER).photo_public_id, null);
    });

    it("are refused without a photo, and regular vibes are refused with one", async () => {
        const { service, vibeCount } = setup();

        await rejectsWith(service.setMemoryVibe(ECHO, VIEWER, "party"), 400, "vibe_photo_required");
        await rejectsWith(service.setMemoryVibe(ECHO, VIEWER, "wow", { photo }), 400, "vibe_photo_not_allowed");
        await rejectsWith(service.setMemoryVibe(ECHO, VIEWER, "nope"), 400, "invalid_vibe");
        assert.equal(vibeCount(ECHO), 0);
    });
});

describe("removing a vibe", () => {
    it("deletes it and its notification, and hands back its photo", async () => {
        const { service, vibeOf, notifications } = setup();

        await service.setMemoryVibe(ECHO, VIEWER, "party", { photo: { url: "u", publicId: "moment-1" } });
        const result = await service.removeMemoryVibe(ECHO, VIEWER);

        assert.equal(vibeOf(ECHO, VIEWER), null);
        assert.deepEqual(notifications(), []);
        assert.equal(result.previousPhotoPublicId, "moment-1");
        assert.equal(result.vibes.vibe_count, 0);
        assert.equal(result.vibes.viewer_vibe, null);
    });

    it("leaves other people's vibes and notifications alone", async () => {
        const { service, vibeOf, notifications } = setup();

        await service.setMemoryVibe(ECHO, VIEWER, "dying");
        await service.setMemoryVibe(ECHO, OTHER_FRIEND, "wow");
        await service.removeMemoryVibe(ECHO, VIEWER);

        assert.equal(vibeOf(ECHO, OTHER_FRIEND).vibe, "wow");
        assert.deepEqual(notifications().map((n) => n.actorId), [OTHER_FRIEND]);
    });

    it("is a 404 when there's no vibe to remove, and changes nothing", async () => {
        const { service, vibeOf } = setup();

        await service.setMemoryVibe(ECHO, OTHER_FRIEND, "wow");
        await rejectsWith(service.removeMemoryVibe(ECHO, VIEWER), 404, "vibe_not_found");
        assert.equal(vibeOf(ECHO, OTHER_FRIEND).vibe, "wow");
    });
});

describe("who may give a vibe", () => {
    it("refuses your own Echo", async () => {
        const { service, vibeCount } = setup();

        await rejectsWith(service.setMemoryVibe(OWN_ECHO, VIEWER, "love"), 403, "own_memory");
        await rejectsWith(service.assertCanVibe(OWN_ECHO, VIEWER), 403, "own_memory");
        assert.equal(vibeCount(OWN_ECHO), 0);
    });

    it("hides Echoes the viewer can't see: past cycles, non-friends, missing", async () => {
        const { service } = setup();

        for (const [memoryId, userId] of [[OLD_ECHO, VIEWER], [ECHO, STRANGER], [999, VIEWER]]) {
            await rejectsWith(service.setMemoryVibe(memoryId, userId, "love"), 404, "memory_not_found");
            await rejectsWith(service.removeMemoryVibe(memoryId, userId), 404, "memory_not_found");
            await rejectsWith(service.getMemoryVibers(memoryId, userId), 404, "memory_not_found");
        }
    });

    it("keeps locked Echoes locked until the viewer posts", async () => {
        const { service, vibeCount } = setup();

        await rejectsWith(service.setMemoryVibe(ECHO, LATE, "love"), 403, "memory_locked");
        await rejectsWith(service.removeMemoryVibe(ECHO, LATE), 403, "memory_locked");
        await rejectsWith(service.getMemoryVibers(ECHO, LATE), 403, "memory_locked");
        assert.equal(vibeCount(ECHO), 0);
    });
});

describe("listing who gave vibes", () => {
    it("lists people newest first, a page at a time, and lets the owner see them", async () => {
        const many = Object.fromEntries(Array.from({ length: 31 }, (_, index) => [100 + index, friend(`F${index}`)]));
        const { service } = setup(many);

        for (let index = 0; index < 31; index += 1) {
            await service.setMemoryVibe(ECHO, 100 + index, index % 2 ? "wow" : "dying");
        }

        const first = await service.getMemoryVibers(ECHO, OWNER);
        assert.equal(first.vibers.length, 30);
        assert.equal(first.vibers[0].id, 130);
        assert.ok(first.next_cursor);

        const second = await service.getMemoryVibers(ECHO, OWNER, { before: first.next_cursor });
        assert.deepEqual(second.vibers.map((viber) => viber.id), [100]);
        assert.equal(second.next_cursor, null);

        const wows = await service.getMemoryVibers(ECHO, VIEWER, { vibe: "wow" });
        assert.equal(wows.vibers.length, 15);
        assert.ok(wows.vibers.every((viber) => viber.vibe === "wow"));
    });

    it("refuses an unknown vibe filter or a bad page", async () => {
        const { service } = setup();

        await rejectsWith(service.getMemoryVibers(ECHO, VIEWER, { vibe: "nope" }), 400, "invalid_vibe");
        await rejectsWith(service.getMemoryVibers(ECHO, VIEWER, { before: "not-a-cursor" }), 400, "invalid_cursor");
    });
});
