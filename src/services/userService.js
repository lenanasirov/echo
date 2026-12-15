import api from "./api";

export function mapUserFromApi(user) {
    return {
        id: user.id,
        name: user.name,
        username: user.username,
        email: user.email,
        avatarUrl: user.avatar_url ?? null,
        bio: user.bio,
        profileSong: user.profile_song ?? null,
        favoriteGenres: user.favorite_genres ?? [],
        streak: user.streak,
        lastStreakCycleId: user.last_streak_cycle_id,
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

/** Uploads a profile photo (an image Blob) and returns the user. */
export async function uploadProfilePhoto(photo) {
    const formData = new FormData();
    formData.append("image", photo, "profile.jpg");

    const response = await api.put("/users/me/avatar", formData);

    return mapUserFromApi(response.data.data);
}

/** Removes the profile photo and returns the user. */
export async function removeProfilePhoto() {
    const response = await api.delete("/users/me/avatar");

    return mapUserFromApi(response.data.data);
}
