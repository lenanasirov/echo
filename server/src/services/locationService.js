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
 * How exact a place's name is. "city": the position rounded to about a
 * kilometre, named at the city's level ("Ashdod, Israel"). "neighborhood",
 * when the user chooses it: rounded to about 100 metres, named down to the
 * neighborhood ("Rova 2, Ashdod"). The exact spot never leaves the server.
 */
export const DETAILS = {
    city: { decimals: 2, zoom: "10" },
    neighborhood: { decimals: 3, zoom: "14" }
};

/** The detail asked for: "city" or "neighborhood". 400 for anything else. */
export function parseDetail(value) {
    if (value === undefined || value === "") {
        return "city";
    }

    if (!DETAILS[value]) {
        throw createStatusError("Ask for a city or a neighborhood.", 400, "invalid_detail");
    }

    return value;
}

const detailOf = (detail) => (DETAILS[detail] ? detail : "city");

/** Rounded to `decimals` places (two: about a kilometre). */
export function roundCoordinate(value, decimals = DETAILS.city.decimals) {
    const scale = 10 ** decimals;
    return Math.round(value * scale) / scale;
}

/**
 * Latitude and longitude from a request, checked, and rounded for the
 * `detail` asked for. 400 when they aren't a position.
 */
export function parseCoordinates(latitude, longitude, detail = "city") {
    const lat = Number(latitude);
    const lon = Number(longitude);

    if (latitude === undefined || longitude === undefined || latitude === "" || longitude === ""
        || !Number.isFinite(lat) || !Number.isFinite(lon)
        || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
        throw createStatusError("Send a latitude and a longitude.", 400, "invalid_coordinates");
    }

    const { decimals } = DETAILS[detailOf(detail)];
    return { latitude: roundCoordinate(lat, decimals), longitude: roundCoordinate(lon, decimals) };
}

/** A language tag such as "he" or "en-US", or "en" for anything else. */
export function parseLanguage(value) {
    return typeof value === "string" && /^[a-z]{2,3}(-[a-z0-9]{2,8})?$/i.test(value) ? value : "en";
}

/**
 * "Town, Country" from a lookup's address: the city, town or village (or
 * the nearest bigger area out in the open), then the country. With the
 * "neighborhood" detail, "Neighborhood, Town" where the address has one.
 * Null when there's neither town nor country, as at sea.
 */
export function formatPlace(address, detail = "city") {
    if (!address) {
        return null;
    }

    const town = address.city || address.town || address.village || address.municipality
        || address.hamlet || address.suburb || address.county || address.state;

    if (detailOf(detail) === "neighborhood") {
        const area = address.neighbourhood || address.quarter || address.suburb
            || address.city_district || address.residential;

        if (area && town && area !== town) {
            return `${area}, ${town}`;
        }
    }

    return [town, address.country].filter(Boolean).join(", ") || null;
}

/**
 * Finds the place's name for a phone's location: { place, city }, the name
 * at the detail asked for and at the city's level (the same for "city";
 * either can be null). Answers are kept (by rounded position, language and
 * detail), and lookups wait their turn so there's never more than one a
 * second.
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

    const lookUp = async ({ latitude, longitude, language, detail }) => {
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
            zoom: DETAILS[detail].zoom,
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

        // The city's name too: a neighborhood can be made less exact
        // without asking again.
        const body = await response.json();
        return {
            place: formatPlace(body?.address, detail),
            city: formatPlace(body?.address, "city")
        };
    };

    return {
        async findPlace({ latitude, longitude, language = "en", detail = "city" }) {
            detail = detailOf(detail);
            const key = `${latitude},${longitude},${language},${detail}`;

            if (cache.has(key)) {
                return cache.get(key);
            }

            // One lookup at a time; a failed one doesn't hold up the next.
            const result = queue.then(() => lookUp({ latitude, longitude, language, detail }));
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
