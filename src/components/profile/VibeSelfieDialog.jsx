import { useEffect, useRef, useState } from "react";

import ModalDialog from "../common/ModalDialog";
import SelfieCamera from "../common/SelfieCamera";
import PhotoCropDialog from "./PhotoCropDialog";
import { useVibeSelfies } from "../../hooks/useVibeSelfies";
import { getVibe } from "../../utils/vibes";

const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
// Photos are cropped and shrunk before upload, so larger originals are fine.
const MAX_PHOTO_BYTES = 20 * 1024 * 1024;

const secondaryClass = "rounded-full border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-medium text-zinc-200 transition hover:border-white/20 hover:text-white disabled:cursor-not-allowed disabled:opacity-50";
const primaryClass = "rounded-full bg-linear-to-r from-purple-500 to-pink-500 px-4 py-2.5 text-sm font-medium text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50";
const linkClass = "text-sm font-medium text-purple-300 underline-offset-4 transition hover:text-purple-200 hover:underline disabled:opacity-50";

/**
 * Take, choose, replace or remove your selfie for one regular vibe: you
 * making that emoji's face. Opens on the saved selfie when there is one, else on
 * the camera. A chosen photo is framed first. `onDone(message)` closes it,
 * with a message to announce when something changed.
 */
function VibeSelfieDialog({ vibeId, onDone }) {
    const vibe = getVibe(vibeId);
    const { selfies, changeSelfie } = useVibeSelfies();
    const savedUrl = selfies[vibeId] ?? null;
    const fileInputRef = useRef(null);

    // "saved" (the current selfie), "camera", "taken" (a new photo to
    // check), or "crop" (framing a chosen photo).
    const [step, setStep] = useState(savedUrl ? "saved" : "camera");
    const [taken, setTaken] = useState(null);
    const [chosenUrl, setChosenUrl] = useState(null);
    const [isBusy, setIsBusy] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => () => {
        if (taken) {
            URL.revokeObjectURL(taken.url);
        }
    }, [taken]);

    useEffect(() => () => {
        if (chosenUrl) {
            URL.revokeObjectURL(chosenUrl);
        }
    }, [chosenUrl]);

    if (!vibe || vibe.extra) {
        return null;
    }


    const save = async (photo) => {
        setIsBusy(true);
        setError("");

        const result = await changeSelfie(vibe.id, photo);

        if (result.success) {
            onDone(`Your ${vibe.emoji} selfie is saved.`);
        } else {
            setIsBusy(false);
            setError(result.message);
        }

        return result;
    };

    const remove = async () => {
        setIsBusy(true);
        setError("");

        const result = await changeSelfie(vibe.id, null);

        if (result.success) {
            onDone(`Your ${vibe.emoji} selfie is removed. Your profile photo shows instead.`);
        } else {
            setIsBusy(false);
            setError(result.message);
        }
    };

    const onFileChosen = (event) => {
        const file = event.target.files?.[0];
        event.target.value = "";

        if (!file) {
            return;
        }

        if (!PHOTO_TYPES.includes(file.type)) {
            setError("Choose a JPEG, PNG or WebP photo.");
            return;
        }

        if (file.size > MAX_PHOTO_BYTES) {
            setError("That photo is too large. Choose one under 20 MB.");
            return;
        }

        setError("");
        setChosenUrl(URL.createObjectURL(file));
        setStep("crop");
    };

    const chooseButton = (
        <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isBusy}
            className={linkClass}
        >
            Choose a photo instead
        </button>
    );

    const fileInput = (
        <input
            ref={fileInputRef}
            type="file"
            accept={PHOTO_TYPES.join(",")}
            onChange={onFileChosen}
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
        />
    );

    if (step === "crop" && chosenUrl) {
        return (
            <>
                {fileInput}
                <PhotoCropDialog
                    imageUrl={chosenUrl}
                    title={`Frame your ${vibe.emoji} selfie`}
                    onCancel={() => {
                        setChosenUrl(null);
                        setStep(savedUrl ? "saved" : "camera");
                    }}
                    onSave={(photo) => save(photo)}
                />
            </>
        );
    }

    return (
        <ModalDialog
            title={`Your ${vibe.emoji} selfie`}
            description={`Make this face and take a selfie. Friends see it when you react with ${vibe.emoji}.`}
            busy={isBusy}
            onClose={() => onDone("")}
        >
            {fileInput}

            {step === "saved" && savedUrl && (
                <>
                    <img
                        src={savedUrl}
                        alt={`Your ${vibe.label} selfie`}
                        className="mx-auto mt-5 aspect-square w-full max-w-48 rounded-full object-cover"
                        style={{ boxShadow: `0 0 0 3px ${vibe.color}` }}
                    />

                    <div className="mt-6 grid grid-cols-2 gap-3">
                        <button type="button" onClick={() => setStep("camera")} disabled={isBusy} className={secondaryClass}>
                            Take a new one
                        </button>
                        <button type="button" onClick={() => fileInputRef.current?.click()} disabled={isBusy} className={secondaryClass}>
                            Choose a photo
                        </button>
                    </div>

                    <button
                        type="button"
                        onClick={remove}
                        disabled={isBusy}
                        className="mt-4 text-sm font-medium text-red-300 transition hover:text-red-200 disabled:opacity-50"
                    >
                        {isBusy ? "Removing..." : "Remove this selfie"}
                    </button>
                </>
            )}

            {step === "camera" && (
                <>
                    <SelfieCamera
                        captureLabel="Take selfie"
                        onCapture={(blob) => {
                            setTaken({ blob, url: URL.createObjectURL(blob) });
                            setStep("taken");
                        }}
                    />
                    <div className="mt-3 flex flex-col items-center gap-2">
                        {chooseButton}
                        {savedUrl && (
                            <button type="button" onClick={() => setStep("saved")} className="text-sm text-zinc-400 transition hover:text-white">
                                Keep my current one
                            </button>
                        )}
                    </div>
                </>
            )}

            {step === "taken" && taken && (
                <>
                    <img
                        src={taken.url}
                        alt={`Your new ${vibe.label} selfie`}
                        className="mx-auto mt-5 aspect-square w-full max-w-48 rounded-full object-cover"
                        style={{ boxShadow: `0 0 0 3px ${vibe.color}` }}
                    />

                    <div className="mt-6 grid grid-cols-2 gap-3">
                        <button
                            type="button"
                            onClick={() => {
                                setTaken(null);
                                setStep("camera");
                            }}
                            disabled={isBusy}
                            className={secondaryClass}
                        >
                            Retake
                        </button>
                        <button type="button" onClick={() => save(taken.blob)} disabled={isBusy} className={primaryClass}>
                            {isBusy ? "Saving..." : "Save"}
                        </button>
                    </div>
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

export default VibeSelfieDialog;
