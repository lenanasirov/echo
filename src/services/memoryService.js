import api from "./api";
import { mapLikeSummaryFromApi, mapLikerFromApi } from "../utils/likes";

/**
 * Convert a backend memory object into the frontend memory format.
 */
function mapMemoryFromApi(memory) {
    return {
        id: memory.id,

        cycleId: memory.cycle_id,

        user: {
            id: memory.user_id,
            name: memory.user_name,
            username: memory.user_username,
            avatarUrl: memory.user_avatar_url ?? null
        },

        song: memory.song_title || memory.song_artist || memory.spotify_track_id
        ? {
            id: memory.spotify_track_id ?? null,
            title: memory.song_title,
            artist: memory.song_artist,
            albumArtUrl: memory.song_album_art_url ?? null
        }
        : null,

        mood: memory.mood,
        caption: memory.caption,
        location: memory.location,

        image: memory.image_url || null,

        // Set by the backend for other users' current-cycle memories until
        // the viewer posts. Locked memories carry only author, mood and time.
        locked: Boolean(memory.locked),

        createdAt: memory.created_at,

        likes: Number(memory.like_count ?? 0),
        likedByCurrentUser: Boolean(memory.liked_by_current_user),
        // The newest few likers, for "Liked by ..." (none on locked Echoes).
        recentLikers: (memory.recent_likers ?? []).map(mapLikerFromApi),
        commentCount: Number(memory.comment_count ?? 0),
        comments: []
    };
}

export async function getMemories() {
    const response = await api.get("/memories");

    return {
        ...response,

        data: response.data.data.map(mapMemoryFromApi)
    };
}

/** Likes an Echo; returns its new like count, your like and likers preview. */
export async function likeMemory(memoryId) {
    const response = await api.post(`/memories/${memoryId}/like`);

    return mapLikeSummaryFromApi(response.data.data);
}

/** Unlikes an Echo; returns the same summary as likeMemory. */
export async function unlikeMemory(memoryId) {
    const response = await api.delete(`/memories/${memoryId}/like`);

    return mapLikeSummaryFromApi(response.data.data);
}

/**
 * One page of who liked an Echo, newest first. `before` is the previous
 * page's nextCursor; nextCursor is null on the last page.
 */
export async function getMemoryLikers(memoryId, before = null) {
    const response = await api.get(`/memories/${memoryId}/likes`, {
        params: before ? { before } : undefined
    });
    const page = response.data.data;

    return {
        likers: page.likers.map(mapLikerFromApi),
        nextCursor: page.next_cursor ?? null
    };
}

export async function getMemoryComments(memoryId) {
    const response = await api.get(`/memories/${memoryId}/comments`);

    return {
        ...response,
        data: response.data.data.map((comment) => ({
            id: comment.id,
            memoryId: comment.memory_id,
            user: {
                id: comment.user_id,
                name: comment.user_name,
                username: comment.user_username,
                avatarUrl: comment.user_avatar_url ?? null
            },
            content: comment.content,
            createdAt: comment.created_at
        }))
    };
}

export async function createMemoryComment(memoryId, content) {
    const response = await api.post(
        `/memories/${memoryId}/comments`, 
        { content }
    );

    const comment = response.data.data;

    return {
        ...response,
        data: {
            id: comment.id,
            memoryId: comment.memory_id,
            user: {
                id: comment.user_id,
                name: comment.user_name,
                username: comment.user_username,
                avatarUrl: comment.user_avatar_url ?? null
            },
            content: comment.content,
            createdAt: comment.created_at
        }
    };
}

export async function updateMemoryComment(
    memoryId, 
    commentId, 
    content
) {
    const response = await api.patch(
        `/memories/${memoryId}/comments/${commentId}`, 
        { content }
    );

    const comment = response.data.data;

    return {
        ...response,
        data: {
            id: comment.id,
            memoryId: comment.memory_id,
            user: {
                id: comment.user_id,
                name: comment.user_name,
                username: comment.user_username,
                avatarUrl: comment.user_avatar_url ?? null
            },
            content: comment.content,
            createdAt: comment.created_at
        }
    };
}

export async function deleteMemoryComment(
    memoryId, 
    commentId
) {
    await api.delete(
        `/memories/${memoryId}/comments/${commentId}`
    );
}

export async function createMemory(memoryData) {
    const formData = new FormData();
    formData.append("clientRequestId", memoryData.clientRequestId);

    if (memoryData.song?.id != null) {
        formData.append("spotifyTrackId", memoryData.song.id);
    }

    formData.append("songTitle", memoryData.song?.title ?? "");
    formData.append("songArtist", memoryData.song?.artist ?? "");
    formData.append("songAlbumArtUrl", memoryData.song?.albumArtUrl ?? "");

    formData.append("mood", memoryData.mood ?? "");
    formData.append("caption", memoryData.caption ?? "");
    formData.append("location", memoryData.location ?? "");

    if(memoryData.imageFile){
        formData.append("image", memoryData.imageFile);
    }

    const response = await api.post("/memories", formData);
    const mappedMemory = mapMemoryFromApi(response.data.data);

    // The server also returns the user's streak after this post.
    return {...response, data: mappedMemory, streak: response.data.streak ?? null};
}

export async function updateMemory(memoryId, memoryData) {
    const formData = new FormData();

    if (memoryData.song?.id != null) {
        formData.append("spotifyTrackId", memoryData.song.id);
    } else {
        formData.append("spotifyTrackId", "");
    }

    formData.append("songTitle", memoryData.song?.title ?? "");
    formData.append("songArtist", memoryData.song?.artist ?? "");
    formData.append("songAlbumArtUrl", memoryData.song?.albumArtUrl ?? "");
    
    formData.append("mood", memoryData.mood ?? "");
    formData.append("caption", memoryData.caption ?? "");

    if(memoryData.imageFile){
        formData.append("image", memoryData.imageFile);
    }
    
    const response = await api.patch(
        `/memories/${memoryId}`,
        formData
    );

    const mappedMemory = mapMemoryFromApi(response.data.data);

    return {...response, data: mappedMemory};
}

export async function deleteMemory(memoryId) {
    const response = await api.delete(
        `/memories/${memoryId}`
    );

    return {
        response
    };
}


