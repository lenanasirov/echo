import { useEffect, useState } from "react";

import { INSTAX_SIZES, getInstaxImage, peekInstaxImage } from "../utils/instax/processImage";

/**
 * The address of a photo's Instax copy, made in the browser (see
 * src/utils/instax): null while it's being made, then the copy. If the
 * copy can't be made, the original photo is used, so a photo always shows.
 * `maxSize` is the copy's long edge in pixels. With `enabled` false
 * nothing is made yet (a photo still far off screen).
 */
function useInstaxImage(url, maxSize = INSTAX_SIZES.print, enabled = true) {
    const [made, setMade] = useState({ key: null, src: null });
    const key = url ? `${maxSize}|${url}` : null;

    useEffect(() => {
        if (!url || !enabled) {
            return undefined;
        }

        let active = true;

        getInstaxImage(url, maxSize).then(
            (src) => active && setMade({ key: `${maxSize}|${url}`, src }),
            () => active && setMade({ key: `${maxSize}|${url}`, src: url })
        );

        return () => {
            active = false;
        };
    }, [url, maxSize, enabled]);

    if (!url) {
        return null;
    }

    return made.key === key ? made.src : peekInstaxImage(url, maxSize);
}

export default useInstaxImage;
