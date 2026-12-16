import api from "./api";

export function mapUserFromApi(user) {
    return {
        id: user.id,
        name: user.name,
        username: user.username,
        email: user.email,
        avatarUrl: user.avatar_url ?? null,
        // Only on the user's own account: the photo it was cropped from.
        avatarOriginalUrl: user.avatar_original_url ?? null,
        avatarCrop: user.avatar_crop ?? null,
        bio: user.bio,
        profileSong: user.profile_song ?? null,
        favoriteGenres: user.favorite_genres ?? [],
        streak: user.streak,
        lastStreakCycleId: user.last_streak_cycle_id,
        // The vibe a one-tap reaction gives next; null until the first one.
        lastVibe: user.last_vibe ?? null,
        createdAt: user.created_at
    };
}

export async function updateUser(userData) {
    const response = await api.patch("/users/me", userData);

    return {
        ...response,
        data: mapUserFromApi(response.data.data)
    };
}

/**
 * Uploads a profile photo (an image Blob) and returns the user. `original`
 * is the photo it was cropped from and `crop` that framing; `keepOriginal`
 * reframes the stored original instead.
 */
export async function uploadProfilePhoto(photo, { original = null, crop = null, keepOriginal = false } = {}) {
    const formData = new FormData();
    formData.append("image", photo, "profile.jpg");

    if (original) {
        formData.append("original", original, "original.jpg");
    }

    if (crop) {
        formData.append("crop", JSON.stringify(crop));
    }

    if (keepOriginal) {
        formData.append("keepOriginal", "true");
    }

    const response = await api.put("/users/me/avatar", formData);

    return mapUserFromApi(response.data.data);
}

/** Removes the profile photo and returns the user. */
export async function removeProfilePhoto() {
    const response = await api.delete("/users/me/avatar");

    return mapUserFromApi(response.data.data);
}
