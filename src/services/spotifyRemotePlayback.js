// Playing songs on the person's Spotify app (Spotify Connect) through the
// Web API, for pages where Spotify's in-browser player can't run, such as
// a phone (see src/utils/spotifyPlaybackMode.js). Needs Spotify Premium
// and the user-modify-playback-state and user-read-playback-state scopes.

const API = "https://api.spotify.com/v1/me/player";

// Echo's own in-browser player, which may be open on a computer.
const ECHO_DEVICE_NAME = "Echo Web Player";

function playbackError(message, code) {
    const error = new Error(message);
    error.userMessage = message;
    error.code = code;
    return error;
}

/**
 * The device to play on: the Spotify app on a phone first (the active one,
 * then any), then whichever device is active, then any other. Never Echo's
 * own in-browser player or a device that can't be controlled.
 */
export function pickSpotifyDevice(devices = []) {
    const usable = devices.filter((device) => (
        device?.id && !device.is_restricted && device.name !== ECHO_DEVICE_NAME
    ));
    const phones = usable.filter((device) => device.type === "Smartphone");

    return phones.find((device) => device.is_active)
        ?? phones[0]
        ?? usable.find((device) => device.is_active)
        ?? usable[0]
        ?? null;
}

/**
 * Spotify's playback state in the shape the in-browser player reports, so
 * the app can treat both the same: the track's ID, paused, position and
 * duration. Null when nothing is playing.
 */
export function toPlayerState(data) {
    if (!data?.item?.id) {
        return null;
    }

    return {
        paused: !data.is_playing,
        position: data.progress_ms ?? 0,
        duration: data.item.duration_ms ?? 0,
        track_window: { current_track: { id: data.item.id, name: data.item.name } }
    };
}

/** Spotify playback on the person's Spotify app, through the Web API. */
export function createRemotePlayback({ getAccessToken, fetchImpl = (...args) => fetch(...args) }) {
    const request = async (path, { method = "GET", body } = {}) => {
        const token = await getAccessToken();
        const response = await fetchImpl(`${API}${path}`, {
            method,
            headers: {
                Authorization: `Bearer ${token}`,
                ...(body ? { "Content-Type": "application/json" } : {})
            },
            body: body ? JSON.stringify(body) : undefined
        });

        if (response.status === 204) {
            return null;
        }

        const data = await response.json().catch(() => null);

        if (!response.ok) {
            if (data?.error?.reason === "PREMIUM_REQUIRED") {
                throw playbackError("Playing songs from Echo needs Spotify Premium.", "spotify_premium_required");
            }

            if (response.status === 404) {
                throw playbackError("Open the Spotify app, then press Play again.", "spotify_no_device");
            }

            const error = playbackError("Spotify couldn't play the song. Please try again.", "spotify_playback_failed");
            error.status = response.status;
            throw error;
        }

        return data;
    };

    return {
        /** What's playing on the person's Spotify, as toPlayerState. */
        async getState() {
            return toPlayerState(await request(""));
        },

        /** Plays the track from the start on the Spotify app. */
        async play(trackId) {
            const data = await request("/devices");
            const device = pickSpotifyDevice(data?.devices);

            if (!device) {
                throw playbackError("Open the Spotify app, then press Play again.", "spotify_no_device");
            }

            await request(`/play?device_id=${encodeURIComponent(device.id)}`, {
                method: "PUT",
                body: { uris: [`spotify:track:${trackId}`], position_ms: 0 }
            });
        },

        async pause() {
            try {
                await request("/pause", { method: "PUT" });
            } catch (error) {
                // Spotify refuses to pause what's already paused.
                if (error.status !== 403) throw error;
            }
        },

        async resume() {
            await request("/play", { method: "PUT" });
        },

        async seek(positionMs) {
            await request(`/seek?position_ms=${Math.max(0, Math.round(positionMs))}`, { method: "PUT" });
        }
    };
}
