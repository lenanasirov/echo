import { describeVibeLead } from "../../utils/vibes";

/**
 * An Echo's vibe total with its leading vibe's emoji, e.g. "⚡ 5", for
 * compact places such as your own Echo and the profile grid.
 */
function VibeCount({ memory, className = "" }) {
    const count = Number(memory?.vibeCount ?? 0);
    const lead = describeVibeLead(memory?.vibeCounts);

    return (
        <span className={`inline-flex items-center gap-1.5 text-sm ${className}`}>
            <span aria-hidden="true" className={`leading-none ${lead ? "" : "opacity-50 grayscale"}`}>
                {lead?.emoji ?? "🥰"}
            </span>
            {count}
            <span className="sr-only">{count === 1 ? "vibe" : "vibes"}</span>
        </span>
    );
}

export default VibeCount;
