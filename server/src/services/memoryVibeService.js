// Vibes on Echoes (issue #55): setting, changing, removing and listing
// them. The rules live here; the SQL is in the repository memoryService
// builds (createMemoryVibeRepository), so the rules can be tested with an
// in-memory store.

import { assertCanInteract } from "./memoryVisibility.js";
import { memoryLiked, memoryUnliked } from "./notificationEvents.js";
import {
    VIBERS_PAGE_SIZE,
    assertNotOwnMemory,
    isRegularVibeId,
    normalizeVibeInput,
    parseVibeFilter,
    parseVibesCursor,
    toVibersPage
} from "./vibeRules.js";

function vibeNotFoundError() {
    const error = new Error("You haven't given this Echo a vibe.");
    error.status = 404;
    error.code = "vibe_not_found";
    return error;
}

/**
 * repository:
 * - findMemory(memoryId): { id, user_id, cycle_id } or undefined
 * - getVisibilityContext(viewerId): as memoryVisibility expects
 * - inTransaction(work): runs work(tx) in one transaction, where tx has
 *   findVibeForUpdate(memoryId, userId) (the row or null),
 *   upsertVibe(memoryId, userId, vibe, photo) ("created" or "changed"),
 *   deleteVibe(memoryId, userId), setLastVibe(userId, vibe), and
 *   notifications (a notification repository in the same transaction)
 * - getLastVibe(userId)
 * - getVibeSummary(memoryId, viewerId)
 * - findVibers(memoryId, { vibe, cursor, limit }): rows, newest first
 */
export function createMemoryVibeService({ repository }) {
    if (!repository) {
        throw new Error("A memory vibe repository is required.");
    }

    /**
     * Throw unless the viewer may interact with the memory: 404 when hidden
     * or missing, 403 memory_locked when locked. Returns the memory.
     */
    async function requireInteractableMemory(memoryId, viewerId) {
        const memory = await repository.findMemory(memoryId);
        const context = await repository.getVisibilityContext(viewerId);

        assertCanInteract(memory, context);

        return memory;
    }

    /**
     * Throws unless the viewer may give this Echo a vibe: it must be one
     * they can interact with, and not their own. Checked before an
     * in-the-moment photo is uploaded.
     */
    async function assertCanVibe(memoryId, userId) {
        const memory = await requireInteractableMemory(memoryId, userId);

        assertNotOwnMemory(memory, userId);

        return memory;
    }

    /**
     * Sets or changes the viewer's vibe on a friend's Echo. A regular vibe
     * becomes their next one-tap vibe. An extra vibe comes with `photo`, an
     * in-the-moment selfie already stored ({ url, publicId }); a regular
     * vibe never has one. Only a new vibe notifies the Echo's owner;
     * changing it sends nothing new.
     *
     * Returns { vibes, previousPhotoPublicId }: the Echo's vibe details with
     * `last_vibe`, and the in-the-moment photo this replaced (to delete),
     * or null.
     */
    async function setMemoryVibe(memoryId, userId, vibeInput, { photo = null } = {}) {
        const vibe = normalizeVibeInput(vibeInput, { hasPhoto: Boolean(photo) });
        const memory = await assertCanVibe(memoryId, userId);
        let previousPhotoPublicId = null;

        await repository.inTransaction(async (tx) => {
            const previous = await tx.findVibeForUpdate(memoryId, userId);
            const outcome = await tx.upsertVibe(memoryId, userId, vibe, photo);

            // Only regular vibes are given with one tap.
            if (isRegularVibeId(vibe)) {
                await tx.setLastVibe(userId, vibe);
            }

            if (outcome === "created") {
                await memoryLiked(tx.notifications, { memory, likerId: userId });
            }

            previousPhotoPublicId = previous?.photo_public_id ?? null;
        });

        const lastVibe = await repository.getLastVibe(userId);

        return {
            vibes: { ...(await repository.getVibeSummary(memoryId, userId)), last_vibe: lastVibe ?? null },
            previousPhotoPublicId
        };
    }

    /**
     * Removes the viewer's vibe from an Echo, and its notification. Returns
     * { vibes, previousPhotoPublicId }: the Echo's vibe details, and its
     * in-the-moment photo (to delete), or null.
     */
    async function removeMemoryVibe(memoryId, userId) {
        const memory = await requireInteractableMemory(memoryId, userId);
        let previousPhotoPublicId = null;

        await repository.inTransaction(async (tx) => {
            const previous = await tx.findVibeForUpdate(memoryId, userId);

            if (!previous) {
                throw vibeNotFoundError();
            }

            await tx.deleteVibe(memoryId, userId);
            await memoryUnliked(tx.notifications, { memory, likerId: userId });

            previousPhotoPublicId = previous.photo_public_id ?? null;
        });

        return {
            vibes: await repository.getVibeSummary(memoryId, userId),
            previousPhotoPublicId
        };
    }

    /**
     * Who gave an Echo a vibe, newest first, VIBERS_PAGE_SIZE at a time,
     * optionally only one vibe. `before` is the previous page's
     * next_cursor. The same access rules as reacting apply: 404 when
     * hidden or missing, 403 memory_locked when locked. The Echo's owner
     * sees everyone.
     */
    async function getMemoryVibers(memoryId, viewerId, { vibe, before } = {}) {
        const vibeFilter = parseVibeFilter(vibe);
        const cursor = parseVibesCursor(before);

        await requireInteractableMemory(memoryId, viewerId);

        const rows = await repository.findVibers(memoryId, {
            vibe: vibeFilter,
            cursor,
            limit: VIBERS_PAGE_SIZE + 1
        });

        return toVibersPage(rows);
    }

    return { assertCanVibe, setMemoryVibe, removeMemoryVibe, getMemoryVibers };
}
