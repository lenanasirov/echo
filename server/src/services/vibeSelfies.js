import pool from "../db/connection.js";

import { deleteImage, uploadImage } from "./cloudinaryService.js";
import {
    createVibeSelfieRepository,
    createVibeSelfieService
} from "./vibeSelfieService.js";

// Vibe selfies are cropped square around the face at 512 x 512, like
// profile photos.
export const VIBE_PHOTO_TRANSFORMATION = [
    { width: 512, height: 512, crop: "fill", gravity: "face" }
];

const vibeSelfieService = createVibeSelfieService({
    repository: createVibeSelfieRepository({
        getConnection: () => pool.getConnection(),
        query: (sql, params) => pool.query(sql, params)
    }),
    images: {
        upload: (file) => uploadImage(file, {
            folder: "echo/vibe-selfies",
            transformation: VIBE_PHOTO_TRANSFORMATION
        }),
        remove: (publicId) => deleteImage(publicId)
    }
});

export default vibeSelfieService;
