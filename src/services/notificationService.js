import api from "./api";

// The notification endpoints (issue #45). Notifications are
// { id, type, createdAt, read, actor, memory, comment, cycleId, vibe }.

export async function getNotifications(before) {
    const response = await api.get("/notifications", {
        params: before ? { before } : undefined
    });
    return response.data.data;
}

export async function getUnreadNotificationCount() {
    const response = await api.get("/notifications/unread-count");
    return response.data.data;
}

export async function markNotificationsRead(upTo) {
    const response = await api.post("/notifications/read", { upTo });
    return response.data.data;
}
