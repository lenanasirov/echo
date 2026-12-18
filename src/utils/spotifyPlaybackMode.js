// Where Echo plays songs. Spotify's in-browser player (the Web Playback
// SDK) only runs in desktop browsers, and only on secure pages (https, or
// this computer itself). Anywhere else, such as a phone, Echo plays the
// song on the person's Spotify app instead, through Spotify Connect.

/**
 * True when songs should play on the Spotify app rather than in the page:
 * on a page that isn't secure, or in a phone or tablet browser. iPads ask
 * for desktop pages, so a Mac with a touch screen counts as one.
 */
export function playsOnSpotifyApp({
    isSecureContext = true,
    userAgent = "",
    platform = "",
    maxTouchPoints = 0,
    mobile = false
} = {}) {
    if (isSecureContext === false) {
        return true;
    }

    if (mobile || /Android|iPhone|iPad|iPod|Mobile/i.test(userAgent)) {
        return true;
    }

    return platform === "MacIntel" && maxTouchPoints > 1;
}

export const PLAYS_ON_SPOTIFY_APP = typeof window !== "undefined" && playsOnSpotifyApp({
    isSecureContext: window.isSecureContext,
    userAgent: navigator.userAgent,
    platform: navigator.platform,
    maxTouchPoints: navigator.maxTouchPoints,
    mobile: navigator.userAgentData?.mobile
});
