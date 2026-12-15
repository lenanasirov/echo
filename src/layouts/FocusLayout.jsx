import { Outlet } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { SpotifyPlayerProvider } from "../components/spotify/SpotifyPlayerProvider";
import SpotifyPlayerStatus from "../components/spotify/SpotifyPlayerStatus";
import PendingSpotifyPlayback from "../components/spotify/PendingSpotifyPlayback";

/**
 * Full-screen pages without the app's navigation (the welcome steps)
 * that still use Spotify, like the song search.
 */
function FocusLayout() {
    const { user } = useAuth();

    return (
        // Remount the Spotify SDK provider if the signed-in user changes.
        <SpotifyPlayerProvider key={user?.id ?? "no-user"}>
            <Outlet />
            <SpotifyPlayerStatus />
            <PendingSpotifyPlayback />
        </SpotifyPlayerProvider>
    );
}

export default FocusLayout;
