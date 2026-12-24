import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";

import pool from "./db/connection.js";
import env from "./config/env.js";
import { createSpotifyConnectionService } from "./services/spotifyConnectionService.js";
import { createSpotifyRouter } from "./routes/spotifyRoutes.js";

import friendshipService from "./services/friendships.js";
import userStatsService from "./services/userStats.js";
import profilePhotoService from "./services/profilePhotos.js";
import vibeSelfieService from "./services/vibeSelfies.js";
import notificationService from "./services/notifications.js";
import { createUserRouter } from "./routes/userRoutes.js";
import { createFriendRouter } from "./routes/friendRoutes.js";
import { createNotificationRouter } from "./routes/notificationRoutes.js";
import memoryRoutes from "./routes/memoryRoutes.js";
import echoCycleService from "./services/echoCycles.js";
import { createEchoCycleRouter } from "./routes/echoCycleRoutes.js";
import { createLocationService } from "./services/locationService.js";
import { createLocationRouter } from "./routes/locationRoutes.js";
import authRoutes from "./routes/authRoutes.js";

import { errorHandler } from "./middleware/errorHandler.js";

const app = express();

// Middleware
app.use(cors({
    origin: [
        "http://localhost:5173",
        "http://127.0.0.1:5173"
    ],
    credentials: true
}));
app.use(express.json());
app.use(cookieParser());

// Health check
app.get("/api/health", (req, res) => {
    res.json({
        success: true,
        message: "Echo API is running"
    });
});

// Database health check
app.get("/api/health/db", async (req, res) => {
    try {
        const connection = await pool.getConnection();

        connection.release();

        res.json({
            success: true,
            message: "Database connection is working"
        });
    } catch (error) {
        console.error("Database connection failed:", error);

        res.status(500).json({
            success: false,
            message: "Database connection failed"
        });
    }
});

// Spotify is optional. Without its configuration, Echo runs with Spotify
// search and playback disabled and /api/spotify returns 503.
// The connection repository encrypts refresh tokens before storing them.
let spotifyConnectionService = null;

if (env.spotify.configured) {
    spotifyConnectionService = createSpotifyConnectionService({
        query: (...args) => pool.query(...args),
        getConnection: () => pool.getConnection(),
        encryptionKey: env.spotify.tokenEncryptionKey
    });
} else {
    console.warn(
        "Spotify is not configured, so Spotify search and playback are disabled. " +
        `Missing: ${env.spotify.missingVariables.join(", ")}.`
    );
}

// API routes
app.use("/api/users", createUserRouter({
    friendshipService,
    userStatsService,
    profilePhotoService,
    vibeSelfieService
}));
app.use("/api/friends", createFriendRouter({ friendshipService }));
app.use("/api/notifications", createNotificationRouter({ notificationService }));
app.use("/api/memories", memoryRoutes);
app.use("/api/echo-cycles", createEchoCycleRouter({ echoCycleService }));
app.use("/api/auth", authRoutes);
app.use("/api/location", createLocationRouter({
    locationService: createLocationService()
}));
app.use("/api/spotify", createSpotifyRouter({
    config: env.spotify,
    connectionService: spotifyConnectionService,
    getRecapSongs: (userId, options) => userStatsService.getRecapSongs(userId, options)
}));

// Error handling
app.use(errorHandler);

// Start server
const PORT = process.env.PORT || 5000;


app.listen(PORT, () => {
    console.log(`Echo API running on http://localhost:${PORT}`);
});