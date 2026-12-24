import { useState } from "react";
import { FiMusic, FiPause, FiPlay } from "react-icons/fi";

import useSpotifyPlayer from "../spotify/useSpotifyPlayer";
import SpotifyConnectModal from "../spotify/SpotifyConnectModal";
import SpotifyPlaybackProgress from "../spotify/SpotifyPlaybackProgress";
import SpotifyLink from "../spotify/SpotifyLink";
import { savePendingSpotifyPlayback } from "../../services/spotifyAuthService";

/**
 * A user's signature song as a compact player, playable through Spotify
 * like an Echo's song: the play button sits on the album art, and the
 * progress shows below while it is the loaded track.
 * Songs typed by hand (no Spotify ID) are shown without a play button.
 */
function ProfileSong({ song, className = "max-w-md" }) {
    const {
        playerState,
        isReady,
        isConnected,
        isAvailable: isSpotifyAvailable,
        status: spotifyStatus,
        connectSpotify,
        playTrack,
        activate,
        pause,
        resume
    } = useSpotifyPlayer();

    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState("");
    const [isConnectModalOpen, setIsConnectModalOpen] = useState(false);

    if (!song) {
        return null;
    }

    const isSpotifyRestoring = !isConnected && spotifyStatus === "connecting";
    const currentTrackId = playerState?.track_window?.current_track?.id;
    const isCurrentTrack = Boolean(song.id) && String(currentTrackId) === String(song.id);
    const isPlaying = Boolean(playerState && !playerState.paused);
    const canPlay = Boolean(song.id) && isSpotifyAvailable;

    const handlePlay = async () => {
        if (isSpotifyRestoring || isLoading) {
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
                // Unlock browser audio inside the click before the API calls.
                await activate();
                await playTrack(song.id);
            }
        } catch (playError) {
            console.error("[Echo Spotify] ProfileSong: Playback failed", playError);
            setError(playError.userMessage ?? "Spotify playback couldn't be updated. Please try again.");
        } finally {
            setIsLoading(false);
        }
    };

    const handleConnectSpotify = async () => {
        savePendingSpotifyPlayback({ id: song.id });
        await connectSpotify();
    };

    const playLabel = isCurrentTrack && isPlaying
        ? `Pause ${song.title}`
        : isCurrentTrack
            ? `Resume ${song.title}`
            : `Play ${song.title}`;

    return (
        <div className={`w-full ${className}`}>
            <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-black/30 p-3 text-left backdrop-blur">
                <div className="flex items-center gap-4">
                    {/* The album art, whole: Spotify asks that nothing covers it */}
                    <div className="h-16 w-16 shrink-0">
                        {song.albumArtUrl ? (
                            <img
                                src={song.albumArtUrl}
                                alt=""
                                className="h-full w-full rounded-[4px] object-cover shadow-lg shadow-black/40"
                            />
                        ) : (
                            <div className="flex h-full w-full items-center justify-center rounded-[4px] bg-zinc-800 text-zinc-400">
                                <FiMusic size={20} aria-hidden="true" />
                            </div>
                        )}
                    </div>

                    <div className="min-w-0 flex-1">
                        {isCurrentTrack && (
                            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-pink-300">
                                {isPlaying ? "Now spinning" : "Paused"}
                            </p>
                        )}
                        <p className="truncate text-lg font-semibold leading-snug text-white">{song.title}</p>
                        {/* The Spotify logo before the artist, linking to the song */}
                        {(song.artist || song.id) && (
                            <p className="flex min-w-0 items-center gap-2 text-sm text-zinc-400">
                                <SpotifyLink trackId={song.id} title={song.title} inline />
                                {song.artist && <span className="truncate">{song.artist}</span>}
                            </p>
                        )}
                    </div>

                    {canPlay && (
                        <button
                            type="button"
                            onClick={handlePlay}
                            disabled={isSpotifyRestoring || (isConnected && !isReady) || isLoading}
                            aria-label={isLoading ? "Loading Spotify playback" : playLabel}
                            title={isSpotifyRestoring
                                ? "Checking Spotify connection"
                                : isConnected && !isReady
                                    ? "Spotify player is not ready"
                                    : playLabel}
                            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-purple-500 to-pink-500 text-white shadow-lg shadow-black/50 transition hover:scale-105 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:scale-100 motion-reduce:transition-none motion-reduce:hover:scale-100"
                        >
                            {isLoading ? (
                                <span
                                    className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white"
                                    aria-hidden="true"
                                />
                            ) : isCurrentTrack && isPlaying ? (
                                <FiPause size={17} aria-hidden="true" />
                            ) : (
                                <FiPlay size={17} className="ml-0.5" aria-hidden="true" />
                            )}
                        </button>
                    )}
                </div>

                {isCurrentTrack && <SpotifyPlaybackProgress />}
            </div>

            {error && (
                <p className="mt-2 text-xs text-red-400" role="status">
                    {error}
                </p>
            )}

            <SpotifyConnectModal
                isOpen={isConnectModalOpen}
                onClose={() => setIsConnectModalOpen(false)}
                song={song}
                onConnect={handleConnectSpotify}
            />
        </div>
    );
}

export default ProfileSong;
