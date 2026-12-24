import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";

import { 
    getMemories,
    createMemory as createMemoryRequest,
    updateMemory as updateMemoryRequest,
    deleteMemory as deleteMemoryRequest,
    setMemoryVibe as setMemoryVibeRequest,
    removeMemoryVibe as removeMemoryVibeRequest,
    getMemoryComments,
    createMemoryComment as createMemoryCommentRequest,
    updateMemoryComment as updateMemoryCommentRequest,
    deleteMemoryComment as deleteMemoryCommentRequest
} from "../../services/memoryService";
import { withVibeSelfie } from "../../utils/vibes";


const initialState = {
    memories: [],
    status: "idle",
    error: null,

    interactionStatus: {
        vibes: {},
        comments: {
            fetch: {},
            create: {},
            edit: {},
            delete: {}
        }
    }
};

export const fetchMemories = createAsyncThunk(
    "memories/fetchMemories",
    async (_, { rejectWithValue }) => {
        try {
            const response  = await getMemories();

            return response.data;
        } catch (error) {
            return rejectWithValue(
                error.response?.data?.message ||
                error.message ||
                "Couldn't load Echoes."
            );
        }
    }
);

export const createMemory = createAsyncThunk(
    "memories/createMemory",
    async (memoryData, { rejectWithValue }) => {
        try {
            const response = await createMemoryRequest(memoryData);

            return {
                memory: response.data,
                streak: response.streak
            };
        } catch (error) {
            return rejectWithValue(
                error.response?.data?.message ||
                error.message ||
                "Couldn't share your Echo."
            );
        }
    }
);

export const updateMemory = createAsyncThunk(
    "memories/updateMemory",
    async ({ memoryId, memoryData }, { rejectWithValue }) => {
        try {
            const response = await updateMemoryRequest(
                memoryId,
                memoryData
            );
            return response.data;
        } catch (error) {
            return rejectWithValue(
                error.response?.data?.message ||
                error.message ||
                "Couldn't update your Echo."
            );
        }
    }
);

export const deleteMemory = createAsyncThunk(
    "memories/deleteMemory",
    async (memoryId, { rejectWithValue }) => {
        try {
            await deleteMemoryRequest(memoryId);

            return memoryId;
        } catch (error) {
            return rejectWithValue(
                error.response?.data?.message ||
                error.message ||
                "Couldn't delete your Echo."
            );
        }
    }
);

// The server returns the Echo's new vibe details, so the summary line
// updates as soon as the vibe is saved.
function applyVibeSummary(state, { memoryId, vibeCount, viewerVibe, vibeCounts, recentVibers }) {
    state.interactionStatus.vibes[memoryId] = "idle";

    const memory = state.memories.find((memory) => memory.id === memoryId);

    if (memory) {
        memory.vibeCount = vibeCount;
        memory.viewerVibe = viewerVibe;
        memory.vibeCounts = vibeCounts;
        memory.recentVibers = recentVibers;
    }
}

const notWhileSavingVibe = (memoryId, { getState }) =>
    getState().memories.interactionStatus.vibes[memoryId] !== "loading";

/**
 * Sets or changes your vibe: dispatch with { memoryId, vibe }, plus
 * `photo` (an in-the-moment selfie) for an extra vibe.
 */
export const setMemoryVibe = createAsyncThunk(
    "memories/setMemoryVibe",
    async ({ memoryId, vibe, photo = null }, { rejectWithValue }) => {
        try {
            return { memoryId, ...(await setMemoryVibeRequest(memoryId, vibe, photo)) };
        } catch (error) {
            return rejectWithValue(
                error.response?.data?.message ||
                error.message ||
                "Couldn't save your vibe."
            );
        }
    },
    { condition: ({ memoryId }, api) => notWhileSavingVibe(memoryId, api) }
);

