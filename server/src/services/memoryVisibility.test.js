import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
    MEMORY_ACCESS,
    getMemoryAccess,
    presentMemory,
    presentMemories,
    assertCanInteract,
    assertEditableCycle,
    normalizeClientRequestId
} from "./memoryVisibility.js";

const VIEWER = 1;
const OTHER = 2;
const STRANGER = 3;
const CURRENT = "cycle-200";
const PAST = "cycle-100";

function memory(overrides = {}) {
    return {
        id: 10,
        user_id: OTHER,
        cycle_id: CURRENT,
        spotify_track_id: "track",
        song_title: "Song",
        song_artist: "Artist",
        song_album_art_url: "https://img/album.jpg",
        mood: "calm",
        caption: "secret caption",
        location: "Tel Aviv",
        image_url: "https://img/photo.jpg",
        image_public_id: "echo/memories/photo",
        selfie_url: "https://img/selfie.jpg",
        selfie_public_id: "echo/memories/selfie",
        created_at: "2026-12-08 10:00:00.000",
        user_name: "Other",
        user_username: "other",
        user_avatar_url: null,
        like_count: 3,
        comment_count: 2,
        liked_by_current_user: 0,
        ...overrides
    };
}

const friendIds = [OTHER];
const posted = { viewerId: VIEWER, friendIds, currentCycleId: CURRENT, viewerHasPosted: true };
const notPosted = { viewerId: VIEWER, friendIds, currentCycleId: CURRENT, viewerHasPosted: false };

describe("getMemoryAccess", () => {
    it("gives owners full access to all of their memories", () => {
        assert.equal(
            getMemoryAccess(memory({ user_id: VIEWER, cycle_id: PAST }), notPosted),
            MEMORY_ACCESS.FULL
        );
        assert.equal(
            getMemoryAccess(memory({ user_id: VIEWER }), notPosted),
            MEMORY_ACCESS.FULL
        );
    });

    it("compares user IDs whether they are numbers or strings", () => {
        assert.equal(
            getMemoryAccess(memory({ user_id: "1" }), notPosted),
            MEMORY_ACCESS.FULL
        );
    });

    it("hides non-friends' memories in every cycle, posted or not", () => {
        for (const context of [posted, notPosted]) {
            assert.equal(
                getMemoryAccess(memory({ user_id: STRANGER }), context),
                MEMORY_ACCESS.HIDDEN
            );
            assert.equal(
                getMemoryAccess(memory({ user_id: STRANGER, cycle_id: PAST }), context),
                MEMORY_ACCESS.HIDDEN
            );
        }
    });

    it("hides everyone else's memories when the viewer has no friends", () => {
        assert.equal(
            getMemoryAccess(memory(), { ...posted, friendIds: [] }),
            MEMORY_ACCESS.HIDDEN
        );
        assert.equal(
            getMemoryAccess(memory(), { ...posted, friendIds: undefined }),
            MEMORY_ACCESS.HIDDEN
        );
    });

    it("matches friend IDs whether they are numbers or strings", () => {
        assert.equal(
            getMemoryAccess(memory(), { ...posted, friendIds: ["2"] }),
            MEMORY_ACCESS.FULL
        );
    });

    it("hides friends' past-cycle memories even after posting", () => {
        assert.equal(
            getMemoryAccess(memory({ cycle_id: PAST }), posted),
            MEMORY_ACCESS.HIDDEN
        );
    });

    it("locks friends' current-cycle memories until the viewer posts", () => {
        assert.equal(getMemoryAccess(memory(), notPosted), MEMORY_ACCESS.LOCKED);
        assert.equal(getMemoryAccess(memory(), posted), MEMORY_ACCESS.FULL);
    });

    it("hides other users' memories when there is no current cycle", () => {
        assert.equal(
            getMemoryAccess(memory(), { viewerId: VIEWER, friendIds, currentCycleId: null, viewerHasPosted: false }),
            MEMORY_ACCESS.HIDDEN
        );
    });

    it("hides everything from a missing viewer", () => {
        assert.equal(
            getMemoryAccess(memory(), { ...posted, viewerId: undefined }),
            MEMORY_ACCESS.HIDDEN
        );
    });
});

