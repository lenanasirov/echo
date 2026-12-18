import {
    useCallback,
    useEffect,
    useState,
    useRef
} from "react";
import { useLocation } from "react-router-dom";
import {
    initializeSpotifyPlayer,
    disconnectSpotifyPlayer,
    playSpotifyTrack,
    pauseSpotifyPlayback,
    resumeSpotifyPlayback,
    seekSpotifyPlayback
} from "../../services/spotifyPlayerService";
import {
    getSpotifyConnectionStatus,
    getSpotifyAccessToken,
    resetSpotifyAccessToken,
    startSpotifyAuthorization,
    disconnectSpotifyAccount,
} from "../../services/spotifyAuthService";
import {
    notifySpotifyConnectionChange,
    subscribeToSpotifyConnectionChanges,
} from "../../services/spotifyConnectionSync";
import SpotifyPlayerContext from "./SpotifyPlayerContext";

// Transient failures (network, 5xx, 429) while restoring the saved
// connection are retried with backoff before the error is shown.
const RESTORE_RETRY_DELAYS_MS = [2000, 5000, 15000];

const debugSpotify = (...args) => {
    if (import.meta.env.DEV) console.info("[Echo Spotify]", ...args);
};

// Spotify's in-browser player needs a secure page (https, or this computer
// itself). Opened from a phone over plain http on the same Wi-Fi, it can't
// start, so Echo doesn't try.
const CAN_PLAY_IN_BROWSER = typeof window === "undefined" || window.isSecureContext !== false;

