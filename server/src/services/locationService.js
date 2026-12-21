import { createStatusError } from "./profileRules.js";

// OpenStreetMap's place lookup. Its rules: name the app in the User-Agent,
// at most one request a second, and keep answers rather than asking again.
// https://operations.osmfoundation.org/policies/nominatim/
export const LOOKUP_URL = "https://nominatim.openstreetmap.org/reverse";
export const MIN_GAP_MS = 1000;
export const CACHE_SIZE = 500;
const TIMEOUT_MS = 8000;
const DEFAULT_USER_AGENT = "Echo/1.0 (photo and song sharing app)";

/**
 * Rounded to two decimals, about a kilometre: enough for a town's name,
 * and the exact spot never leaves the server.
 */
export function roundCoordinate(value) {
    return Math.round(value * 100) / 100;
}

/** Latitude and longitude from a request, checked. 400 when they aren't. */
export function parseCoordinates(latitude, longitude) {
    const lat = Number(latitude);
    const lon = Number(longitude);

    if (latitude === undefined || longitude === undefined || latitude === "" || longitude === ""
        || !Number.isFinite(lat) || !Number.isFinite(lon)
        || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
        throw createStatusError("Send a latitude and a longitude.", 400, "invalid_coordinates");
    }

    return { latitude: roundCoordinate(lat), longitude: roundCoordinate(lon) };
}

/** A language tag such as "he" or "en-US", or "en" for anything else. */
export function parseLanguage(value) {
    return typeof value === "string" && /^[a-z]{2,3}(-[a-z0-9]{2,8})?$/i.test(value) ? value : "en";
}

/**
 * "Town, Country" from a lookup's address: the city, town or village (or
 * the nearest bigger area out in the open), then the country. Null when
 * there's neither, as at sea.
 */
export function formatPlace(address) {
    if (!address) {
        return null;
    }

    const town = address.city || address.town || address.village || address.municipality
        || address.hamlet || address.suburb || address.county || address.state;

    return [town, address.country].filter(Boolean).join(", ") || null;
}

/**
 * Finds the place's name for a phone's location. Answers are kept (by
 * rounded position and language), and lookups wait their turn so there's
 * never more than one a second.
 */
export function createLocationService({
    fetchImpl = (...args) => fetch(...args),
    userAgent = process.env.LOCATION_USER_AGENT || DEFAULT_USER_AGENT,
    now = () => Date.now(),
    wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
} = {}) {
    const cache = new Map();
    let queue = Promise.resolve();
    let lastLookupAt = -Infinity;

    const lookUp = async ({ latitude, longitude, language }) => {
        const gap = lastLookupAt + MIN_GAP_MS - now();

        if (gap > 0) {
            await wait(gap);
        }

        lastLookupAt = now();

        const url = new URL(LOOKUP_URL);
        url.search = new URLSearchParams({
            format: "jsonv2",
            lat: String(latitude),
            lon: String(longitude),
            zoom: "10",
            addressdetails: "1",
            "accept-language": language
        }).toString();

        let response;

        try {
            response = await fetchImpl(url, {
                headers: { "User-Agent": userAgent, Accept: "application/json" },
                signal: AbortSignal.timeout(TIMEOUT_MS)
            });
        } catch {
            throw createStatusError("Couldn't find the place right now.", 502, "location_lookup_failed");
        }

        if (!response.ok) {
            throw createStatusError("Couldn't find the place right now.", 502, "location_lookup_failed");
        }

        const body = await response.json();
        return formatPlace(body?.address);
    };

    return {
        async findPlace({ latitude, longitude, language = "en" }) {
            const key = `${latitude},${longitude},${language}`;

            if (cache.has(key)) {
                return cache.get(key);
            }

            // One lookup at a time; a failed one doesn't hold up the next.
            const result = queue.then(() => lookUp({ latitude, longitude, language }));
            queue = result.catch(() => {});
            const place = await result;

            cache.set(key, place);
            if (cache.size > CACHE_SIZE) {
                cache.delete(cache.keys().next().value);
            }

            return place;
        }
    };
}
