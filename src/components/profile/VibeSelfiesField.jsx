import { useRef, useState } from "react";
import { FiCamera } from "react-icons/fi";

import VibeSelfieDialog from "./VibeSelfieDialog";
import { useVibeSelfies } from "../../hooks/useVibeSelfies";
import { VIBES } from "../../utils/vibes";

/** A vibe colour at some opacity, for tints. */
const tint = (color, alpha) => `${color}${Math.round(alpha * 255).toString(16).padStart(2, "0")}`;

/**
 * Vibe selfies, in Edit Profile: your selfie for each of the 8 regular vibes.
 * Each opens a dialog to take, choose, replace or remove it; changes are
 * saved straight away, like the profile photo.
 */
function VibeSelfiesField() {
    const { selfies } = useVibeSelfies();
    const buttonRefs = useRef({});
    const [openVibe, setOpenVibe] = useState(null);
    const [message, setMessage] = useState("");

    const savedCount = VIBES.filter((vibe) => selfies[vibe.id]).length;

    return (
        <>
            <ul className="mt-4 grid grid-cols-4 gap-2 sm:gap-3">
                {VIBES.map((vibe) => {
                    const selfieUrl = selfies[vibe.id];

                    return (
                        <li key={vibe.id} className="min-w-0">
                            <button
                                ref={(element) => { buttonRefs.current[vibe.id] = element; }}
                                type="button"
                                onClick={() => {
                                    setMessage("");
                                    setOpenVibe(vibe.id);
                                }}
                                aria-label={`${selfieUrl ? "Change" : "Take"} your ${vibe.label} selfie`}
                                title={vibe.label}
                                className="group flex w-full min-w-0 flex-col items-center rounded-2xl px-1 py-3 text-zinc-300 transition hover:bg-white/5 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-500/60"
                            >
                                <span
                                    aria-hidden="true"
                                    className="relative flex h-14 w-14 items-center justify-center rounded-full text-3xl leading-none sm:h-16 sm:w-16 sm:text-4xl"
                                    style={{
                                        backgroundColor: tint(vibe.color, 0.16),
                                        boxShadow: selfieUrl ? `0 0 0 2px ${vibe.color}` : `inset 0 0 0 1.5px ${tint(vibe.color, 0.45)}`
                                    }}
                                >
                                    {selfieUrl ? (
                                        <img src={selfieUrl} alt="" draggable="false" className="h-full w-full rounded-full object-cover" />
                                    ) : (
                                        <span className="opacity-80">{vibe.emoji}</span>
                                    )}
                                    <span className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full border-2 border-[#15151D] bg-zinc-800 text-[11px] text-zinc-200 transition group-hover:bg-purple-500 group-hover:text-white">
                                        {selfieUrl ? vibe.emoji : <FiCamera />}
                                    </span>
                                </span>
                            </button>
                        </li>
                    );
                })}
            </ul>

            <p role="status" className="mt-3 min-h-5 text-sm text-zinc-500">
                {message || `${savedCount} of ${VIBES.length} saved. Without one, your profile photo shows.`}
            </p>

            {openVibe && (
                <VibeSelfieDialog
                    vibeId={openVibe}
                    onDone={(doneMessage) => {
                        const vibeId = openVibe;
                        setOpenVibe(null);
                        setMessage(doneMessage);
                        buttonRefs.current[vibeId]?.focus();
                    }}
                />
            )}
        </>
    );
}

export default VibeSelfiesField;