/** Removes your vibe: dispatch with the Echo's ID. */
export const removeMemoryVibe = createAsyncThunk(
    "memories/removeMemoryVibe",
    async (memoryId, { rejectWithValue }) => {
        try {
            return { memoryId, ...(await removeMemoryVibeRequest(memoryId)) };
        } catch (error) {
            return rejectWithValue(
                error.response?.data?.message ||
                error.message ||
                "Couldn't remove your vibe."
            );
        }
    },
    { condition: (memoryId, api) => notWhileSavingVibe(memoryId, api) }
);

export const fetchMemoryComments = createAsyncThunk(
    "memories/fetchMemoryComments",
    async (memoryId, { rejectWithValue }) => {
        try {
            const response = await getMemoryComments(memoryId); 

            return {
                memoryId,
                comments: response.data
            };
        } catch (error) {
            return rejectWithValue(
                error.response?.data?.message ||
                error.message ||
                "Failed to fetch comments"
            );
        }
    },
    {
        condition: (memoryId, { getState }) => {
            const state = getState();
            
            return (
                state.memories.interactionStatus.comments.fetch[memoryId] !== "loading"
            );
        }
    }
);

export const createMemoryComment = createAsyncThunk(
    "memories/createMemoryComment",
    async ({ memoryId, content, parentId = null }, { rejectWithValue }) => {
        try {
            const response = await createMemoryCommentRequest(
                memoryId,
                content,
                parentId
            );

            return {
                memoryId,
                comment: response.data
            };
        } catch (error) {
            return rejectWithValue(
                error.response?.data?.message ||
                error.message ||
                "Failed to create comment"
            );
        }
    },
    {
        condition: ({ memoryId }, { getState }) => {
            const state = getState();

            return (
                state.memories.interactionStatus.comments.create[memoryId] !== "loading"
            );
        }
    }
);

export const editMemoryComment = createAsyncThunk(
    "memories/editMemoryComment",
    async (
        { memoryId, commentId, content }, 
        { rejectWithValue }
    ) => {
        try {
            const response = await updateMemoryCommentRequest(
                memoryId,
                commentId,
                content
            );

            return {
                memoryId,
                comment: response.data
            };
        } catch (error) {
            return rejectWithValue(
                error.response?.data?.message ||
                error.message ||
                "Failed to update comment"
            );
        }
    },
    {
        condition: ({ memoryId, commentId }, { getState }) => {
            const state = getState();

            const commentKey = `${memoryId}-${commentId}`;

            return (
                state.memories.interactionStatus.comments.edit[commentKey] !== "loading"
            );
        }
    }
);

export const removeMemoryComment = createAsyncThunk(
    "memories/removeMemoryComment",
    async (
        { memoryId, commentId }, 
        { rejectWithValue }
    ) => {
        try {
            await deleteMemoryCommentRequest(
                memoryId, 
                commentId
            );

            return {
                memoryId,
                commentId
            };
        } catch (error) {
            return rejectWithValue(
                error.response?.data?.message ||
                error.message ||
                "Failed to delete comment"
            );
        }
    },
    {
        condition: ({ memoryId, commentId }, { getState }) => {
            const state = getState();

            const commentKey = `${memoryId}-${commentId}`;

            return (
                state.memories.interactionStatus.comments.delete[commentKey] !== "loading"
            );
        }
    }
);

