import api from "./api";

/**
 * Every year the signed-in user has memories in, newest first, with when
 * its recap is released and whether the Feed shows it.
 */
export async function listMyRecaps() {
    const response = await api.get("/users/me/recaps");

    return response.data.data;
}

/** The signed-in user's Sound Journey for one calendar year. */
export async function getMyRecap(year) {
    const response = await api.get("/users/me/recap", {
        params: { year }
    });

    return response.data.data;
}
