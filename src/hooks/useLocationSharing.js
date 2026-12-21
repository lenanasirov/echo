import { useState } from "react";

import { useAuth } from "./useAuth";
import { getCurrentPosition } from "../utils/geolocation";

/**
 * The user's location sharing setting, and turning it on or off. Turning
 * it on first asks the browser for the location, so it's only on when
 * Echo can actually use it. `setSharing` resolves to { success, message };
 * `error` keeps that message until the next try.
 */
function useLocationSharing() {
    const { user, updateProfile } = useAuth();
    const [isPending, setIsPending] = useState(false);
    const [error, setError] = useState("");

    const setSharing = async (on) => {
        setIsPending(true);
        setError("");

        try {
            if (on) {
                await getCurrentPosition();
            }

            const result = await updateProfile({ shareLocation: on });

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

    return {
        isOn: Boolean(user?.shareLocation),
        isPending,
        error,
        setSharing
    };
}

export default useLocationSharing;
