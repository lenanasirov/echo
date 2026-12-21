import { useState } from "react";

import { useAuth } from "./useAuth";
import { getCurrentPosition } from "../utils/geolocation";

/** How exact the place on a new Echo is: not added, the city, or the neighborhood. */
export const PLACE_LEVELS = ["off", "city", "neighborhood"];

/** Each level's name, and an example of what an Echo shows with it. */
export const PLACE_LEVEL_INFO = {
    off: { label: "Off", example: "Not added to new Echoes" },
    city: { label: "City", example: "Like “Tel Aviv, Israel”" },
    neighborhood: { label: "Neighborhood", example: "Like “Ramat Aviv, Tel Aviv”" }
};

/**
 * The user's default for the place on new Echoes (`level`: "off", "city"
 * or "neighborhood"; each Echo can change it), and changing it. Turning it
 * on first asks the browser for the location, so it's only on when Echo
 * can actually use it. `setLevel` resolves to { success, message };
 * `error` keeps that message until the next try.
 */
function useLocationSharing() {
    const { user, updateProfile } = useAuth();
    const [isPending, setIsPending] = useState(false);
    const [error, setError] = useState("");

    const level = !user?.shareLocation ? "off" : user.shareNeighbourhood ? "neighborhood" : "city";

    const setLevel = async (next) => {
        setIsPending(true);
        setError("");

        try {
            if (level === "off" && next !== "off") {
                await getCurrentPosition();
            }

            const result = await updateProfile({
                shareLocation: next !== "off",
                shareNeighbourhood: next === "neighborhood"
            });

            if (!result.success) {
                setError(result.message);
            }

            return result;
        } catch (locationError) {
            setError(locationError.message);
            return { success: false, message: locationError.message };
        } finally {
            setIsPending(false);
        }
    };

    return { level, isPending, error, setLevel };
}

export default useLocationSharing;
