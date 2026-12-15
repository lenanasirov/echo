import pool from "../db/connection.js";

import { deleteImage, uploadImage } from "./cloudinaryService.js";
import {
    createProfilePhotoRepository,
    createProfilePhotoService
} from "./profilePhotoService.js";

// The app's profile photo service: MySQL for the user row, Cloudinary for
// the image. Photos are cropped square around a face at 512 x 512.
const profilePhotoService = createProfilePhotoService({
    repository: createProfilePhotoRepository({
        getConnection: () => pool.getConnection()
    }),
    images: {
        upload: (file) => uploadImage(file, {
            folder: "echo/avatars",
            transformation: [
                { width: 512, height: 512, crop: "fill", gravity: "face" }
            ]
        }),
        remove: (publicId) => deleteImage(publicId)
    }
});

export default profilePhotoService;
