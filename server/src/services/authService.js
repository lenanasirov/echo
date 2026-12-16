import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import pool from "../db/connection.js";
import { PROFILE_COLUMNS } from "./profileRules.js";

// The database assigns the ID (AUTO_INCREMENT), so registrations made in the
// same millisecond can't collide. `query` is injectable for tests.
export async function registerUser(userData, {
    query = (sql, params) => pool.query(sql, params)
} = {}) {
    const {
        name,
        username,
        email,
        password
    } = userData;

    const passwordHash = await bcrypt.hash(password, 12);

    const [result] = await query(`
        INSERT INTO users (
            name,
            username,
            email,
            password_hash
        )
        VALUES (?, ?, ?, ?)
    `, [
        name,
        username,
        email,
        passwordHash
    ]);

    return {
        id: result.insertId,
        name,
        username,
        email
    };
}

export async function findUserByEmail(email) {
    const [rows] = await pool.query(`
        SELECT
            id,
            name,
            username,
            email,
            password_hash,
            bio,
            streak,
            last_streak_cycle_id,
            last_vibe,
            created_at,
            ${PROFILE_COLUMNS}
        FROM users
        WHERE email = ?
    `, [email]);

    return rows[0] || null;
}

export async function getUserById(userId) {
    const [rows] = await pool.query(`
        SELECT
            id,
            name,
            username,
            email,
            bio,
            streak,
            last_streak_cycle_id,
            last_vibe,
            created_at,
            ${PROFILE_COLUMNS}
        FROM users
        WHERE id = ?
    `, [userId]);

    return rows[0] || null;
}

export async function verifyPassword(password, passwordHash) {
    return bcrypt.compare(password, passwordHash);
}

export function generateToken(userId) {
    return jwt.sign(
        { userId },
        process.env.JWT_SECRET,
        {
            expiresIn: process.env.JWT_EXPIRES_IN
        }
    );
}