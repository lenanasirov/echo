import useSpotifyPlayer from "./useSpotifyPlayer";

function SpotifyPlayerStatus() {
    const { status, deviceId, error, isAvailable, playsOnSpotifyApp } = useSpotifyPlayer();

    // Nothing to report when Spotify is switched off on the server, or
    // when songs play on the Spotify app, where there's no player here.
    if (!isAvailable || playsOnSpotifyApp) {
        return null;
    }

    const labels = {
        connecting: "Connecting to Spotify...",
        ready: "Spotify player ready",
        disconnected: "Spotify player disconnected",
        error: "Spotify player error",
    };

    return (
        <div className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] md:bottom-4 right-4 z-50 max-w-sm rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-3 text-sm shadow-lg">
            <p className="font-medium text-white">
                {labels[status] ?? "Spotify status unknown"}
            </p>

            {status === "ready" && deviceId && (
                <p className="mt-1 break-all text-xs text-zinc-400">
                    Device: {deviceId}
                </p>
            )}

            {error && (
                <p className="mt-1 break-words text-xs text-red-400">
                    {error}
                </p>
            )}
        </div>
    );
}

export default SpotifyPlayerStatus;
