import { useState, useEffect, useCallback } from "react";

import { AuthContext } from "./AuthContext";

import {
    getVibeSelfies,
    removeProfilePhoto,
    removeVibeSelfie,
    saveVibeSelfie,
    updateUser,
    uploadProfilePhoto
} from "../services/userService";

import { 
    getCurrentUser,
    loginUser,
    registerUser,
    logoutUser
} from "../services/authService";

import { disconnectSpotify } from "../services/spotifyAuthService";
import { resetFeedBannerReveal } from "../utils/recap";
import { disconnectSpotifyPlayer } from "../services/spotifyPlayerService";
import {
    didEchoUserChange,
    notifyAuthSessionChange,
    subscribeToAuthSessionChanges
} from "../services/authSessionSync";

// Always remove browser-only Spotify credentials and the SDK player before
// changing Echo identities. The encrypted MySQL connection is untouched.
function clearLocalSpotifySession() {
    disconnectSpotify();
    disconnectSpotifyPlayer();
}

// The server's message for errors it explains (a bio that's too long, a
// taken username), otherwise `fallback`.
function getProfileErrorMessage(error, fallback) {
    const status = error.response?.status;

    if (status === 409) {
        return "That username is already taken.";
    }

    if (status === 400 && error.response?.data?.message) {
        return error.response.data.message;
    }

    return fallback;
}

