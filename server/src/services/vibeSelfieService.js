// Vibe selfies (issue #55): one saved selfie per regular vibe per person,
// shown whenever they react with that vibe. As with profile photos, a new
// photo is stored first and then saved; the photo it replaces is deleted
// only once that save has worked, so a failure never loses the old one.

import { normalizeSelfieVibe, presentVibeSelfie } from "./vibeRules.js";

function notFound() {
    const error = new Error("You don't have a selfie for that vibe.");
    error.status = 404;
    error.code = "vibe_selfie_not_found";
    return error;
}

export function createVibeSelfieService({ repository, images, logger = console }) {
    async function removeStored(publicId, reason) {
        if (!publicId) {
            return;
        }

        try {
            await images.remove(publicId);
        } catch (error) {
            logger.error(`Failed to delete a vibe selfie ${reason}:`, error);
        }
    }

    return {
        /** The person's vibe selfies, in no particular order. */
        async listSelfies(userId) {
            const rows = await repository.listSelfies(userId);

            return rows.map(presentVibeSelfie);
        },

        /** Saves `photo` (an uploaded file) as the selfie for `vibeInput`. */
        async setSelfie(userId, vibeInput, photo) {
            // Checked first, so a bad vibe stores nothing.
            const vibe = normalizeSelfieVibe(vibeInput);
            const uploaded = await images.upload(photo);
            let saved;

            try {
                saved = await repository.replaceSelfie(userId, vibe, uploaded);
            } catch (error) {
                await removeStored(uploaded.publicId, "after saving it failed");
                throw error;
            }

            await removeStored(saved.previousPublicId, "it was replaced by");

            return presentVibeSelfie(saved.row);
        },

        /** Removes the selfie for `vibeInput`; reactions show the profile photo again. */
        async removeSelfie(userId, vibeInput) {
            const vibe = normalizeSelfieVibe(vibeInput);
            const previousPublicId = await repository.removeSelfie(userId, vibe);

            if (previousPublicId === null) {
                throw notFound();
            }

            await removeStored(previousPublicId, "after it was removed");
        }
    };
}

/**
 * The MySQL side. replaceSelfie and removeSelfie return the storage ID of
 * the photo that was there before, so it can be deleted; removeSelfie
 * returns null when there was none.
 */
export function createVibeSelfieRepository({ getConnection, query }) {
    return {
        async listSelfies(userId) {
            const [rows] = await query(
                `SELECT vibe, photo_url, updated_at
                FROM vibe_selfies
                WHERE user_id = ?`,
                [userId]
            );

            return rows;
        },

        async replaceSelfie(userId, vibe, { url, publicId }) {
            const connection = await getConnection();

            try {
                await connection.beginTransaction();

                const [previous] = await connection.query(
                    `SELECT photo_public_id FROM vibe_selfies
                    WHERE user_id = ? AND vibe = ? FOR UPDATE`,
                    [userId, vibe]
                );

                await connection.query(
                    `INSERT INTO vibe_selfies (user_id, vibe, photo_url, photo_public_id)
                    VALUES (?, ?, ?, ?)
                    ON DUPLICATE KEY UPDATE
                        photo_url = VALUES(photo_url),
                        photo_public_id = VALUES(photo_public_id),
                        updated_at = CURRENT_TIMESTAMP(3)`,
                    [userId, vibe, url, publicId]
                );

                const [rows] = await connection.query(
                    `SELECT vibe, photo_url, updated_at FROM vibe_selfies
                    WHERE user_id = ? AND vibe = ?`,
                    [userId, vibe]
                );

                await connection.commit();

                return {
                    row: rows[0],
                    previousPublicId: previous[0]?.photo_public_id ?? null
                };
            } catch (error) {
                await connection.rollback();
                throw error;
            } finally {
                connection.release();
            }
        },

        async removeSelfie(userId, vibe) {
            const connection = await getConnection();

            try {
                await connection.beginTransaction();

                const [previous] = await connection.query(
                    `SELECT photo_public_id FROM vibe_selfies
                    WHERE user_id = ? AND vibe = ? FOR UPDATE`,
                    [userId, vibe]
                );

                if (previous.length === 0) {
                    await connection.commit();
                    return null;
                }

                await connection.query(
                    "DELETE FROM vibe_selfies WHERE user_id = ? AND vibe = ?",
                    [userId, vibe]
                );

                await connection.commit();

                // An empty string still means "there was one", unlike null.
                return previous[0].photo_public_id ?? "";
            } catch (error) {
                await connection.rollback();
                throw error;
            } finally {
                connection.release();
            }
        }
    };
}
