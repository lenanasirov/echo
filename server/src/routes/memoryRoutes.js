import { Router } from "express";

import * as defaultHandlers from "../controllers/memoryController.js";
import { authenticate as defaultAuthenticate } from "../middleware/authMiddleware.js";
import { uploadEchoPhotos, uploadMemoryImage, uploadVibePhoto } from "../middleware/uploadMiddleware.js";

/**
 * The memory routes. `handlers` replaces any of the controller's handlers
 * and `authenticate` the session check, so tests can run the routes over
 * fakes.
 */
export function createMemoryRouter({ handlers = {}, authenticate = defaultAuthenticate } = {}) {
    const {
        getMemories,
        getMemory,
        postMemory,
        patchMemory,
        removeMemory,
        putVibe,
        deleteVibe,
        getVibes,
        getComments,
        getMentionCandidates,
        postComment,
        patchComment,
        deleteComment
    } = { ...defaultHandlers, ...handlers };

    const router = Router();

    // Every memory route requires a signed-in viewer: the backend decides
    // which memories, and which parts of them, the viewer may see.
    router.get("/", authenticate, getMemories);
    router.get("/:memoryId", authenticate, getMemory);
    router.post("/", authenticate, uploadEchoPhotos, postMemory);
    router.patch("/:memoryId", authenticate, uploadMemoryImage, patchMemory);
    router.delete("/:memoryId", authenticate, removeMemory);

    // JSON for a regular vibe; multipart with an in-the-moment photo for an
    // extra vibe.
    router.put("/:memoryId/vibe", authenticate, uploadVibePhoto, putVibe);
    router.delete("/:memoryId/vibe", authenticate, deleteVibe);
    router.get("/:memoryId/vibes", authenticate, getVibes);

    router.get("/:memoryId/comments", authenticate, getComments);
    router.get("/:memoryId/mention-candidates", authenticate, getMentionCandidates);
    router.post("/:memoryId/comments", authenticate, postComment);
    router.patch("/:memoryId/comments/:commentId", authenticate, patchComment);
    router.delete("/:memoryId/comments/:commentId", authenticate, deleteComment);

    return router;
}

export default createMemoryRouter();