export function AuthProvider({ children }) {

    const [user, setUser] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    // Your vibe selfies, as { [vibe]: photo URL }, for the tray and Edit
    // Profile. Kept with the user they belong to, so another account never
    // sees them.
    const [selfiesState, setSelfiesState] = useState({ userId: null, selfies: {} });
    const userId = user?.id ?? null;
    const vibeSelfies = selfiesState.userId === userId ? selfiesState.selfies : {};

    const setVibeSelfies = useCallback((update) => {
        setSelfiesState((current) => ({
            ...current,
            selfies: update(current.selfies)
        }));
    }, []);

    useEffect(() => {
        if (userId === null) {
            return undefined;
        }

        let active = true;

        getVibeSelfies()
            .then((selfies) => {
                if (active) {
                    setSelfiesState({ userId, selfies });
                }
            })
            .catch((error) => {
                // Reactions still work; your profile photo is shown instead.
                console.error("Failed to load vibe selfies:", error);
            });

        return () => {
            active = false;
        };
    }, [userId]);

    // A change to the shared HttpOnly Echo cookie in another tab does not
    // automatically update this tab's React state or cached Spotify token.
    // Reloading ensures the old runtime cannot keep controlling playback.
    useEffect(() => {
        let active = true;
        let checkingSession = false;
        const currentUserId = user?.id ?? null;

        const resetTab = () => {
            if (!active) return;
            active = false;
            clearLocalSpotifySession();
            window.location.reload();
        };

        const unsubscribe = subscribeToAuthSessionChanges(window, resetTab);

        // Fallback for cookie changes made elsewhere without a broadcast,
        // such as another origin or an expired session. Do not treat network
        // errors as logouts; only an explicit 401 proves authentication ended.
        const verifyOnFocus = async () => {
            if (!active || isLoading || checkingSession || currentUserId == null) return;
            checkingSession = true;
            try {
                const response = await getCurrentUser();
                if (active && didEchoUserChange(currentUserId, response.data?.id)) {
                    resetTab();
                }
            } catch (error) {
                if (active && error?.response?.status === 401) resetTab();
            } finally {
                checkingSession = false;
            }
        };

        const onVisibilityChange = () => {
            if (document.visibilityState === "visible") void verifyOnFocus();
        };
        window.addEventListener("focus", verifyOnFocus);
        document.addEventListener("visibilitychange", onVisibilityChange);
        return () => {
            active = false;
            unsubscribe();
            window.removeEventListener("focus", verifyOnFocus);
            document.removeEventListener("visibilitychange", onVisibilityChange);
        };
    }, [user?.id, isLoading]);

    useEffect(() => {
        const restoreSession = async () => {
            try {
                const response = await getCurrentUser();

                setUser(response.data);
            } catch {
                setUser(null);
            } finally {
                setIsLoading(false);
            }
        };

        restoreSession();
    }, []);


    const login = async (userData) => {
        try {
            const response = await loginUser({
                email: userData.email,
                password: userData.password
            });

            // A successful Echo sign-in changes the browser's auth cookie.
            // Invalidate old local Spotify state and notify other open tabs.
            clearLocalSpotifySession();
            // For now, the Sound Journey reveal plays after every sign-in.
            resetFeedBannerReveal(response.data.id);
            setUser(response.data);
            notifyAuthSessionChange();

            return {
                success: true
            };
        } catch (error) {
            console.error("Failed to login:", error);
            
            return {
            success: false,
            message:
                error.response?.data?.message ||
                "Failed to sign in. Please try again."
            };
        }
    };

    const register = async (userData) => {
        try {
            const response = await registerUser(
                {
                    name: userData.name || userData.username,
                    username: userData.username,
                    email: userData.email,
                    password: userData.password

                }
            );

            clearLocalSpotifySession();
            setUser(response.data);
            notifyAuthSessionChange();

            return {
                success: true
            };
        } catch (error) {
            console.error("Failed to register:", error);

            return {
                success: false,
                message:
                    error.response?.data?.message ||
                    "Failed to create account."
            };
        }
    };

    // Saves only the given profile changes. Returns { success, message }.
    const updateProfile = async (changes) => {
        if (!user) {
            return { success: false, message: "You're signed out." };
        }

        try {
            const response = await updateUser(changes);

            setUser(response.data);

            return { success: true };
        } catch (error) {
            console.error("Failed to update user:", error);
            return {
                success: false,
                message: getProfileErrorMessage(error, "Couldn't save your profile. Please try again.")
            };
        }
    };

    // Profile photos are saved as soon as they are chosen or removed.
    const changeProfilePhoto = async (photo, options) => {
        try {
            setUser(photo ? await uploadProfilePhoto(photo, options) : await removeProfilePhoto());
            return { success: true };
        } catch (error) {
            console.error("Failed to change profile photo:", error);
            return {
                success: false,
                message: getProfileErrorMessage(
                    error,
                    photo
                        ? "Couldn't upload your photo. Please try again."
                        : "Couldn't remove your photo. Please try again."
                )
            };
        }
    };

    // Streaks are calculated by the server. These only show the value it
    // returned, after a post or when the cycle changes.
    const applyStreak = useCallback((streak) => {
        if (!streak) {
            return;
        }

        setUser((current) => current && {
            ...current,
            streak: streak.streak,
            lastStreakCycleId: streak.last_streak_cycle_id
        });
    }, []);

    // After a vibe is saved, so the next one tap gives the same vibe.
    const rememberLastVibe = useCallback((lastVibe) => {
        if (!lastVibe) {
            return;
        }

        setUser((current) => current && { ...current, lastVibe });
    }, []);

    // Saves `photo` as your selfie for `vibe`, or removes it when photo is
    // null. Returns { success, selfieUrl } or { success: false, message }.
    const changeVibeSelfie = useCallback(async (vibe, photo) => {
        try {
            const selfieUrl = photo ? await saveVibeSelfie(vibe, photo) : null;

            if (!photo) {
                await removeVibeSelfie(vibe);
            }

            setVibeSelfies((current) => {
                const next = { ...current };

                if (selfieUrl) {
                    next[vibe] = selfieUrl;
                } else {
                    delete next[vibe];
                }

                return next;
            });

            return { success: true, selfieUrl };
        } catch (error) {
            console.error("Failed to change vibe selfie:", error);

            // Already gone (removed in another tab): show it as removed.
            if (!photo && error.response?.status === 404) {
                setVibeSelfies((current) => {
                    const next = { ...current };
                    delete next[vibe];
                    return next;
                });

                return { success: true, selfieUrl: null };
            }

            return {
                success: false,
                message: getProfileErrorMessage(
                    error,
                    photo
                        ? "Couldn't save your selfie. Please try again."
                        : "Couldn't remove your selfie. Please try again."
                )
            };
        }
    }, [setVibeSelfies]);

    const refreshUser = useCallback(async () => {
        try {
            const response = await getCurrentUser();

            setUser((current) =>
                current && current.id === response.data.id
                    ? response.data
                    : current
            );
        } catch (error) {
            // Keep the current user; the session checks handle sign-outs.
            console.error("Failed to refresh user:", error);
        }
    }, []);


    const logout = async () => {
        try {
            await logoutUser();
        } catch (error) {
            // 401 means the server session is already gone: finish logging
            // out locally. Anything else means the cookie may still be valid,
            // so stay signed in and tell the user instead of failing silently.
            if (error?.response?.status !== 401) {
                console.error("Failed to logout:", error);
                return {
                    success: false,
                    message: "Couldn't log out. Check your connection and try again."
                };
            }
        }

        // Spotify authorization stays encrypted in MySQL; only the
        // current tab's token and SDK runtime are destroyed.
        clearLocalSpotifySession();
        setUser(null);
        notifyAuthSessionChange();

        // A full navigation is needed for a fresh Spotify SDK runtime.
        window.location.replace("/login");
        return { success: true };
    };
    

    return (
        <AuthContext.Provider
            value={{
                user, 
                isLoading,
                login,
                register, 
                updateProfile,
                changeProfilePhoto,
                applyStreak,
                rememberLastVibe,
                vibeSelfies,
                changeVibeSelfie,
                refreshUser,
                logout
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}

