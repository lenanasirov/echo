import api from "./api";

// The friend endpoints already return camelCase data:
// users are { id, name, username, avatarUrl }.

export async function getFriends() {
    const response = await api.get("/friends");
    return response.data.data;
}

export async function getFriendRequests() {
    const response = await api.get("/friends/requests");
    return response.data.data;
}

export async function sendFriendRequest(userId) {
    const response = await api.post("/friends/requests", { userId });
    return response.data.data;
}

export async function acceptFriendRequest(userId) {
    const response = await api.post(`/friends/requests/${userId}/accept`);
    return response.data.data;
}

export async function deleteFriendRequest(userId) {
    const response = await api.delete(`/friends/requests/${userId}`);
    return response.data.data;
}

export async function removeFriend(userId) {
    const response = await api.delete(`/friends/${userId}`);
    return response.data.data;
}

// People the user may know: { id, name, username, avatarUrl, mutualFriends }.
export async function getFriendSuggestions() {
    const response = await api.get("/friends/suggestions");
    return response.data.data;
}

export async function searchUsers(query, { signal } = {}) {
    const response = await api.get("/users/search", {
        params: { q: query },
        signal
    });
    return response.data.data;
}

export async function getUserProfile(username) {
    const response = await api.get(
        `/users/${encodeURIComponent(username)}`
    );
    return response.data.data;
}
