import pool from "../db/connection.js";

import echoCycleService from "./echoCycles.js";
import { withEffectiveStreak } from "./streakRules.js";

// Fields a user may change about themselves. Streaks are not here: the
// server calculates them when memories are created.
const EDITABLE_USER_FIELDS = Object.freeze({
    name: "name",
    username: "username",
    email: "email",
    avatar: "avatar",
    bio: "bio"
});

/** The column updates for a profile change, ignoring any other field. */
export function pickUserUpdates(userData = {}) {
    const updates = [];
    const values = [];

    for (const [field, column] of Object.entries(EDITABLE_USER_FIELDS)) {
        if (Object.prototype.hasOwnProperty.call(userData, field)) {
            updates.push(`${column} = ?`);
            values.push(userData[field]);
        }
    }

    return { updates, values };
}


export async function updateUser(userId, userData) {
    const { updates, values } = pickUserUpdates(userData);

    if (updates.length === 0) {
        const [rows] = await pool.query(
            `
            SELECT
                id,
                name,
                username,
                email,
                avatar,
                bio,
                streak,
                last_streak_cycle_id
            FROM users
            WHERE id = ?
            `,
            [userId]
        );

        return withEffectiveStreak(rows[0], await echoCycleService.getCurrentCycle());
    }

    values.push(userId);

    await pool.query(
        `
        UPDATE users
        SET ${updates.join(", ")}
        WHERE id = ?
        `,
        values
    );

    const [rows] = await pool.query(
        `
        SELECT
            id,
            name,
            username,
            email,
            avatar,
            bio,
            streak,
            last_streak_cycle_id
        FROM users
        WHERE id = ?
        `,
        [userId]
    );

    return withEffectiveStreak(rows[0], await echoCycleService.getCurrentCycle());
}
