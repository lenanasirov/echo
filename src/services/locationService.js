import api from "./api";

/**
 * The name of the place at a position, in English like the rest of Echo:
 * { place, city }. `place` is at the `detail` asked for ("city", like
 * "Ashdod, Israel", or "neighborhood", like "Rova 2, Ashdod"), `city` at
 * the city's level; either is null where there's nothing to name. The
 * server rounds the position (about a kilometre for a city, 100 metres
 * for a neighborhood) and saves nothing.
 */
export async function findPlace({ latitude, longitude }, detail = "city") {
    const response = await api.get("/location/place", {
        params: {
            lat: latitude,
            lon: longitude,
            detail,
            lang: "en"
        }
    });

    const { place = null, city = null } = response.data.data;
    return { place, city };
}
