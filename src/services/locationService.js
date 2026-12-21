import api from "./api";

/**
 * The name of the place at a position ("Ashdod, Israel"), or null when
 * there's no place to name. In English, like the rest of Echo. The server rounds
 * the position to about a kilometre and saves nothing.
 */
export async function findPlace({ latitude, longitude }) {
    const response = await api.get("/location/place", {
        params: {
            lat: latitude,
            lon: longitude,
            lang: "en"
        }
    });

    return response.data.data.place ?? null;
}
