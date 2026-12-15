// Profile photos (issue #50). A new photo is stored first and then saved
// on the user; the photo it replaces is deleted only once that save has
// worked, so a failure never leaves the user without a photo.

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
        /** Stores `file` as the user's photo, replacing any earlier one. */
        async setPhoto(userId, file) {
            const uploaded = await images.upload(file);
            let previousPublicId;

            try {
                previousPublicId = await repository.replacePhoto(userId, {
                    url: uploaded.url,
                    publicId: uploaded.publicId
                });
            } catch (error) {
                await removeStored(uploaded.publicId, "after saving it failed");
                throw error;
            }

            await removeStored(previousPublicId, "it was replaced by");
        },

        /** Removes the user's photo, so the app shows their initial again. */
        async removePhoto(userId) {
            const previousPublicId = await repository.replacePhoto(userId, {
                url: null,
                publicId: null
            });

            await removeStored(previousPublicId, "after it was removed");
        }
    };
}

/**
 * The MySQL side: swaps the photo columns in one transaction and returns
 * the storage ID of the photo that was there before, if any.
 */
export function createProfilePhotoRepository({ getConnection }) {
    return {
        async replacePhoto(userId, { url, publicId }) {
            const connection = await getConnection();

            try {
                await connection.beginTransaction();

                const [rows] = await connection.query(
                    "SELECT avatar_public_id FROM users WHERE id = ? FOR UPDATE",
                    [userId]
                );

                await connection.query(
                    "UPDATE users SET avatar_url = ?, avatar_public_id = ? WHERE id = ?",
                    [url, publicId, userId]
                );

                await connection.commit();

                return rows[0]?.avatar_public_id ?? null;
            } catch (error) {
                await connection.rollback();
                throw error;
            } finally {
                connection.release();
            }
        }
    };
}
