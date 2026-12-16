// The front camera, for vibe selfies and in-the-moment reactions (#55).

/**
 * Why the camera can't be used here, or null when it can be tried: it
 * needs a secure page (https or localhost) and a browser that can open it.
 */
export function getCameraUnavailableReason({ navigator: nav = globalThis.navigator, isSecureContext = globalThis.isSecureContext } = {}) {
    if (isSecureContext === false) {
        return "The camera only works on a secure (https) page.";
    }

    if (typeof nav?.mediaDevices?.getUserMedia !== "function") {
        return "This browser can't open a camera.";
    }

    return null;
}

/** A message for a failed attempt to open the camera. */
export function describeCameraError(error) {
    switch (error?.name) {
        case "NotAllowedError":
        case "SecurityError":
            return "Camera access is blocked. Allow it in your browser's site settings, then try again.";
        case "NotFoundError":
        case "OverconstrainedError":
            return "No camera was found on this device.";
        case "NotReadableError":
        case "AbortError":
            return "Your camera is busy in another app. Close it, then try again.";
        default:
            return "Your camera couldn't be opened. Try again.";
    }
}

/** The centred square of a width x height frame: { x, y, size }. */
export function getSquareCrop(width, height) {
    const size = Math.min(width, height);

    return {
        x: Math.round((width - size) / 2),
        y: Math.round((height - size) / 2),
        size
    };
}
