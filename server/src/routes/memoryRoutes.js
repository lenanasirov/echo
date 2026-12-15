import { Router } from "express";

import { 
    getMemories, 
    getMemory,
    postMemory,
    patchMemory,
    removeMemory,
    postLike,
    deleteLike,
    getLikes,
    getComments,
    postComment,
    patchComment,
    deleteComment
} from "../controllers/memoryController.js";

import { authenticate } from "../middleware/authMiddleware.js";

import { uploadMemoryImage } from "../middleware/uploadMiddleware.js";

const router = Router();

// Every memory route requires a signed-in viewer: the backend decides
// which memories, and which parts of them, the viewer may see.
router.get("/", authenticate, getMemories);
router.get("/:memoryId", authenticate, getMemory);
router.post("/", authenticate, uploadMemoryImage, postMemory);
router.patch("/:memoryId", authenticate, uploadMemoryImage, patchMemory);
router.delete("/:memoryId", authenticate, removeMemory);

router.post("/:memoryId/like", authenticate, postLike);
router.delete("/:memoryId/like", authenticate, deleteLike);
router.get("/:memoryId/likes", authenticate, getLikes);

router.get("/:memoryId/comments", authenticate, getComments);
router.post("/:memoryId/comments", authenticate, postComment);
router.patch("/:memoryId/comments/:commentId", authenticate, patchComment);
router.delete("/:memoryId/comments/:commentId", authenticate, deleteComment);

export default router;