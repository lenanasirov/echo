import { getUser, updateUser } from "../services/userService.js";
import { createStatusError } from "../services/profileRules.js";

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
        async putPhoto(req, res, next) {
            try {
                if (!req.file) {
                    throw createStatusError(
                        "Choose a photo to upload.",
                        400,
                        "photo_required"
                    );
                }

                await profilePhotoService.setPhoto(req.user.id, req.file);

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
