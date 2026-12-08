import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
    FRIENDSHIP_STATUS,
    getFriendActions,
    getStatusAfterConflict,
    normalizeSearchQuery,
    createLatestRequestTracker
} from "./friendship.js";

describe("getFriendActions", () => {
    it("offers the action that matches each status", () => {
        const types = (status) => getFriendActions(status).map((action) => action.type);

        assert.deepEqual(types(FRIENDSHIP_STATUS.NONE), ["send"]);
        assert.deepEqual(types(FRIENDSHIP_STATUS.PENDING_OUTGOING), ["cancel"]);
        assert.deepEqual(types(FRIENDSHIP_STATUS.PENDING_INCOMING), ["accept", "decline"]);
        assert.deepEqual(types(FRIENDSHIP_STATUS.FRIENDS), ["remove"]);
        assert.deepEqual(types(FRIENDSHIP_STATUS.SELF), []);
        assert.deepEqual(types(undefined), []);
    });

    it("asks for confirmation only before removing a friend", () => {
        const confirmed = Object.values(FRIENDSHIP_STATUS)
            .flatMap(getFriendActions)
            .filter((action) => action.confirm)
            .map((action) => action.type);

        assert.deepEqual(confirmed, ["remove"]);
    });
});

describe("getStatusAfterConflict", () => {
    it("maps conflicts whose outcome is known", () => {
        assert.equal(getStatusAfterConflict("already_friends"), "friends");
        assert.equal(getStatusAfterConflict("request_already_sent"), "pending_outgoing");
    });

    it("returns null when the status must be reloaded", () => {
        assert.equal(getStatusAfterConflict("request_not_found"), null);
        assert.equal(getStatusAfterConflict("friendship_not_found"), null);
        assert.equal(getStatusAfterConflict(undefined), null);
    });
});

describe("normalizeSearchQuery", () => {
    it("trims and requires at least 2 characters", () => {
        assert.equal(normalizeSearchQuery("  bo  "), "bo");
        assert.equal(normalizeSearchQuery(" b "), "");
        assert.equal(normalizeSearchQuery(undefined), "");
    });
});

describe("createLatestRequestTracker", () => {
    it("recognizes only the most recent request", () => {
        const tracker = createLatestRequestTracker();
        const first = tracker.start();
        const second = tracker.start();

        assert.equal(tracker.isLatest(first), false);
        assert.equal(tracker.isLatest(second), true);

        tracker.invalidate();
        assert.equal(tracker.isLatest(second), false);
    });
});
