import {
    registerUser,
    findUserByEmail,
    getUserById,
    verifyPassword,
    generateToken
} from "../services/authService.js";
import echoCycleService from "../services/echoCycles.js";
import { USERNAME_RULE, isValidUsername, withProfileDetails } from "../services/profileRules.js";
import { withEffectiveStreak } from "../services/streakRules.js";

// Users are returned with the streak they currently have: 0 once they
// missed a cycle, even before they post again, and with their profile
// details (photo, song, genres) in the API's shape.
async function presentUser(user) {
    return withProfileDetails(
        withEffectiveStreak(user, await echoCycleService.getCurrentCycle())
    );
}

function setAuthCookie(res, token) {
    res.cookie("token", token, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        maxAge: 7 * 24 * 60 * 60 * 1000
    });
}

export async function register(req, res, next) {
    try {
        const {
            name,
            username,
            email,
            password
        } = req.body;

        if (!name || !username || !email || !password) {
            return res.status(400).json({
                success: false,
                message: "Name, username, email, and password are required."
            });
        }

        const cleanUsername = typeof username === "string" ? username.trim() : "";

        if (!isValidUsername(cleanUsername)) {
            return res.status(400).json({
                success: false,
                message: USERNAME_RULE,
                code: "invalid_username"
            });
        }

        const user = await registerUser({
            name,
            username: cleanUsername,
            email,
            password
        });

        const token = generateToken(user.id);

        setAuthCookie(res, token);

        res.status(201).json({
            success: true,
            data: user
        });
    } catch (error) {
        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                success: false,
                message: "An account with this email or username already exists."
            });
        }

        next(error);
    }
}

export async function login(req, res, next) {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required."
            });
        }

        const user = await findUserByEmail(email);

        if (!user) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password."
            });
        }

        const passwordValid = await verifyPassword(
            password,
            user.password_hash
        );

        if (!passwordValid) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password."
            });
        }

        const token = generateToken(user.id);

        setAuthCookie(res, token);

        const safeUser = { ...user };

        delete safeUser.password_hash;

        res.status(200).json({
            success: true,
            data: await presentUser(safeUser)
        });
    } catch (error) {
        next(error);
    }
}

export async function getCurrentUser(req, res, next) {
    try {
        const user = await getUserById(req.user.id);

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        res.status(200).json({
            success: true,
            data: await presentUser(user)
        });
    } catch (error) {
        next(error);
    }
}

export function logout(req, res) {
    res.clearCookie("token", {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production"
    });

    res.status(200).json({
        success: true,
        message: "Logged out successfully."
    });
}