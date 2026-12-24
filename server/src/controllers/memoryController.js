import { 
    getVisibleMemories,
    getVisibleMemory,
    createMemory, 
    updateMemory,
    deleteMemory,
    assertCanVibe,
    setMemoryVibe,
    removeMemoryVibe,
    getMemoryVibers,
    getMemoryComments,
    getMentionCandidates as getMemoryMentionCandidates,
    createMemoryComment,
    updateMemoryComment,
    deleteMemoryComment
} from "../services/memoryService.js";

import { 
    uploadImage,
    deleteImage
} from "../services/cloudinaryService.js";
import { normalizeMoodInput } from "../services/moodRules.js";
import { normalizeVibeInput } from "../services/vibeRules.js";
import { VIBE_PHOTO_TRANSFORMATION } from "../services/vibeSelfies.js";

export async function getMemories(req, res, next) {
    try {
        const memories = await getVisibleMemories(req.user.id);

        res.status(200).json({
            success: true,
            data: memories
        });
    } catch (error) {
        next(error);
    }
}

export async function getMemory(req, res, next) {
    try {
        const memory = await getVisibleMemory(
            req.params.memoryId,
            req.user.id
        );

        res.status(200).json({
            success: true,
            data: memory
        });
    } catch (error) {
        next(error);
    }
}

export async function postMemory(req, res, next) {
    let uploadedImage = null;
    let uploadedSelfie = null;

    try {
        // Checked before the photos are uploaded, so a bad mood stores nothing.
        const mood = normalizeMoodInput(req.body.mood);
        // The back camera's photo, and the selfie taken with it.
        const imageFile = req.files?.image?.[0] ?? req.file ?? null;
        const selfieFile = req.files?.selfie?.[0] ?? null;

        if (imageFile) {
            uploadedImage = await uploadImage(imageFile, {
                folder: "echo/memories"
            });
        }

        if (selfieFile) {
            uploadedSelfie = await uploadImage(selfieFile, {
                folder: "echo/memories"
            });
        }

        const { memory, streak } = await createMemory({
            clientRequestId: req.body.clientRequestId,
            spotifyTrackId: req.body.spotifyTrackId,
            songTitle: req.body.songTitle,
            songArtist: req.body.songArtist,
            songAlbumArtUrl: req.body.songAlbumArtUrl,
            mood,
            caption: req.body.caption,
            location: req.body.location,
            imageUrl: uploadedImage?.url ?? null,
            imagePublicId: uploadedImage?.publicId ?? null,
            selfieUrl: uploadedSelfie?.url ?? null,
            selfiePublicId: uploadedSelfie?.publicId ?? null,
            userId: req.user.id
        });

        res.status(201).json({
            success: true,
            data: memory,
            // The user's streak after this post, calculated by the server.
            streak
        });
    } catch (error) {
        for (const uploaded of [uploadedImage, uploadedSelfie]) {
            if (!uploaded?.publicId) {
                continue;
            }

            try {
                await deleteImage(uploaded.publicId);
            } catch (cleanupError) {
                console.error(
                    "Failed to clean up Cloudinary image after memory creation failed:", 
                    cleanupError
                );
            }
        }

        // The client sends the same clientRequestId for every save attempt
        // from one visit to Create Memory, so the unique key on
        // (user_id, client_request_id) rejects a repeated request.
        // Report it safely instead of leaking the MySQL error message.
        if (error?.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                success: false,
                code: "memory_already_saved",
                message: "This Echo was already shared. Check your Feed."
            });
        }

        next(error);
    }
}

export async function patchMemory(req, res, next) {
    let uploadedImage = null;

    try {
        const { memoryId } = req.params;

        const {
            spotifyTrackId,
            songTitle,
            songArtist,
            songAlbumArtUrl,
            caption
        } = req.body;
        const mood = normalizeMoodInput(req.body.mood);

        let imageUrl;
        let imagePublicId;

        if (req.file) {
            uploadedImage = await uploadImage(req.file, {
                folder: "echo/memories"
            });

            imageUrl = uploadedImage.url;
            imagePublicId = uploadedImage.publicId;
        }

        const result = await updateMemory({
            memoryId,
            userId: req.user.id,
            spotifyTrackId,
            songTitle,
            songArtist,
            songAlbumArtUrl,
            mood,
            caption,
            imageUrl,
            imagePublicId
        });

        if (result.previousImagePublicId) {
            try {
                const cleanupResult = await deleteImage(
                    result.previousImagePublicId
                );

                console.log(
                    "Previous Cloudinary image cleanup result:", 
                    cleanupResult
                );
            } catch (cleanupError) {
                console.error(
                    "Failed to clean up previous Cloudinary image after memory update:", 
                    cleanupError
                );
            }
        }

        res.status(200).json({
            success: true,
            data: result.memory
        });
    } catch (error) {
        if (uploadedImage?.publicId) {
            try {
                const cleanupResult = await deleteImage(
                    uploadedImage.publicId
                );

                console.log(
                    "New Cloudinary image cleanup result:", 
                    cleanupResult
                );
            } catch (cleanupError) {
                console.error(
                    "Failed to clean up new Cloudinary image after memory update failed:", 
                    cleanupError
                );
            }
        }
        next(error);
    }
}

