import {
    useCallback,
    useEffect,
    useMemo,
    useState,
    useRef
} from "react";
import { useLocation } from "react-router-dom";
import {
    initializeSpotifyPlayer,
    isSpotifyCancellation,
    disconnectSpotifyPlayer,
    playSpotifyTrack,
    activateSpotifyPlayer,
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
import { createRemotePlayback } from "../../services/spotifyRemotePlayback";
import { PLAYS_ON_SPOTIFY_APP } from "../../utils/spotifyPlaybackMode";
import SpotifyPlayerContext from "./SpotifyPlayerContext";

// Transient failures (network, 5xx, 429) while restoring the saved
// connection are retried with backoff before the error is shown.
const RESTORE_RETRY_DELAYS_MS = [2000, 5000, 15000];

const debugSpotify = (...args) => {
    if (import.meta.env.DEV) console.info("[Echo Spotify]", ...args);
};

// On the Spotify app, how often to check what's playing, and when to check
// again after Play, Pause or Resume.
const REMOTE_POLL_MS = 5000;
const REMOTE_REFRESH_DELAYS_MS = [800, 2500];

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

    // Songs play on the Spotify app where the in-browser player can't run,
    // such as a phone (see src/utils/spotifyPlaybackMode.js).
    const remote = useMemo(
        () => (PLAYS_ON_SPOTIFY_APP ? createRemotePlayback({ getAccessToken: getSpotifyAccessToken }) : null),
        []
    );
    // The track Echo last started on the Spotify app.
    const remoteTrackRef = useRef(null);
    // On the Spotify app there's no player to wait for: ready once connected.
    const ready = remote ? isConnected : isReady;
    const shownStatus = remote && isConnected && status === "connecting" ? "ready" : status;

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
        // Replaced by a newer start: not an error to show.
        if (isSpotifyCancellation(playerError)) {
            debugSpotify("Player start was replaced by a newer one.");
            return;
        }

        console.error(
            "[Echo Spotify] Provider received player error:",
            playerError
        );

        setError(playerError.message);
        setStatus("error");
    }, []);

    useEffect(() => {
        let isMounted = true;

        // Songs play on the Spotify app here (see PLAYS_ON_SPOTIFY_APP).
        if (!isConnected || remote) {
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
                // Replaced by a newer start (the player is being rebuilt,
                // or Spotify was disconnected): that one reports instead.
                if (isSpotifyCancellation(playerError)) {
                    debugSpotify("Player start was replaced by a newer one.");
                    return;
                }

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
    }, [handleError, isConnected, remote]);

    const refreshRemoteState = useCallback(async () => {
        try {
            setPlayerState(await remote.getState());
        } catch (stateError) {
            debugSpotify("Couldn't read Spotify playback.", stateError);
        }
    }, [remote]);

    // On the Spotify app, keep checking what's playing while Echo is on
    // screen.
    useEffect(() => {
        if (!remote || !isConnected) {
            return undefined;
        }

        const first = setTimeout(refreshRemoteState, 0);
        const timer = setInterval(() => {
            if (document.visibilityState === "visible") refreshRemoteState();
        }, REMOTE_POLL_MS);
        const onVisible = () => {
            if (document.visibilityState === "visible") refreshRemoteState();
        };
        document.addEventListener("visibilitychange", onVisible);

        return () => {
            clearTimeout(first);
            clearInterval(timer);
            document.removeEventListener("visibilitychange", onVisible);
            setPlayerState(null);
        };
    }, [remote, isConnected, refreshRemoteState]);

    // Spotify takes a moment to report a change made on the app.
    const refreshRemoteSoon = useCallback(() => {
        for (const delay of REMOTE_REFRESH_DELAYS_MS) {
            setTimeout(refreshRemoteState, delay);
        }
    }, [refreshRemoteState]);

    const playTrack = useCallback(async (trackId) => {
        if (remote) {
            await remote.play(trackId);
            remoteTrackRef.current = trackId;
            // Show it as playing straight away; the next check confirms it.
            setPlayerState({ paused: false, position: 0, duration: 0, track_window: { current_track: { id: trackId } } });
            refreshRemoteSoon();
            return;
        }

        await playSpotifyTrack(trackId);
    }, [remote, refreshRemoteSoon]);

    const pause = useCallback(async () => {
        if (remote) {
            await remote.pause();
            setPlayerState((state) => (state ? { ...state, paused: true } : state));
            refreshRemoteSoon();
            return;
        }

        await pauseSpotifyPlayback();
    }, [remote, refreshRemoteSoon]);

    // In the page there's nothing to unlock on the Spotify app.
    const activate = useCallback(async () => {
        if (!remote) await activateSpotifyPlayer();
    }, [remote]);

    useEffect(() => {
        if (previousPathname.current === location.pathname) {
            return;
        }

        previousPathname.current = location.pathname;

        if (!isConnected || !ready) return;

        // On the Spotify app, stop only the song Echo started, not music
        // the person put on themselves.
        if (remote) {
            const current = playerState?.track_window?.current_track?.id;
            if (!playerState?.paused && current && current === remoteTrackRef.current) {
                pause().catch((error) => debugSpotify("Couldn't pause after route change.", error));
            }
            return;
        }

        pauseSpotifyPlayback().catch((error) => {
            console.error(
                "[Echo Spotify] Failed to stop playback after route change.",
                error
            );
        });
        // Only a route change should pause, not a new player state.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [location.pathname, isConnected, ready]);

    const resume = useCallback(async () => {
        if (remote) {
            await remote.resume();
            setPlayerState((state) => (state ? { ...state, paused: false } : state));
            refreshRemoteSoon();
            return;
        }

        await resumeSpotifyPlayback();
    }, [remote, refreshRemoteSoon]);

    const seek = useCallback(async (positionMs) => {
        if (remote) {
            await remote.seek(positionMs);
            setPlayerState((state) => (state ? { ...state, position: positionMs } : state));
            refreshRemoteSoon();
            return;
        }

        await seekSpotifyPlayback(positionMs);
    }, [remote, refreshRemoteSoon]);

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
        // True where songs play on the Spotify app instead of in the page,
        // such as on a phone.
        playsOnSpotifyApp: Boolean(remote),
        deviceId,
        playerState,
        isReady: ready,
        error,
        status: shownStatus,
        // Check the saved connection again and restart the player.
        retry: requestRestore,
        isConnected,
        connectSpotify,
        disconnect,
        playTrack,
        activate,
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
