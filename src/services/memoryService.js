import api from "./api";
import { mapVibeSummaryFromApi, mapViberFromApi } from "../utils/vibes";

/** A comment from the API, with its author. */
function mapCommentFromApi(comment) {
    return {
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
    };
}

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
        // The selfie taken with the photo, on newer Echoes.
        selfie: memory.selfie_url || null,

        // Set by the backend for other users' current-cycle memories until
        // the viewer posts. Locked memories carry only author, mood and time.
        locked: Boolean(memory.locked),

        createdAt: memory.created_at,

        // The vibe total, the viewer's vibe, the count per vibe and the
        // newest few people (none on locked Echoes).
        ...mapVibeSummaryFromApi(memory),
        commentCount: Number(memory.comment_count ?? 0),
        // The newest comment, previewed under the Echo on the Feed.
        latestComment: memory.latest_comment ? mapCommentFromApi(memory.latest_comment) : null,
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

/**
 * Sets or changes your vibe on an Echo; returns its new vibe details and
 * lastVibe, the vibe your next one tap gives. An extra vibe is sent with
 * `photo`, an in-the-moment selfie (a square JPEG Blob).
 */
export async function setMemoryVibe(memoryId, vibe, photo = null) {
    let body = { vibe };

    if (photo) {
        body = new FormData();
        body.append("vibe", vibe);
        body.append("image", photo, "moment.jpg");
    }

    const response = await api.put(`/memories/${memoryId}/vibe`, body);

    return {
        ...mapVibeSummaryFromApi(response.data.data),
        lastVibe: response.data.data.last_vibe ?? null
    };
}

/** Removes your vibe from an Echo; returns its new vibe details. */
export async function removeMemoryVibe(memoryId) {
    const response = await api.delete(`/memories/${memoryId}/vibe`);

    return mapVibeSummaryFromApi(response.data.data);
}

/**
 * One page of who gave an Echo a vibe, newest first, optionally only one
 * vibe. `before` is the previous page's nextCursor, which is null on the
 * last page.
 */
export async function getMemoryVibers(memoryId, { vibe = null, before = null } = {}) {
    const params = {};

    if (vibe) {
        params.vibe = vibe;
    }

    if (before) {
        params.before = before;
    }

    const response = await api.get(`/memories/${memoryId}/vibes`, { params });
    const page = response.data.data;

    return {
        vibers: page.vibers.map(mapViberFromApi),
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

    if (memoryData.selfieFile) {
        formData.append("selfie", memoryData.selfieFile);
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


