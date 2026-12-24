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

/**
 * Saves the signed-in user's Sound Journey for `year` as a private
 * playlist on their Spotify: { name, url, songCount }.
 */
export async function saveRecapPlaylist(year) {
    const response = await api.post("/spotify/playlists/recap", { year: Number(year) });

    return response.data.data;
}

/**
 * On This Day: the signed-in user's own Echo from `date` ("YYYY-MM-DD",
 * their today) in an earlier year or month, { memory, yearsAgo,
 * monthsAgo }, or null.
 */
export async function getOnThisDay(date, timeZone) {
    const response = await api.get("/users/me/on-this-day", {
        params: timeZone ? { date, timeZone } : { date }
    });

    return response.data.data;
}
