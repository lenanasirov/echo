import { useEffect, useId, useState } from "react";
import { useDispatch } from "react-redux";

import ModalDialog from "../common/ModalDialog";
import SelfieCamera from "../common/SelfieCamera";
import { setMemoryVibe } from "../../store/slices/memoriesSlice";
import { EXTRA_VIBES, getVibe } from "../../utils/vibes";

/** A vibe colour at some opacity, for tints. */
const tint = (color, alpha) => `${color}${Math.round(alpha * 255).toString(16).padStart(2, "0")}`;

/**
 * Snap a reaction (an in-the-moment reaction): a selfie of your reaction,
 * taken right now with the front camera (no gallery), and one of the 16
 * extra vibes. The photo belongs to this reaction only. `onDone(message)`
 * closes it, with a message to announce when the reaction was sent.
 */
function SnapReactionDialog({ memory, onDone }) {
    const dispatch = useDispatch();
    const groupName = useId();
    const [taken, setTaken] = useState(null);
    const currentExtra = getVibe(memory.viewerVibe)?.extra ? memory.viewerVibe : null;
    const [vibeId, setVibeId] = useState(currentExtra);
    const [isSending, setIsSending] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => () => {
        if (taken) {
            URL.revokeObjectURL(taken.url);
        }
    }, [taken]);

    const picked = getVibe(vibeId);

    const send = async () => {
        if (!taken || !picked || isSending) {
            return;
        }

        setIsSending(true);
        setError("");

        try {
            await dispatch(setMemoryVibe({ memoryId: memory.id, vibe: picked.id, photo: taken.blob })).unwrap();
            onDone(`Snapped a ${picked.label} reaction.`);
        } catch (sendError) {
            setIsSending(false);

            if (sendError?.name !== "ConditionError") {
                setError(typeof sendError === "string" && sendError ? sendError : "Couldn't send your reaction.");
            }
        }
    };

    return (
        <ModalDialog
            title="Snap a reaction"
            description={taken
                ? "Now pick the emoji that matches."
                : "Take a selfie of your reaction right now. It's only used on this Echo."}
            busy={isSending}
            onClose={() => onDone("")}
        >
            {!taken && (
                <SelfieCamera
                    captureLabel="Take selfie"
                    unavailablePrefix="Snapping a reaction needs your camera."
                    onCapture={(blob) => setTaken({ blob, url: URL.createObjectURL(blob) })}
                />
            )}

            {taken && (
                <>
                    <div className="mt-5 flex items-center justify-center gap-4">
                        <img
                            src={taken.url}
                            alt="Your selfie"
                            className="h-24 w-24 rounded-full object-cover"
                            style={{ boxShadow: `0 0 0 3px ${picked?.color ?? "rgba(255,255,255,0.2)"}` }}
                        />
                        <button
                            type="button"
                            onClick={() => setTaken(null)}
                            disabled={isSending}
                            className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-medium text-zinc-200 transition hover:border-white/20 hover:text-white disabled:opacity-50"
                        >
                            Retake
                        </button>
                    </div>

                    <fieldset className="mt-5">
                        <legend className="sr-only">Pick the emoji that matches</legend>

                        <div className="grid grid-cols-4 gap-1">
                            {EXTRA_VIBES.map((vibe) => {
                                const isPicked = vibe.id === vibeId;

                                return (
                                    <label key={vibe.id} title={vibe.label} className="block min-w-0 cursor-pointer">
                                        <input
                                            type="radio"
                                            name={groupName}
                                            value={vibe.id}
                                            checked={isPicked}
                                            onChange={() => setVibeId(vibe.id)}
                                            disabled={isSending}
                                            className="peer sr-only"
                                        />
                                        <span className="flex min-w-0 items-center justify-center rounded-2xl py-1.5 transition hover:bg-white/5 peer-focus-visible:ring-2 peer-focus-visible:ring-purple-400">
                                            <span
                                                aria-hidden="true"
                                                className="flex h-12 w-12 items-center justify-center rounded-full text-[1.7rem] leading-none"
                                                style={{
                                                    backgroundColor: tint(vibe.color, isPicked ? 0.4 : 0.14),
                                                    boxShadow: isPicked ? `0 0 0 2px ${vibe.color}` : "none"
                                                }}
                                            >
                                                {vibe.emoji}
                                            </span>
                                            <span className="sr-only">{vibe.label}</span>
                                        </span>
                                    </label>
                                );
                            })}
                        </div>
                    </fieldset>

                    <button
                        type="button"
                        onClick={send}
                        disabled={!picked || isSending}
                        className="mt-5 w-full rounded-full bg-linear-to-r from-purple-500 to-pink-500 px-4 py-2.5 text-sm font-medium text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {isSending
                            ? "Sending..."
                            : picked ? <>Send <span aria-hidden="true">{picked.emoji}</span><span className="sr-only">{picked.label}</span></> : "Pick an emoji to send"}
                    </button>
                </>
            )}

            {error && (
                <p role="alert" className="mt-4 text-sm text-red-400">
                    {error}
                </p>
            )}
        </ModalDialog>
    );
}

export default SnapReactionDialog;
