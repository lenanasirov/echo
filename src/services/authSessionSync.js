/**
 * Cross-tab Echo session change signal. The session cookie remains HttpOnly;
 * neither tokens nor user identity are stored in localStorage.
 */
export const AUTH_SESSION_CHANGE_KEY = "echo:auth-session-changed";

const createDefaultNonce = () => `${Date.now()}-${Math.random()}`;

/**
 * Write a non-secret change marker to localStorage. Other tabs receive a
 * "storage" event for it; the writing tab does not.
 */
export function notifyStorageSignal(key, storage, createNonce = createDefaultNonce) {
    try {
        // Access the storage property inside this try block as some privacy
        // modes throw just by reading window.localStorage.
        const target = storage ?? window.localStorage;
        if (!target || typeof target.setItem !== "function") return false;
        target.setItem(key, createNonce());
        return true;
    } catch {
        // Storage may be disabled. Callers must have their own fallback.
        return false;
    }
}

export function subscribeToStorageSignal(browserWindow, key, callback) {
    const onStorage = (event) => {
        if (event.key === key && event.newValue) {
            callback();
        }
    };
    browserWindow.addEventListener("storage", onStorage);
    return () => browserWindow.removeEventListener("storage", onStorage);
}

export function notifyAuthSessionChange(storage, createNonce) {
    // AuthProvider also rechecks /auth/me on focus if storage is unavailable.
    return notifyStorageSignal(AUTH_SESSION_CHANGE_KEY, storage, createNonce);
}

export function subscribeToAuthSessionChanges(browserWindow, callback) {
    return subscribeToStorageSignal(browserWindow, AUTH_SESSION_CHANGE_KEY, callback);
}

export function didEchoUserChange(previousUserId, nextUserId) {
    return String(previousUserId ?? "") !== String(nextUserId ?? "");
}
