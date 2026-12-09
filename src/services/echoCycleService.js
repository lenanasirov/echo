import api from "./api";

/**
 * Convert a backend cycle object into the frontend cycle format.
 */
function mapCycleFromApi(cycle) {
    return {
        id: cycle.id,
        startedAt: cycle.started_at,
        endsAt: cycle.ends_at,
        previousCycleId: cycle.previous_cycle_id
    };
}

/**
 * The current Echo cycle. The server creates and rotates cycles; the
 * browser only reads them.
 */
export async function getCurrentEchoCycle() {
    const response = await api.get("/echo-cycles/current");

    return mapCycleFromApi(response.data.data);
}
