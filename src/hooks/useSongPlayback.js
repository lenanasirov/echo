import { useState } from "react";

import useSpotifyPlayer from "../components/spotify/useSpotifyPlayer";
import { activateSpotifyPlayer } from "../services/spotifyPlayerService";
import { savePendingSpotifyPlayback } from "../services/spotifyAuthService";

/**
 * Playing an Echo's song with Spotify: play, pause and resume it, or ask
 * to connect Spotify first. Returns what the play button shows, its click
 * handler, and the props for SpotifyConnectModal.
 */
function useSongPlayback(song) {
    const {
        playerState,
        isReady,
        isConnected,
        isAvailable,
        canPlayInBrowser,
        status,
        connectSpotify,
        playTrack,
        pause,
        resume
    } = useSpotifyPlayer();

    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState("");
    const [isConnectModalOpen, setIsConnectModalOpen] = useState(false);

    // Echo is still checking the saved Spotify authorization after login.
    const isRestoring = !isConnected && status === "connecting";
    const songId = song?.id ?? null;
    const currentTrackId = playerState?.track_window?.current_track?.id;
    const isCurrentTrack = Boolean(songId) && String(currentTrackId) === String(songId);
    const isPlaying = isCurrentTrack && Boolean(playerState && !playerState.paused);

    const label = isLoading
        ? "Loading Spotify playback"
        : isPlaying
            ? "Pause song"
            : isCurrentTrack
                ? "Resume song"
                : "Play song";

    const title = isRestoring
        ? "Checking Spotify connection"
        : isConnected && !isReady
            ? "Spotify player is not ready"
            : label;

    const toggle = async (event) => {
        event?.stopPropagation();

        if (isRestoring || !songId || isLoading) {
            return;
        }

        if (!isConnected) {
            setIsConnectModalOpen(true);
            return;
        }

        if (!isReady) {
            return;
        }

        setIsLoading(true);
        setError("");

        try {
            if (isCurrentTrack) {
                await (isPlaying ? pause() : resume());
            } else {
                // Unlock browser audio inside the click gesture before the
                // asynchronous Web API calls.
                await activateSpotifyPlayer();
                await playTrack(songId);
            }
        } catch (playbackError) {
            console.error("[Echo Spotify] Playback failed", playbackError);
            setError("Spotify playback couldn't be updated. Please try again.");
        } finally {
            setIsLoading(false);
        }
    };

    const connect = async () => {
        if (!songId) {
            return;
        }

        savePendingSpotifyPlayback({ id: songId });
        await connectSpotify();
    };

    return {
        canPlay: Boolean(songId) && isAvailable && canPlayInBrowser,
        disabled: isRestoring || (isConnected && !isReady) || isLoading,
        isLoading,
        isPlaying,
        label,
        title,
        error,
        toggle,
        connectModal: {
            isOpen: isConnectModalOpen,
            onClose: () => setIsConnectModalOpen(false),
            song,
            onConnect: connect
        }
    };
}

export default useSongPlayback;
