import useSpotifyPlayer from "./useSpotifyPlayer";

function SpotifyPlayerStatus() {
    const { status, error, isAvailable, playsOnSpotifyApp } = useSpotifyPlayer();

    // Nothing to report when Spotify is switched off on the server, or
    // when songs play on the Spotify app, where there's no player here.
    // Connecting, ready and not connected ("disconnected") are quiet: only
    // an error is worth a message.
    if (!isAvailable || playsOnSpotifyApp || status !== "error") {
        return null;
    }

    return (
        <div className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] md:bottom-4 right-4 z-50 max-w-sm rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-3 text-sm shadow-lg">
            <p className="font-medium text-white">
                Spotify player error
            </p>

            {error && (
                <p className="mt-1 break-words text-xs text-red-400">
                    {error}
                </p>
            )}
        </div>
    );
}

export default SpotifyPlayerStatus;