const memoriesSlice = createSlice({
    name: "memories",

    initialState,

    reducers: {
        // After you save or remove the selfie for a vibe, your faces on
        // Echoes you gave that vibe change straight away.
        // Payload: { userId, vibe, selfieUrl } (selfieUrl null when removed).
        vibeSelfieChanged(state, action) {
            const { userId, vibe, selfieUrl } = action.payload;

            for (const memory of state.memories) {
                if (memory.recentVibers?.length) {
                    memory.recentVibers = memory.recentVibers.map((viber) =>
                        withVibeSelfie(viber, userId, vibe, selfieUrl)
                    );
                }
            }
        }
    },

    extraReducers: (builder) => {
        builder
            .addCase(fetchMemories.pending, (state) => {
                state.status = "loading";
                state.error = null;
            })

            .addCase(fetchMemories.fulfilled, (state, action) => {
                state.status = "success";
                state.error = null;
                state.memories = action.payload;
            })

            .addCase(fetchMemories.rejected, (state, action) => {
                state.status = "failed";
                state.error = action.payload;
            })

            .addCase(createMemory.pending, (state) => {
                state.status = "loading";
                state.error = null;
            })

            .addCase(createMemory.fulfilled, (state, action) => {
                state.status = "success";
                state.error = null;

                state.memories = [
                    action.payload.memory,
                    ...state.memories
                ];
            })

            .addCase(createMemory.rejected, (state, action) => {
                state.status = "failed";
                state.error = action.payload;
            })

            .addCase(updateMemory.pending, (state) => {
                state.status = "loading";
                state.error = null;
            })

            .addCase(updateMemory.fulfilled, (state, action) => {
                state.status = "success";
                state.error = null;

                const updatedMemory = action.payload;

                const index = state.memories.findIndex(
                    (memory) => memory.id === updatedMemory.id
                );

                if (index === -1) {
                    return;
                }

                const existingMemory = state.memories[index];

                state.memories[index] = {
                    ...existingMemory,
                    ...updatedMemory,
                    vibeCount: existingMemory.vibeCount,
                    viewerVibe: existingMemory.viewerVibe,
                    vibeCounts: existingMemory.vibeCounts,
                    recentVibers: existingMemory.recentVibers,
                    commentCount: existingMemory.commentCount,
                    latestComment: existingMemory.latestComment,
                    comments: existingMemory.comments
                };
            })

            .addCase(updateMemory.rejected, (state, action) => {
                state.status = "failed";
                state.error = action.payload;
            })

            .addCase(deleteMemory.pending, (state) => {
                state.status = "loading";
                state.error = null;
            })

            .addCase(deleteMemory.fulfilled, (state, action) => {
                state.status = "success";
                state.error = null;

                const memoryId = action.payload;

                const index = state.memories.findIndex(
                    (memory) => memory.id === memoryId
                );

                if (index !== -1) {
                    state.memories.splice(index, 1);
                }
            })

            .addCase(deleteMemory.rejected, (state, action) => {
                state.status = "failed";
                state.error = action.payload;
            })

            .addCase(setMemoryVibe.pending, (state, action) => {
                state.interactionStatus.vibes[action.meta.arg.memoryId] = "loading";
            })

            .addCase(setMemoryVibe.fulfilled, (state, action) => {
                applyVibeSummary(state, action.payload);
            })

            .addCase(setMemoryVibe.rejected, (state, action) => {
                state.interactionStatus.vibes[action.meta.arg.memoryId] = "idle";
            })

            .addCase(removeMemoryVibe.pending, (state, action) => {
                state.interactionStatus.vibes[action.meta.arg] = "loading";
            })

            .addCase(removeMemoryVibe.fulfilled, (state, action) => {
                applyVibeSummary(state, action.payload);
            })

            .addCase(removeMemoryVibe.rejected, (state, action) => {
                state.interactionStatus.vibes[action.meta.arg] = "idle";
            })

            .addCase(fetchMemoryComments.pending, (state, action) => {
                state.interactionStatus.comments.fetch[action.meta.arg] = "loading";
            })
            
            .addCase(fetchMemoryComments.fulfilled, (state, action) => {
                const { memoryId, comments } = action.payload;

                state.interactionStatus.comments.fetch[memoryId] = "idle";

                const memory = state.memories.find(
                    (memory) => memory.id === memoryId
                );

                if (!memory) {
                    return;
                }

                memory.comments = comments;
            })

            .addCase(fetchMemoryComments.rejected, (state, action) => {
                state.interactionStatus.comments.fetch[action.meta.arg] = "idle";
            })

            .addCase(createMemoryComment.pending, (state, action) => {
                const { memoryId } = action.meta.arg;

                state.interactionStatus.comments.create[memoryId] = "loading";
            })

            .addCase(createMemoryComment.fulfilled, (state, action) => {
                const { memoryId, comment } = action.payload;

                state.interactionStatus.comments.create[memoryId] = "idle";

                const memory = state.memories.find(
                    (memory) => memory.id === memoryId
                );

                if (!memory) {
                    return;
                }

                if (!memory.comments) {
                    memory.comments = [];
                }

                memory.comments.push(comment);
                memory.commentCount += 1;
                memory.latestComment = comment;
            })

            .addCase(createMemoryComment.rejected, (state, action) => {
                const { memoryId } = action.meta.arg;

                state.interactionStatus.comments.create[memoryId] = "idle";
            })

            .addCase(editMemoryComment.pending, (state, action) => {
                const { memoryId, commentId } = action.meta.arg;
                const commentKey = `${memoryId}-${commentId}`;

                state.interactionStatus.comments.edit[commentKey] = "loading";
            })

            .addCase(editMemoryComment.fulfilled, (state, action) => {
                const { memoryId, comment } = action.payload;
                const commentKey = `${memoryId}-${comment.id}`;

                state.interactionStatus.comments.edit[commentKey] = "idle";

                const memory = state.memories.find(
                    (memory) => memory.id === memoryId
                );

                if (!memory) {
                    return;
                }

                const commentIndex = memory.comments.findIndex(
                    (existingComment) => existingComment.id === comment.id
                );

                if (commentIndex === -1) {
                    return;
                }

                memory.comments[commentIndex] = comment;

                if (memory.latestComment?.id === comment.id) {
                    memory.latestComment = comment;
                }
            })

            .addCase(editMemoryComment.rejected, (state, action) => {
                const { memoryId, commentId } = action.meta.arg;
                const commentKey = `${memoryId}-${commentId}`;

                state.interactionStatus.comments.edit[commentKey] = "idle";
            })

            .addCase(removeMemoryComment.pending, (state, action) => {
                const { memoryId, commentId } = action.meta.arg;
                const commentKey = `${memoryId}-${commentId}`;

                state.interactionStatus.comments.delete[commentKey] = "loading";
            })

            .addCase(removeMemoryComment.fulfilled, (state, action) => {
                const { memoryId, commentId } = action.payload;
                const commentKey = `${memoryId}-${commentId}`;

                state.interactionStatus.comments.delete[commentKey] = "idle";

                const memory = state.memories.find(
                    (memory) => memory.id === memoryId
                );

                if (!memory) {
                    return;
                }

                const commentExists = memory.comments.some(
                    (comment) => comment.id === commentId
                );

                if (!commentExists) {
                    return;
                }

                // Its replies go with it, as on the server.
                const before = memory.comments.length;

                memory.comments = memory.comments.filter(
                    (comment) => comment.id !== commentId && comment.parentId !== commentId
                );

                memory.commentCount = Math.max(0, memory.commentCount - (before - memory.comments.length));

                if (memory.latestComment?.id === commentId) {
                    memory.latestComment = memory.comments.at(-1) ?? null;
                }
            })
            
            .addCase(removeMemoryComment.rejected, (state, action) => {
                const { memoryId, commentId } = action.meta.arg;
                const commentKey = `${memoryId}-${commentId}`;

                state.interactionStatus.comments.delete[commentKey] = "idle";
            });       
    }
});

export const selectVibeLoading = (state, memoryId) =>
    state.memories.interactionStatus.vibes[memoryId] === "loading";

export const selectCommentsLoading = (state, memoryId) =>
    state.memories.interactionStatus.comments.fetch[memoryId] === "loading";

export const selectCreateCommentLoading = (state, memoryId) =>
    state.memories.interactionStatus.comments.create[memoryId] === "loading";

export const selectEditCommentLoading = (state, memoryId, commentId) =>
    state.memories.interactionStatus.comments.edit[
        `${memoryId}-${commentId}`
    ] === "loading";

export const selectDeleteCommentLoading = (state, memoryId, commentId) =>
    state.memories.interactionStatus.comments.delete[
        `${memoryId}-${commentId}`
    ] === "loading";



export const { vibeSelfieChanged } = memoriesSlice.actions;

export const memoriesReducer = memoriesSlice.reducer;