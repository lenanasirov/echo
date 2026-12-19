// A caption is handwritten on the Echo's print, so it has to be short.
export const CAPTION_MAX = 40;

/**
 * The caption to write on the Echo's print, or null when there's no
 * caption, or an older caption too long to fit (that one is shown under
 * the print instead).
 */
export function getPrintCaption(caption) {
    const text = typeof caption === "string" ? caption.trim() : "";

    if (!text || text.length > CAPTION_MAX || text.includes("\n")) {
        return null;
    }

    return text;
}
