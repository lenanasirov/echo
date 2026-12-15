import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { formatLikedBy, mapLikeSummaryFromApi, mapLikerFromApi } from "./likes.js";

const ana = { id: 1, name: "Ana" };
const ben = { id: 2, name: "Ben" };
const cleo = { id: 3, name: "Cleo" };

describe("Liked by", () => {
    it("says nothing without likes", () => {
        assert.equal(formatLikedBy([], 0, 9), "");
    });

    it("names one or two likers", () => {
        assert.equal(formatLikedBy([ana], 1, 9), "Liked by Ana");
        assert.equal(formatLikedBy([ana, ben], 2, 9), "Liked by Ana and Ben");
    });

    it("counts the others when there are more", () => {
        assert.equal(formatLikedBy([ana, ben, cleo], 3, 9), "Liked by Ana and 2 others");
        assert.equal(formatLikedBy([ana, ben, cleo], 41, 9), "Liked by Ana and 40 others");
    });

    it("says you for the viewer", () => {
        assert.equal(formatLikedBy([ana], 1, 1), "Liked by you");
        assert.equal(formatLikedBy([ben, ana], 2, "1"), "Liked by Ben and you");
    });

    it("uses one other when the preview is short of the count", () => {
        assert.equal(formatLikedBy([ana], 2, 9), "Liked by Ana and 1 other");
    });
});

describe("likes from the API", () => {
    it("maps a liker", () => {
        assert.deepEqual(
            mapLikerFromApi({ id: 1, name: "Ana", username: "ana", avatar_url: null, liked_at: "2026-12-15T10:00:00.000Z" }),
            { id: 1, name: "Ana", username: "ana", avatarUrl: null, likedAt: "2026-12-15T10:00:00.000Z" }
        );
    });

    it("maps a like summary, with defaults", () => {
        assert.deepEqual(mapLikeSummaryFromApi({
            like_count: 2,
            liked_by_current_user: 1,
            recent_likers: [{ id: 1, name: "Ana", username: "ana" }]
        }), {
            likes: 2,
            likedByCurrentUser: true,
            recentLikers: [{ id: 1, name: "Ana", username: "ana", avatarUrl: null, likedAt: null }]
        });
        assert.deepEqual(mapLikeSummaryFromApi(undefined), { likes: 0, likedByCurrentUser: false, recentLikers: [] });
    });
});
