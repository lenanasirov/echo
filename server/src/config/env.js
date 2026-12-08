import dotenv from "dotenv";

import { readSpotifyConfig } from "./spotifyConfig.js";

dotenv.config();

const env = {
    port: process.env.PORT || 5000,

    database: {
        host: process.env.DB_HOST,
        port: process.env.DB_PORT || 3306,
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        name: process.env.DB_NAME
    },

    cloudinary: {
        cloudName: process.env.CLOUDINARY_CLOUD_NAME,
        apiKey: process.env.CLOUDINARY_API_KEY,
        apiSecret: process.env.CLOUDINARY_API_SECRET
    },

    spotify: readSpotifyConfig(),
};

export default env;