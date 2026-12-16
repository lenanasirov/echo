import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { groupLatestComments, withLatestComments } from "./commentPreview.js";

const row = (memoryId, id, at, content = `c${id}`) => ({
    id,
    memory_id: memoryId,
    user_id: 7,
    content,
    created_at: new Date(at).toISOString(),
    user_name: "Ana",
    user_username: "ana",
    user_avatar_url: null,
    user_email: "secret@example.com"
});

describe("latest comment preview", () => {
    it("keeps each Echo's newest comment, ties by ID", () => {
        const latest = groupLatestComments([
            row(1, 10, 1000), row(1, 12, 3000), row(1, 11, 2000),
            row(2, 20, 5000), row(2, 21, 5000)
        ]);

        assert.equal(latest.get("1").id, 12);
        assert.equal(latest.get("2").id, 21);
        assert.ok(!("user_email" in latest.get("1")));
    });

    it("adds it to unlocked Echoes only, null without comments", () => {
        const latest = groupLatestComments([row(1, 10, 1000)]);
        const [withOne, without, locked] = withLatestComments(
            [{ id: 1 }, { id: 2 }, { id: 3, locked: true }],
            latest
        );

        assert.equal(withOne.latest_comment.content, "c10");
        assert.equal(without.latest_comment, null);
        assert.ok(!("latest_comment" in locked));
    });
});
