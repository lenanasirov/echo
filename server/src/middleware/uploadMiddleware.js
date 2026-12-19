import multer from "multer";

const storage = multer.memoryStorage();

const allowedMimeTypes = [
    "image/jpeg",
    "image/png",
    "image/webp"
];

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

function uploadError(message, code) {
    const error = new Error(message);
    error.status = 400;
    error.code = code;
    return error;
}

/** Lets through JPEG, PNG and WebP images only; anything else is a 400. */
export const imageFileFilter = (req, file, callback) => {
    if (!allowedMimeTypes.includes(file.mimetype)) {
        callback(uploadError(
            "Only JPEG, PNG, and WebP images are allowed.",
            "invalid_image_type"
        ));
        return;
    }

    callback(null, true);
};

const upload = multer({
    storage,
    fileFilter: imageFileFilter,
    limits: {
        fileSize: MAX_IMAGE_BYTES
    }
});

/**
 * Turns multer's own errors (a file over the size limit, an unexpected
 * field) into 400s with a message for the user, instead of 500s.
 */
export function toUploadError(error) {
    if (!error || error.status) {
        return error;
    }

    if (error instanceof multer.MulterError) {
        if (error.code === "LIMIT_FILE_SIZE") {
            return uploadError("Images can be up to 5 MB.", "image_too_large");
        }

        return uploadError("That upload isn't valid.", "invalid_upload");
    }

    return error;
}

function singleImage(field) {
    const handler = upload.single(field);

    return (req, res, next) => {
        handler(req, res, (error) => next(toUploadError(error)));
    };
}

export const uploadMemoryImage = singleImage("image");

// A new Echo: the back camera's photo as "image" and, when there is one,
// the selfie taken with it as "selfie".
const echoPhotosHandler = upload.fields([
    { name: "image", maxCount: 1 },
    { name: "selfie", maxCount: 1 }
]);

export function uploadEchoPhotos(req, res, next) {
    echoPhotosHandler(req, res, (error) => next(toUploadError(error)));
}

// A vibe selfie, or an in-the-moment photo sent with a vibe: one square
// photo as "image". A request without a file (plain JSON) passes through.
export const uploadVibePhoto = singleImage("image");

// A profile photo: the square crop as "image", and optionally the original
// it was cropped from as "original".
const profilePhotoHandler = upload.fields([
    { name: "image", maxCount: 1 },
    { name: "original", maxCount: 1 }
]);

export function uploadProfilePhoto(req, res, next) {
    profilePhotoHandler(req, res, (error) => next(toUploadError(error)));
}
