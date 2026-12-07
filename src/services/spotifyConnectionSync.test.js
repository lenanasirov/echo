import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { AUTH_SESSION_CHANGE_KEY } from "./authSessionSync.js";
import {
    SPOTIFY_CONNECTION_CHANGE_KEY,
    notifySpotifyConnectionChange,
    subscribeToSpotifyConnectionChanges
} from "./spotifyConnectionSync.js";

function createBrowserWindow() {
    const events = new Map();
    return {
        events,
        addEventListener(type, callback) { events.set(type, callback); },
        removeEventListener(type, callback) {
            if (events.get(type) === callback) events.delete(type);
        }
    };
}

describe("Spotify connection cross-tab synchronization", () => {
    it("publishes a non-secret marker under its own key", () => {
        const saved = [];
        const storage = { setItem(key, value) { saved.push([key, value]); } };
        assert.equal(notifySpotifyConnectionChange(storage, () => "spotify-001"), true);
        assert.deepEqual(saved, [[SPOTIFY_CONNECTION_CHANGE_KEY, "spotify-001"]]);
        assert.notEqual(SPOTIFY_CONNECTION_CHANGE_KEY, AUTH_SESSION_CHANGE_KEY);
    });

    it("does not throw when storage is unavailable", () => {
        const storage = { setItem() { throw new Error("storage unavailable"); } };
        assert.equal(notifySpotifyConnectionChange(storage), false);
    });

    it("reacts only to Spotify connection markers, not Echo session markers", () => {
        const browserWindow = createBrowserWindow();
        let called = 0;
        const unsubscribe = subscribeToSpotifyConnectionChanges(browserWindow, () => called++);
        const onStorage = browserWindow.events.get("storage");
        onStorage({ key: AUTH_SESSION_CHANGE_KEY, newValue: "auth-change" });
        onStorage({ key: SPOTIFY_CONNECTION_CHANGE_KEY, newValue: null });
        assert.equal(called, 0);
        onStorage({ key: SPOTIFY_CONNECTION_CHANGE_KEY, newValue: "spotify-002" });
        assert.equal(called, 1);
        unsubscribe();
        assert.equal(browserWindow.events.has("storage"), false);
    });
});
