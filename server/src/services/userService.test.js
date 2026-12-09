import assert from "node:assert/strict";
import { describe, it, after } from "node:test";

import { pickUserUpdates } from "./userService.js";
import pool from "../db/connection.js";

after(() => pool.end());

describe("pickUserUpdates", () => {
    it("keeps profile fields", () => {
        assert.deepEqual(
            pickUserUpdates({ name: "Lena", bio: "Hi", avatar: "🎧" }),
            { updates: ["name = ?", "avatar = ?", "bio = ?"], values: ["Lena", "🎧", "Hi"] }
        );
    });

    it("ignores streak fields and anything else a client sends", () => {
        assert.deepEqual(
            pickUserUpdates({
                streak: 99,
                lastStreakCycleId: "cycle-x",
                last_streak_cycle_id: "cycle-x",
                id: 5,
                password_hash: "x"
            }),
            { updates: [], values: [] }
        );
    });
});
