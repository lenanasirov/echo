/**
 * The phone's position, { latitude, longitude }, from the browser. The
 * first time, the browser asks the user to allow it. Fails with an Error
 * whose `code` says why: "unsupported" (no location here), "blocked" (the
 * user said no, now or before) or "unavailable" (it couldn't tell, or took
 * too long). A position from the last 10 minutes is good enough.
 */
export function getCurrentPosition(geolocation = globalThis.navigator?.geolocation) {
    return new Promise((resolve, reject) => {
        if (!geolocation) {
            reject(locationError("unsupported"));
            return;
        }

        geolocation.getCurrentPosition(
            (position) => resolve({
                latitude: position.coords.latitude,
                longitude: position.coords.longitude
            }),
            (error) => reject(locationError(error?.code === 1 ? "blocked" : "unavailable")),
            { enableHighAccuracy: false, maximumAge: 10 * 60 * 1000, timeout: 15000 }
        );
    });
}

const MESSAGES = {
    unsupported: "This browser can't share your location.",
    blocked: "Location is blocked for Echo. Allow it in your browser or phone settings, then try again.",
    unavailable: "Couldn't find where you are. Try again in a moment."
};

function locationError(code) {
    const error = new Error(MESSAGES[code]);
    error.code = code;
    return error;
}
