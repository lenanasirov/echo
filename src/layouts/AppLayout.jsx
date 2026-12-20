import { Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import AppNavbar from "../components/layout/AppNavbar";
import MobileTabBar from "../components/layout/MobileTabBar";
import { SpotifyPlayerProvider } from "../components/spotify/SpotifyPlayerProvider";
import SpotifyPlayerStatus from "../components/spotify/SpotifyPlayerStatus";
import PendingSpotifyPlayback from "../components/spotify/PendingSpotifyPlayback";
import { showsTabBar } from "../utils/tabBar";

function AppLayout() {
    const { user } = useAuth();
    const { pathname } = useLocation();

    return (
        // Force the Spotify SDK provider to remount if the authenticated
        // Echo user changes without a complete page navigation.
        <SpotifyPlayerProvider key={user?.id ?? "no-user"}>
            <div
                className="
                    min-h-screen
                    bg-[#0B0B10]
                    text-white
                "
            >
                <AppNavbar />

                {/* On phones, leave room for the tab bar at the bottom. */}
                <main className={showsTabBar(pathname) ? "pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-0" : ""}>
                    <Outlet />
                </main>

                <MobileTabBar />
            </div>

            <SpotifyPlayerStatus />
            <PendingSpotifyPlayback />
        </SpotifyPlayerProvider>
    );
}

export default AppLayout;