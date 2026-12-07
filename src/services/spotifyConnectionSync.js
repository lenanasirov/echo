/**
 * Cross-tab signal that the Echo user's saved Spotify connection changed
 * (connected in one tab, or disconnected from Profile). Other tabs re-check
 * the connection with Echo's API; no Spotify data is written to storage.
 */
import { notifyStorageSignal, subscribeToStorageSignal } from "./authSessionSync.js";

export const SPOTIFY_CONNECTION_CHANGE_KEY = "echo:spotify-connection-changed";

export function notifySpotifyConnectionChange(storage, createNonce) {
    return notifyStorageSignal(SPOTIFY_CONNECTION_CHANGE_KEY, storage, createNonce);
}

export function subscribeToSpotifyConnectionChanges(browserWindow, callback) {
    return subscribeToStorageSignal(browserWindow, SPOTIFY_CONNECTION_CHANGE_KEY, callback);
}
