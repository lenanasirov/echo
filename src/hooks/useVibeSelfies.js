import { useCallback } from "react";
import { useDispatch } from "react-redux";

import { useAuth } from "./useAuth";
import { vibeSelfieChanged } from "../store/slices/memoriesSlice";

/**
 * Your vibe selfies ({ [vibe]: photo URL }) and `changeSelfie(vibe, photo)`,
 * which saves a selfie (or removes it, with photo null) and updates your
 * faces on the Echoes already shown. Returns { success, message }.
 */
export function useVibeSelfies() {
    const dispatch = useDispatch();
    const { user, vibeSelfies, changeVibeSelfie } = useAuth();
    const userId = user?.id ?? null;

    const changeSelfie = useCallback(async (vibe, photo) => {
        const result = await changeVibeSelfie(vibe, photo);

        if (result.success && userId !== null) {
            dispatch(vibeSelfieChanged({ userId, vibe, selfieUrl: result.selfieUrl }));
        }

        return result;
    }, [changeVibeSelfie, dispatch, userId]);

    return { selfies: vibeSelfies ?? {}, changeSelfie };
}
