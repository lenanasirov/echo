// An Echo's photo, chosen from the device (the server checks the same).

export const MAX_ECHO_IMAGE_BYTES = 5 * 1024 * 1024;

export const ECHO_IMAGE_TYPES = Object.freeze(["image/jpeg", "image/png", "image/webp"]);

/** Why a chosen file can't be an Echo's photo, or "" when it can. */
export function getEchoImageError(file) {
    if (!file) {
        return "";
    }

    if (!ECHO_IMAGE_TYPES.includes(file.type)) {
        return "Please choose a JPG, PNG or WebP photo.";
    }

    if (file.size > MAX_ECHO_IMAGE_BYTES) {
        return "The photo must be smaller than 5 MB.";
    }

    return "";
}