export async function getComments(req, res, next) {
    try {
        const comments = await getMemoryComments(
            req.params.memoryId,
            req.user.id
        );

        res.status(200).json({
            success: true,
            data: comments
        });
    } catch (error) {
        next(error);
    }
}

/** The people the viewer may @mention in the memory's comments. */
export async function getMentionCandidates(req, res, next) {
    try {
        const users = await getMemoryMentionCandidates(req.params.memoryId, req.user.id);

        res.status(200).json({
            success: true,
            data: users.map((user) => ({
                id: user.id,
                name: user.name,
                username: user.username,
                avatarUrl: user.avatar_url ?? null
            }))
        });
    } catch (error) {
        next(error);
    }
}

export async function postComment(req, res, next) {
    try {
        // With parentId, a reply to that comment.
        const comment = await createMemoryComment({
            memoryId: req.params.memoryId,
            userId: req.user.id,
            content: req.body.content,
            parentId: req.body.parentId
        });

        res.status(201).json({
            success: true,
            data: comment
        });
    } catch (error) {
        next(error);
    }
}

export async function patchComment(req, res, next) {
    try {
        const comment = await updateMemoryComment({
            memoryId: req.params.memoryId,
            commentId: req.params.commentId,
            userId: req.user.id,
            content: req.body.content
        });

        res.status(200).json({
            success: true,
            data: comment
        });
    } catch (error) {
        next(error);
    }
}

export async function deleteComment(req, res, next) {
    try {
        await deleteMemoryComment({
            memoryId: req.params.memoryId,
            commentId: req.params.commentId,
            userId: req.user.id
        });

        res.status(200).json({
            success: true
        });
    } catch (error) {
        next(error);
    }
}

/**
 * Deleting an Echo and its vibes, with the photos they leave behind.
 * `memories` is the memory service (deleteMemory and the vibe functions);
 * `images` stores photos: upload(file, options) and remove(publicId).
 * Photos that are no longer used are deleted, and a failed delete is only
 * logged.
 */
export function createMemoryController({ memories, images, logger = console }) {
    async function deleteUnusedImages(publicIds, reason) {
        for (const publicId of publicIds) {
            if (!publicId) {
                continue;
            }

            try {
                await images.remove(publicId);
            } catch (cleanupError) {
                logger.error(`Failed to clean up a Cloudinary image ${reason}:`, cleanupError);
            }
        }
    }

    async function removeMemory(req, res, next) {
        try {
            const result = await memories.deleteMemory({
                memoryId: req.params.memoryId,
                userId: req.user.id
            });

            await deleteUnusedImages([result.imagePublicId, result.selfiePublicId], "after memory deletion");
            await deleteUnusedImages(
                result.vibePhotoPublicIds ?? [],
                "of an in-the-moment vibe after memory deletion"
            );

            res.status(200).json({
                success: true,
                message: "Echo deleted."
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * Sets the viewer's vibe. JSON { vibe } for a regular vibe; multipart
     * with "vibe" and "image" (an in-the-moment selfie) for an extra vibe.
     * The vibe and access are checked before the photo is stored, and a
     * photo that isn't saved, or that the new vibe replaces, is deleted.
     */
    async function putVibe(req, res, next) {
        let uploaded = null;

        try {
            const { memoryId } = req.params;
            const vibe = req.body?.vibe;

            if (req.file) {
                normalizeVibeInput(vibe, { hasPhoto: true });
                await memories.assertCanVibe(memoryId, req.user.id);

                uploaded = await images.upload(req.file, {
                    folder: "echo/vibe-moments",
                    transformation: VIBE_PHOTO_TRANSFORMATION
                });
            }

            const result = await memories.setMemoryVibe(memoryId, req.user.id, vibe, { photo: uploaded });
            uploaded = null;

            await deleteUnusedImages(
                [result.previousPhotoPublicId],
                "of an in-the-moment vibe after it was replaced"
            );

            res.status(200).json({
                success: true,
                data: result.vibes
            });
        } catch (error) {
            if (uploaded) {
                await deleteUnusedImages(
                    [uploaded.publicId],
                    "of an in-the-moment vibe after saving it failed"
                );
            }

            next(error);
        }
    }

    async function deleteVibe(req, res, next) {
        try {
            const result = await memories.removeMemoryVibe(req.params.memoryId, req.user.id);

            await deleteUnusedImages(
                [result.previousPhotoPublicId],
                "of an in-the-moment vibe after it was removed"
            );

            res.status(200).json({
                success: true,
                data: result.vibes
            });
        } catch (error) {
            next(error);
        }
    }

    async function getVibes(req, res, next) {
        try {
            const page = await memories.getMemoryVibers(
                req.params.memoryId,
                req.user.id,
                { vibe: req.query.vibe, before: req.query.before }
            );

            res.status(200).json({
                success: true,
                data: page
            });
        } catch (error) {
            next(error);
        }
    }

    return { removeMemory, putVibe, deleteVibe, getVibes };
}

export const { removeMemory, putVibe, deleteVibe, getVibes } = createMemoryController({
    memories: { deleteMemory, assertCanVibe, setMemoryVibe, removeMemoryVibe, getMemoryVibers },
    images: { upload: uploadImage, remove: deleteImage }
});