export function SpotifyPlayerProvider({ children }) {
    const [deviceId, setDeviceId] = useState(null);
    const [playerState, setPlayerState] = useState(null);
    const [error, setError] = useState(null);
    const [isReady, setIsReady] = useState(false);
    // Database connection state is asynchronous, not browser sessionStorage.
    // "unavailable" means Spotify isn't configured on the Echo server.
    const [status, setStatus] = useState("connecting");
    const [isConnected, setIsConnected] = useState(false);
    // Incrementing this re-runs the restore effect (cross-tab change or
    // coming back online after restore failed).
    const [restoreRequest, setRestoreRequest] = useState(0);
    const restoreFailedRef = useRef(false);

    const location = useLocation();
    const previousPathname = useRef(location.pathname);

    // Drop all local player state and check the saved connection again.
    const requestRestore = useCallback(() => {
        restoreFailedRef.current = false;
        setIsConnected(false);
        setIsReady(false);
        setDeviceId(null);
        setPlayerState(null);
        setError(null);
        setStatus("connecting");
        setRestoreRequest((request) => request + 1);
    }, []);

    useEffect(() => {
        let active = true;
        let retryTimer = null;
        // A fresh provider instance must never inherit another Echo user's
        // token, including during a same-browser account switch.
        resetSpotifyAccessToken();

        const restoreSpotify = async (attempt) => {
            try {
                const connection = await getSpotifyConnectionStatus();
                if (!active) return;
                if (!connection.connected) {
                    setIsConnected(false);
                    setStatus("disconnected");
                    return;
                }

                // Confirm the stored authorization can actually supply a token
                // before the SDK initialization effect runs.
                await getSpotifyAccessToken();
                if (!active) return;
                setError(null);
                setStatus("connecting");
                setIsConnected(true);
            } catch (restoreError) {
                if (!active) return;
                setIsConnected(false);
                setIsReady(false);
                if (restoreError.code === "spotify_reauthorization_required") {
                    setStatus("disconnected");
                    setError(null);
                    return;
                }
                // Not a transient failure: Spotify is switched off on the
                // server, so don't retry and don't show an error.
                if (restoreError.code === "spotify_not_configured") {
                    setStatus("unavailable");
                    setError(null);
                    return;
                }

                const retryDelay = RESTORE_RETRY_DELAYS_MS[attempt];
                if (retryDelay != null) {
                    debugSpotify("Restore failed; retrying.", { attempt, retryDelay });
                    // Keep "connecting" so the UI shows a check in progress.
                    retryTimer = setTimeout(() => restoreSpotify(attempt + 1), retryDelay);
                    return;
                }

                restoreFailedRef.current = true;
                setStatus("error");
                setError(restoreError.message || "Couldn't restore Spotify.");
            }
        };
        restoreSpotify(0);

        return () => {
            active = false;
            clearTimeout(retryTimer);
            resetSpotifyAccessToken();
            disconnectSpotifyPlayer();
        };
    }, [restoreRequest]);

    useEffect(() => {
        // Another tab connected or disconnected Spotify for this Echo user.
        const unsubscribe = subscribeToSpotifyConnectionChanges(window, () => {
            debugSpotify("Spotify connection changed in another tab.");
            requestRestore();
        });

        // Try again automatically once the network returns.
        const onOnline = () => {
            if (restoreFailedRef.current) requestRestore();
        };
        window.addEventListener("online", onOnline);

        return () => {
            unsubscribe();
            window.removeEventListener("online", onOnline);
        };
    }, [requestRestore]);

    const handleError = useCallback((playerError) => {
        console.error(
            "[Echo Spotify] Provider received player error:",
            playerError
        );

        setError(playerError.message);
        setStatus("error");
    }, []);

    useEffect(() => {
        let isMounted = true;

        // Spotify's player can't start here (see CAN_PLAY_IN_BROWSER).
        if (!isConnected || !CAN_PLAY_IN_BROWSER) {
            return () => {
                isMounted = false;
            };
        }

        const initialize = async () => {
            try {
                await initializeSpotifyPlayer({
                    onReady: (id) => {
                        if (!isMounted) return;

                        setDeviceId(id);
                        setIsReady(true);
                        setError(null);
                        setStatus("ready");
                    },
                    onNotReady: () => {
                        if (!isMounted) return;

                        setIsReady(false);
                        setDeviceId(null);
                        setStatus("connecting");
                    },
                    onStateChange: (state) => {
                        if (!isMounted) return;

                        setPlayerState(state);

                        // A track playing means the player works, so an
                        // earlier error no longer applies.
                        if (state && !state.paused) {
                            setError(null);
                            setStatus((current) => (current === "error" ? "ready" : current));
                        }
                    },
                    onError: handleError,
                });
            } catch (playerError) {
                console.error(
                    "[Echo Spotify] Provider initialization failed.",
                    playerError
                );

                if (isMounted) {
                    setError(playerError.message);
                    setStatus("error");
                }
            }
        };

        initialize();

        return () => {
            isMounted = false;
            disconnectSpotifyPlayer();
        };
    }, [handleError, isConnected]);

    const playTrack = useCallback(async (trackId) => {
        await playSpotifyTrack(trackId);
    }, []);

    const pause = useCallback(async () => {
        await pauseSpotifyPlayback();
    }, []);

    useEffect(() => {
        if (previousPathname.current === location.pathname) {
            return;
        }

        previousPathname.current = location.pathname;

        if (!isConnected || !isReady) return;

        pauseSpotifyPlayback().catch((error) => {
            console.error(
                "[Echo Spotify] Failed to stop playback after route change.",
                error
            );
        });
    }, [location.pathname, isConnected, isReady]);

    const resume = useCallback(async () => {
        await resumeSpotifyPlayback();
    }, []);

    const seek = useCallback(async (positionMs) => {
        await seekSpotifyPlayback(positionMs);
    }, []);

    const connectSpotify = useCallback(async () => {
        const returnTo = `${location.pathname}${location.search}${location.hash}`;
        await startSpotifyAuthorization(returnTo);
    }, [location.pathname, location.search, location.hash]);

    const disconnect = useCallback(async () => {
        // Unlike Echo logout, an explicit Profile disconnect must revoke
        // the saved connection in MySQL. Do not report success if it fails.
        try {
            await disconnectSpotifyAccount();
        } catch (disconnectError) {
            setError(disconnectError.message);
            setStatus("error");
            throw disconnectError;
        }
        disconnectSpotifyPlayer();
        // Stop players in this user's other open tabs too.
        notifySpotifyConnectionChange();

        setIsConnected(false);
        setDeviceId(null);
        setPlayerState(null);
        setIsReady(false);
        setError(null);
        setStatus("disconnected");
    }, []);

    const value = {
        // False when Spotify isn't configured on the server; components hide
        // Spotify playback and fall back to typing a song.
        isAvailable: status !== "unavailable",
        // False on a page that isn't secure, such as the app opened from a
        // phone on the same Wi-Fi: songs can still be searched, but not
        // played in the browser, so components hide their Play buttons.
        canPlayInBrowser: CAN_PLAY_IN_BROWSER,
        deviceId,
        playerState,
        isReady,
        error,
        status,
        isConnected,
        connectSpotify,
        disconnect,
        playTrack,
        pause,
        resume,
        seek,
    };

    return (
        <SpotifyPlayerContext.Provider value={value}>
            {children}
        </SpotifyPlayerContext.Provider>
    );
}
