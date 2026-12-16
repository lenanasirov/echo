import { useEffect, useRef, useState } from "react";
import { FiCameraOff } from "react-icons/fi";

import { describeCameraError, getCameraUnavailableReason, getSquareCrop } from "../../utils/camera";

// The saved selfie's size; the server crops it to 512 around the face.
const OUTPUT = 720;

function stopStream(stream) {
    stream?.getTracks().forEach((track) => track.stop());
}

/**
 * A live view of the front camera (the webcam on a computer) in a square,
 * mirrored like a mirror, with a shutter button. `onCapture(blob)` gets
 * the square photo as a JPEG, as it looked on screen. The camera stops
 * when this is removed. Without a camera, it explains why, with
 * `unavailableAction` (for example "Choose a photo instead") underneath.
 */
function SelfieCamera({ onCapture, captureLabel = "Take photo", unavailablePrefix = "", unavailableAction = null }) {
    const videoRef = useRef(null);
    const [unsupported] = useState(() => getCameraUnavailableReason());
    const [attempt, setAttempt] = useState(0);
    const [error, setError] = useState("");
    const [isReady, setIsReady] = useState(false);
    const [isCapturing, setIsCapturing] = useState(false);

    useEffect(() => {
        if (unsupported) {
            return undefined;
        }

        let cancelled = false;
        let stream = null;

        navigator.mediaDevices
            .getUserMedia({
                video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 1280 } },
                audio: false
            })
            .then((opened) => {
                if (cancelled) {
                    stopStream(opened);
                    return;
                }

                stream = opened;

                if (videoRef.current) {
                    videoRef.current.srcObject = opened;
                    videoRef.current.play().catch(() => {});
                }
            })
            .catch((cameraError) => {
                if (!cancelled) {
                    setError(describeCameraError(cameraError));
                }
            });

        return () => {
            cancelled = true;
            stopStream(stream);
        };
    }, [unsupported, attempt]);

    const retry = () => {
        setError("");
        setIsReady(false);
        setAttempt((count) => count + 1);
    };

    const capture = async () => {
        const video = videoRef.current;

        if (!video || !isReady || isCapturing) {
            return;
        }

        setIsCapturing(true);

        try {
            const { x, y, size } = getSquareCrop(video.videoWidth, video.videoHeight);
            const canvas = document.createElement("canvas");
            canvas.width = OUTPUT;
            canvas.height = OUTPUT;

            const context = canvas.getContext("2d");
            context.imageSmoothingQuality = "high";
            // Mirrored, as the preview shows it.
            context.translate(OUTPUT, 0);
            context.scale(-1, 1);
            context.drawImage(video, x, y, size, size, 0, 0, OUTPUT, OUTPUT);

            const blob = await new Promise((resolve, reject) => {
                canvas.toBlob(
                    (result) => (result ? resolve(result) : reject(new Error("Couldn't take the photo."))),
                    "image/jpeg",
                    0.9
                );
            });

            onCapture(blob);
        } catch (captureError) {
            console.error("Failed to take a selfie:", captureError);
            setError("Couldn't take the photo. Try again.");
            setIsCapturing(false);
        }
    };

    const problem = unsupported || error;

    if (problem) {
        return (
            <div className="mt-5">
                <div className="mx-auto flex aspect-square w-full max-w-64 flex-col items-center justify-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-5 text-sm text-zinc-300">
                    <FiCameraOff aria-hidden="true" className="text-3xl text-zinc-500" />
                    <p role="alert">
                        {unavailablePrefix && <span className="block font-medium text-white">{unavailablePrefix}</span>}
                        {problem}
                    </p>
                </div>

                <div className="mt-5 flex flex-col items-center gap-3">
                    {!unsupported && (
                        <button
                            type="button"
                            onClick={retry}
                            className="rounded-full border border-white/10 bg-white/5 px-5 py-2.5 text-sm font-medium text-zinc-200 transition hover:border-white/20 hover:text-white"
                        >
                            Try again
                        </button>
                    )}
                    {unavailableAction}
                </div>
            </div>
        );
    }

    return (
        <div className="mt-5">
            <div className="relative mx-auto aspect-square w-full max-w-64 overflow-hidden rounded-2xl bg-black">
                <video
                    ref={videoRef}
                    muted
                    playsInline
                    autoPlay
                    aria-label="Your camera"
                    onLoadedMetadata={() => setIsReady(true)}
                    className="h-full w-full -scale-x-100 object-cover"
                />

                {!isReady && (
                    <p className="absolute inset-0 flex items-center justify-center p-4 text-sm text-zinc-400">
                        Opening your camera...
                    </p>
                )}
            </div>

            <button
                type="button"
                onClick={capture}
                disabled={!isReady || isCapturing}
                className="mt-5 inline-flex items-center gap-3 rounded-full bg-white py-2 pl-2 pr-5 text-sm font-semibold text-black transition hover:bg-zinc-200 focus:outline-none focus-visible:ring-4 focus-visible:ring-purple-500/60 disabled:cursor-not-allowed disabled:opacity-50"
            >
                <span aria-hidden="true" className="h-8 w-8 rounded-full border-4 border-black/80 bg-white" />
                {captureLabel}
            </button>
        </div>
    );
}

export default SelfieCamera;