describe("presentMemory", () => {
    it("returns only the minimal preview for locked memories", () => {
        const preview = presentMemory(memory(), notPosted);

        assert.deepEqual(preview, {
            id: 10,
            user_id: OTHER,
            cycle_id: CURRENT,
            mood: "calm",
            created_at: "2026-12-08 10:00:00.000",
            user_name: "Other",
            user_username: "other",
            user_avatar_url: null,
            locked: true
        });
    });

    it("returns full memories with locked: false and without the image public ID", () => {
        const full = presentMemory(memory(), posted);

        assert.equal(full.locked, false);
        assert.equal(full.caption, "secret caption");
        assert.equal(full.image_url, "https://img/photo.jpg");
        assert.equal("image_public_id" in full, false);
    });

    it("returns the selfie with a full memory, without its public ID", () => {
        const full = presentMemory(memory(), posted);

        assert.equal(full.selfie_url, "https://img/selfie.jpg");
        assert.equal("selfie_public_id" in full, false);
    });

    it("returns null for hidden memories", () => {
        assert.equal(presentMemory(memory({ cycle_id: PAST }), posted), null);
    });
});

describe("presentMemories", () => {
    it("drops hidden memories and keeps order", () => {
        const rows = [
            memory({ id: 1 }),
            memory({ id: 2, cycle_id: PAST }),
            memory({ id: 3, user_id: VIEWER, cycle_id: PAST }),
            memory({ id: 4, user_id: STRANGER })
        ];

        const result = presentMemories(rows, notPosted);

        assert.deepEqual(result.map((m) => [m.id, m.locked]), [
            [1, true],
            [3, false]
        ]);
    });
});

describe("assertCanInteract", () => {
    it("allows full-access memories", () => {
        assert.doesNotThrow(() => assertCanInteract(memory(), posted));
        assert.doesNotThrow(() =>
            assertCanInteract(memory({ user_id: VIEWER, cycle_id: PAST }), notPosted)
        );
    });

    it("rejects hidden memories with 404 so their existence is not revealed", () => {
        assert.throws(
            () => assertCanInteract(memory({ user_id: STRANGER }), posted),
            { status: 404, code: "memory_not_found" }
        );
        assert.throws(
            () => assertCanInteract(memory({ cycle_id: PAST }), posted),
            { status: 404, code: "memory_not_found" }
        );
        assert.throws(
            () => assertCanInteract(undefined, posted),
            { status: 404 }
        );
    });

    it("rejects locked memories with 403 memory_locked", () => {
        assert.throws(
            () => assertCanInteract(memory(), notPosted),
            { status: 403, code: "memory_locked" }
        );
    });
});

describe("normalizeClientRequestId", () => {
    it("accepts UUIDs", () => {
        const id = "3f2b8c1e-9a4d-4e2f-8b7c-1d2e3f4a5b6c";
        assert.equal(normalizeClientRequestId(id), id);
    });

    it("treats a missing value as null", () => {
        assert.equal(normalizeClientRequestId(undefined), null);
        assert.equal(normalizeClientRequestId(""), null);
    });

    it("rejects malformed values with 400", () => {
        for (const value of ["short", "x".repeat(65), "has space here", 12345678, ["a"]]) {
            assert.throws(
                () => normalizeClientRequestId(value),
                { status: 400, code: "invalid_client_request_id" }
            );
        }
    });
});

describe("assertEditableCycle", () => {
    it("allows editing a memory in the current cycle", () => {
        assert.doesNotThrow(() => assertEditableCycle(memory({ user_id: VIEWER }), CURRENT));
    });

    it("rejects editing a past-cycle memory with 403 memory_cycle_closed", () => {
        assert.throws(
            () => assertEditableCycle(memory({ user_id: VIEWER, cycle_id: PAST }), CURRENT),
            { status: 403, code: "memory_cycle_closed" }
        );
        assert.throws(() => assertEditableCycle(undefined, CURRENT), { status: 403 });
    });
});
