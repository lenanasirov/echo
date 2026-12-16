import { Router } from "express";

import { 
    getMemories, 
    getMemory,
    postMemory,
    patchMemory,
    removeMemory,
    putVibe,
    deleteVibe,
    getVibes,
    getComments,
    postComment,
    patchComment,
    deleteComment
} from "../controllers/memoryController.js";

import { authenticate } from "../middleware/authMiddleware.js";

import { uploadMemoryImage, uploadVibePhoto } from "../middleware/uploadMiddleware.js";

const router = Router();

// Every memory route requires a signed-in viewer: the backend decides
// which memories, and which parts of them, the viewer may see.
router.get("/", authenticate, getMemories);
router.get("/:memoryId", authenticate, getMemory);
router.post("/", authenticate, uploadMemoryImage, postMemory);
router.patch("/:memoryId", authenticate, uploadMemoryImage, patchMemory);
router.delete("/:memoryId", authenticate, removeMemory);

// JSON for a regular vibe; multipart with an in-the-moment photo for an
// extra vibe.
router.put("/:memoryId/vibe", authenticate, uploadVibePhoto, putVibe);
router.delete("/:memoryId/vibe", authenticate, deleteVibe);
router.get("/:memoryId/vibes", authenticate, getVibes);

router.get("/:memoryId/comments", authenticate, getComments);
router.post("/:memoryId/comments", authenticate, postComment);
router.patch("/:memoryId/comments/:commentId", authenticate, patchComment);
router.delete("/:memoryId/comments/:commentId", authenticate, deleteComment);

export default router;