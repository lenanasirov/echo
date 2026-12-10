import api from "./api";

/** The signed-in user's Sound Journey for one calendar year. */
export async function getMyRecap(year) {
    const response = await api.get("/users/me/recap", {
        params: { year }
    });

    return response.data.data;
}
