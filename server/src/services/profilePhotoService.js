// Profile photos (issue #50). The photo is a square crop; the original it
// was cropped from is stored alongside it, with that framing, so the photo
// can be reframed later. New images are stored first and then saved on the
// user; the images they replace are deleted only once that save has worked,
// so a failure never leaves the user without a photo.

export function createProfilePhotoService({ repository, images, logger = console }) {
    async function removeStored(publicId, reason) {
        if (!publicId) {
            return;
        }

        try {
            await images.remove(publicId);
        } catch (error) {
            logger.error(`Failed to delete a profile photo ${reason}:`, error);
        }
    }

    return {
        /**
         * Stores `photo` (the crop) as the user's photo. With `original`, the
         * original is replaced too; with `keepOriginal`, the stored original
         * stays and only the crop and its framing change (a reframe).
         * Otherwise the photo has no original. `crop` is the framing, or null.
         */
        async setPhoto(userId, { photo, original = null, crop = null, keepOriginal = false }) {
            const uploaded = await images.upload(photo);
            let uploadedOriginal = null;

            if (original) {
                try {
                    uploadedOriginal = await images.uploadOriginal(original);
                } catch (error) {
                    await removeStored(uploaded.publicId, "after storing its original failed");
                    throw error;
                }
            }

            const keep = keepOriginal && !original;
            let previous;

            try {
                previous = await repository.replacePhoto(userId, {
                    url: uploaded.url,
                    publicId: uploaded.publicId,
                    original: keep ? undefined : uploadedOriginal,
                    crop
                });
            } catch (error) {
                await removeStored(uploaded.publicId, "after saving it failed");
                await removeStored(uploadedOriginal?.publicId, "after saving it failed");
                throw error;
            }

            await removeStored(previous.publicId, "it was replaced by");

            if (!keep) {
                await removeStored(previous.originalPublicId, "original it was replaced by");
            }
        },

        /** Removes the user's photo and its original, so the app shows their initial again. */
        async removePhoto(userId) {
            const previous = await repository.replacePhoto(userId, {
                url: null,
                publicId: null,
                original: null,
                crop: null
            });

            await removeStored(previous.publicId, "after it was removed");
            await removeStored(previous.originalPublicId, "original after it was removed");
        }
    };
}

/**
 * The MySQL side: swaps the photo columns in one transaction and returns
 * the storage IDs of the photo and original that were there before.
 * `original` is { url, publicId }, null for none, or undefined to keep the
 * stored one; a framing is only kept alongside an original.
 */
export function createProfilePhotoRepository({ getConnection }) {
    return {
        async replacePhoto(userId, { url, publicId, original, crop }) {
            const connection = await getConnection();

            try {
                await connection.beginTransaction();

                const [rows] = await connection.query(
                    `SELECT avatar_public_id, avatar_original_url, avatar_original_public_id
                    FROM users WHERE id = ? FOR UPDATE`,
                    [userId]
                );
                const row = rows[0];
                const next = original === undefined
                    ? { url: row?.avatar_original_url ?? null, publicId: row?.avatar_original_public_id ?? null }
                    : { url: original?.url ?? null, publicId: original?.publicId ?? null };

                await connection.query(
                    `UPDATE users
                    SET avatar_url = ?, avatar_public_id = ?,
                        avatar_original_url = ?, avatar_original_public_id = ?, avatar_crop = ?
                    WHERE id = ?`,
                    [
                        url,
                        publicId,
                        next.url,
                        next.publicId,
                        next.url && crop ? JSON.stringify(crop) : null,
                        userId
                    ]
                );

                await connection.commit();

                return {
                    publicId: row?.avatar_public_id ?? null,
                    originalPublicId: row?.avatar_original_public_id ?? null
                };
            } catch (error) {
                await connection.rollback();
                throw error;
            } finally {
                connection.release();
            }
        }
    };
}
