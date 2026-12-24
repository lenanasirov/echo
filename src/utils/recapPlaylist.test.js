import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
    consumeRecapPlaylistPending,
    describePlaylistError,
    getRecapPlaylistKey,
    markRecapPlaylistPending,
    readSavedPlaylist
} from "./recapPlaylist.js";

function memoryStorage() {
    const values = new Map();
    return {
        getItem: (key) => (values.has(key) ? values.get(key) : null),
        setItem: (key, value) => values.set(key, String(value)),
        removeItem: (key) => values.delete(key)
    };
}

const failure = (code, message) => ({ response: { data: { code, message } } });

describe("recap playlist", () => {
    it("keeps each user's playlist per year", () => {
        assert.equal(getRecapPlaylistKey(4, 2026), "echo.recapPlaylist.4.2026");
    });

    it("remembers a trip to Spotify once, for its year only", () => {
        const storage = memoryStorage();

        markRecapPlaylistPending(2026, storage);
        assert.equal(consumeRecapPlaylistPending("2026", storage), true);
        assert.equal(consumeRecapPlaylistPending("2026", storage), false);

        markRecapPlaylistPending(2025, storage);
        assert.equal(consumeRecapPlaylistPending("2026", storage), false);
        // Read once either way, so it can't fire later by surprise.
        assert.equal(consumeRecapPlaylistPending("2025", storage), false);
    });

    it("only trusts remembered Spotify links", () => {
        assert.deepEqual(readSavedPlaylist({ url: "https://open.spotify.com/playlist/x", songCount: 12 }), {
            url: "https://open.spotify.com/playlist/x",
            songCount: 12
        });
        assert.equal(readSavedPlaylist({ url: "javascript:alert(1)" }), null);
        assert.equal(readSavedPlaylist(null), null);
    });

    it("tells the user what a failure means", () => {
        assert.equal(describePlaylistError(failure("spotify_scope_missing")).kind, "connect");
        assert.equal(describePlaylistError(failure("spotify_reauthorization_required")).kind, "connect");
        assert.equal(describePlaylistError(failure("spotify_playlist_forbidden")).kind, "connect");
        assert.equal(describePlaylistError(failure("spotify_not_configured")).kind, "unavailable");
        assert.deepEqual(describePlaylistError(failure("no_spotify_songs", "None of your 2026 Echoes has a Spotify song yet.")), {
            kind: "error",
            message: "None of your 2026 Echoes has a Spotify song yet."
        });
        assert.equal(describePlaylistError(new Error("offline")).message, "Couldn't save the playlist. Please try again.");
    });
});
