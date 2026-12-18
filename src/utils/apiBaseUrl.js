// Where the app sends API requests.
//
// On this computer the app uses the configured API address (VITE_API_URL),
// which points at 127.0.0.1:5000 in development. A phone on the same Wi-Fi
// (npm run dev:phone) can't reach 127.0.0.1 on this computer, so when the
// page comes from another address and the API is configured on this
// computer, requests go to /api on the page's own address instead; the
// Vite dev server passes them on to the API. A deployed API address is
// always used as it is.

const DEFAULT_API_URL = "http://localhost:5000/api";
const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);

export function isLoopbackHost(hostname) {
    return LOOPBACK_HOSTS.has(String(hostname ?? "").toLowerCase());
}

export function getApiBaseUrl(pageHostname, configuredUrl) {
    const apiUrl = configuredUrl || DEFAULT_API_URL;

    let apiHostname;

    try {
        apiHostname = new URL(apiUrl).hostname;
    } catch {
        // A relative address such as "/api" already follows the page.
        return apiUrl;
    }

    if (isLoopbackHost(apiHostname) && pageHostname && !isLoopbackHost(pageHostname)) {
        return "/api";
    }

    return apiUrl;
}
