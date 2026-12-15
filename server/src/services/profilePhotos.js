import pool from "../db/connection.js";

import { deleteImage, uploadImage } from "./cloudinaryService.js";
import {
    createProfilePhotoRepository,
    createProfilePhotoService
} from "./profilePhotoService.js";

// The app's profile photo service: MySQL for the user row, Cloudinary for
// the images. Photos are cropped square around a face at 512 x 512; the
// originals they were cropped from are kept at up to 2048 px.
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
        uploadOriginal: (file) => uploadImage(file, {
            folder: "echo/avatars/originals",
            transformation: [
                { width: 2048, height: 2048, crop: "limit" }
            ]
        }),
        remove: (publicId) => deleteImage(publicId)
    }
});

export default profilePhotoService;
