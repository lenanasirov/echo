import pool from "../db/connection.js";

import echoCycleService from "./echoCycles.js";
import { PROFILE_COLUMNS, toUserUpdates, withProfileDetails } from "./profileRules.js";
import { withEffectiveStreak } from "./streakRules.js";

/** The signed-in user's own account, as the API returns it. */
export async function getUser(userId) {
    const [rows] = await pool.query(
        `
        SELECT
            id,
            name,
            username,
            email,
            bio,
            streak,
            last_streak_cycle_id,
            created_at,
            ${PROFILE_COLUMNS}
        FROM users
        WHERE id = ?
        `,
        [userId]
    );

    if (!rows[0]) {
        return null;
    }

    return withProfileDetails(
        withEffectiveStreak(rows[0], await echoCycleService.getCurrentCycle())
    );
}

/** Whether the user shares their location with new Echoes. */
export async function isSharingLocation(userId) {
    const [rows] = await pool.query(
        "SELECT share_location FROM users WHERE id = ?",
        [userId]
    );

    return Boolean(rows[0]?.share_location);
}

/**
 * Saves the profile fields the request includes (see toUserUpdates) and
 * returns the user. Invalid details are a 400 and nothing is saved.
 */
export async function updateUser(userId, userData) {
    const { updates, values } = toUserUpdates(userData);

    if (updates.length > 0) {
        await pool.query(
            `
            UPDATE users
            SET ${updates.join(", ")}
            WHERE id = ?
            `,
            [...values, userId]
        );
    }

    return getUser(userId);
}
