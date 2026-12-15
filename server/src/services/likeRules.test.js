import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
    LIKERS_PAGE_SIZE,
    encodeLikesCursor,
    groupRecentLikers,
    parseLikesCursor,
    toLikersPage,
    withRecentLikers
} from "./likeRules.js";

const like = (memoryId, userId, likedAtMs) => ({
    memory_id: memoryId,
    user_id: userId,
    user_name: `User ${userId}`,
    user_username: `user${userId}`,
    user_avatar_url: null,
    liked_at: new Date(likedAtMs).toISOString(),
    liked_at_ms: likedAtMs
});

describe("likers cursor", () => {
    it("round-trips the time and user", () => {
        const cursor = encodeLikesCursor(like(1, 42, 1765800000123));

        assert.equal(cursor, "1765800000123_42");
        assert.deepEqual(parseLikesCursor(cursor), { likedAtMs: 1765800000123, userId: "42" });
    });

    it("means the first page when it is missing", () => {
        assert.equal(parseLikesCursor(undefined), null);
        assert.equal(parseLikesCursor(""), null);
    });

    it("rejects anything else with a 400", () => {
        for (const value of ["abc", "123", "1_2_3", "-1_2", "1.5_2", "12_x", "1_2; DROP"]) {
            assert.throws(() => parseLikesCursor(value), (error) => error.status === 400 && error.code === "invalid_cursor", value);
        }
    });
});

describe("likers page", () => {
    const rows = Array.from({ length: LIKERS_PAGE_SIZE + 1 }, (_, index) => like(1, 100 - index, 2000 - index));

    it("returns a full page and a cursor when there are more", () => {
        const page = toLikersPage(rows);

        assert.equal(page.likers.length, LIKERS_PAGE_SIZE);
        assert.equal(page.likers[0].id, 100);
        assert.equal(page.next_cursor, encodeLikesCursor(rows[LIKERS_PAGE_SIZE - 1]));
    });

    it("has no cursor on the last page", () => {
        assert.equal(toLikersPage(rows.slice(0, 5)).next_cursor, null);
        assert.deepEqual(toLikersPage([]), { likers: [], next_cursor: null });
    });

    it("presents likers without storage details", () => {
        assert.deepEqual(toLikersPage([like(1, 7, 1000)]).likers[0], {
            id: 7,
            name: "User 7",
            username: "user7",
            avatar_url: null,
            liked_at: new Date(1000).toISOString()
        });
    });
});

describe("recent likers preview", () => {
    it("keeps each Echo's 3 newest likers, newest first", () => {
        const groups = groupRecentLikers([
            like(1, 1, 100), like(1, 2, 400), like(1, 3, 300), like(1, 4, 200),
            like(2, 5, 50)
        ]);

        assert.deepEqual(groups.get("1").map((liker) => liker.id), [2, 3, 4]);
        assert.deepEqual(groups.get("2").map((liker) => liker.id), [5]);
    });

    it("breaks ties in time by user ID, like the list", () => {
        const groups = groupRecentLikers([like(1, 3, 100), like(1, 9, 100)]);

        assert.deepEqual(groups.get("1").map((liker) => liker.id), [9, 3]);
    });

    it("adds likers to full Echoes only", () => {
        const groups = groupRecentLikers([like(1, 2, 100)]);
        const [full, unliked, locked] = withRecentLikers(
            [{ id: 1, locked: false }, { id: 3, locked: false }, { id: 4, locked: true }],
            groups
        );

        assert.deepEqual(full.recent_likers.map((liker) => liker.id), [2]);
        assert.deepEqual(unliked.recent_likers, []);
        assert.equal("recent_likers" in locked, false);
    });
});
