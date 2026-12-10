import api from "./api";

/**
 * The signed-in user's own statistics, calculated by the server.
 * `year` limits them to one year; null means all time.
 */
export async function getMyStats(year = null) {
    const response = await api.get("/users/me/stats", {
        params: year === null ? {} : { year }
    });

    return response.data.data;
}
