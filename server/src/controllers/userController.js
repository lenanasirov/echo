import { getUser, updateUser } from "../services/userService.js";
import { createStatusError, parseAvatarCrop } from "../services/profileRules.js";

export async function patchUser(req, res, next) {
    try {
        const user = await updateUser(req.user.id, req.body);

        res.status(200).json({
            success: true,
            data: user
        });
    } catch (error) {
        // The username (or email) belongs to someone else.
        if (error?.code === "ER_DUP_ENTRY") {
            next(createStatusError(
                "That username is already taken.",
                409,
                "username_taken"
            ));
            return;
        }

        next(error);
    }
}

/** Handlers for the signed-in user's profile photo. */
export function createProfilePhotoController(profilePhotoService) {
    return {
        // Fields: "image" (the crop, required), "original" (the photo it was
        // cropped from), "crop" (that framing as JSON) and "keepOriginal"
        // ("true" to reframe the stored original instead of replacing it).
        async putPhoto(req, res, next) {
            try {
                const photo = req.files?.image?.[0];

                if (!photo) {
                    throw createStatusError(
                        "Choose a photo to upload.",
                        400,
                        "photo_required"
                    );
                }

                const crop = req.body?.crop ? parseAvatarCrop(req.body.crop) : null;

                if (req.body?.crop && !crop) {
                    throw createStatusError(
                        "That photo framing isn't valid.",
                        400,
                        "invalid_crop"
                    );
                }

                await profilePhotoService.setPhoto(req.user.id, {
                    photo,
                    original: req.files?.original?.[0] ?? null,
                    crop,
                    keepOriginal: req.body?.keepOriginal === "true"
                });

                res.status(200).json({
                    success: true,
                    data: await getUser(req.user.id)
                });
            } catch (error) {
                next(error);
            }
        },

        async deletePhoto(req, res, next) {
            try {
                await profilePhotoService.removePhoto(req.user.id);

                res.status(200).json({
                    success: true,
                    data: await getUser(req.user.id)
                });
            } catch (error) {
                next(error);
            }
        }
    };
}

/** Handlers for the signed-in user's vibe selfies, one per regular vibe. */
export function createVibeSelfieController(vibeSelfieService) {
    return {
        async listSelfies(req, res, next) {
            try {
                res.status(200).json({
                    success: true,
                    data: await vibeSelfieService.listSelfies(req.user.id)
                });
            } catch (error) {
                next(error);
            }
        },

        // Field: "image", the square selfie.
        async putSelfie(req, res, next) {
            try {
                if (!req.file) {
                    throw createStatusError("Take or choose a selfie to save.", 400, "photo_required");
                }

                res.status(200).json({
                    success: true,
                    data: await vibeSelfieService.setSelfie(req.user.id, req.params.vibe, req.file)
                });
            } catch (error) {
                next(error);
            }
        },

        async deleteSelfie(req, res, next) {
            try {
                await vibeSelfieService.removeSelfie(req.user.id, req.params.vibe);

                res.status(200).json({ success: true });
            } catch (error) {
                next(error);
            }
        }
    };
}
