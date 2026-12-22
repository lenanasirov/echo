import { useCallback, useEffect, useRef, useState } from "react";
import { FiCameraOff, FiImage, FiRefreshCw, FiRotateCcw, FiX } from "react-icons/fi";

import { describeCameraError, fitWithin, getCameraUnavailableReason, getCenteredCrop } from "../../utils/camera";
import { ECHO_IMAGE_TYPES, getEchoImageError } from "../../utils/echoImage";
import EchoPhoto from "../memory/EchoPhoto";
import StepProgress from "./StepProgress";
import { getFromStorage, saveToStorage } from "../../utils/storage";

// Echo photos are 3:4, as the camera shows them. The main photo is saved
// at most 1440 tall, the selfie at most 960.
const ASPECT = 3 / 4;
const MAX_SIDE = { main: 1440, selfie: 960 };
// After the first photo, the other camera counts down from this many
// seconds, so you can see what it will take (or tap to take it sooner).
const COUNTDOWN = 3;

const OTHER = { environment: "user", user: "environment" };

function stopStream(stream) {
    stream?.getTracks().forEach((track) => track.stop());
}

function readAsDataUrl(blob) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
    });
}

/** The video's centred 3:4 part as a JPEG data URL, mirrored if asked. */
function grabFrame(video, { mirrored, maxSide }) {
    const crop = getCenteredCrop(video.videoWidth, video.videoHeight, ASPECT);
    const size = fitWithin(crop.width, crop.height, maxSide);
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;

    const context = canvas.getContext("2d");
    context.imageSmoothingQuality = "high";

    if (mirrored) {
        context.translate(size.width, 0);
        context.scale(-1, 1);
    }

    context.drawImage(video, crop.x, crop.y, crop.width, crop.height, 0, 0, size.width, size.height);

    return canvas.toDataURL("image/jpeg", 0.88);
}

const ROUND_BUTTON = "flex h-12 w-12 tall:h-14 tall:w-14 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-40";
// The frame's width from sm up; the buttons under it keep within it.
// The two-photo hint shows until this many pairs have been taken.
const HINT_KEY = "echo.cameraPairsTaken";
const HINT_PAIRS = 3;

function readPairsTaken() {
    try {
        return Number(getFromStorage(HINT_KEY)) || 0;
    } catch {
        return HINT_PAIRS;
    }
}

function countPairTaken() {
    try {
        saveToStorage(HINT_KEY, readPairsTaken() + 1);
    } catch {
        // Without storage the hint just keeps showing.
    }
}

const FRAME_WIDTH = "sm:w-[min(24rem,calc((100dvh-20rem)*0.75))] md:w-[min(28rem,calc((100dvh-18rem)*0.75))] tall:w-[min(30rem,calc((100dvh-21rem)*0.75))]";
const PILL = "flex h-12 flex-1 items-center justify-center gap-2 rounded-full text-[15px] font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-400";

/**
 * The first step of a new Echo: a camera that takes two photos, the back
 * camera's and a selfie. It starts on the back camera (Flip starts on the
 * selfie one instead). The shutter takes that photo, then switches to the
 * other camera and counts down from 3 on screen, so you see the selfie
 * before it's taken (the shutter takes it at once). Then both photos show
 * as they will look, to use or retake. With one camera (most computers)
 * it takes one photo. What the 3:4 frame shows is what is saved, mirrored
 * for the selfie camera. Photos picks one photo from the device instead.
 * On phones it fills the screen; from sm up it sits in the page.
 * `onPhotos({ image, selfie })` gets the chosen photos as data URLs
 * (selfie may be null); `onClose` leaves.
 */
function EchoCamera({ step, totalSteps, onPhotos, onClose }) {
    const videoRef = useRef(null);
    const fileRef = useRef(null);
    const firstShotRef = useRef(null);
    const useButtonRef = useRef(null);
    const [unsupported] = useState(() => getCameraUnavailableReason());
    const [startFacing, setStartFacing] = useState("environment");
    const [facing, setFacing] = useState("environment");
    const [attempt, setAttempt] = useState(0);
    const [cameraError, setCameraError] = useState("");
    const [fileError, setFileError] = useState("");
    const [isReady, setIsReady] = useState(false);
    const [isMirrored, setIsMirrored] = useState(false);
    const [canFlip, setCanFlip] = useState(false);
    // "live", "second" while the other camera counts down, then "review".
    const [phase, setPhase] = useState("live");
    const [firstShot, setFirstShot] = useState(null);
    const [secondsLeft, setSecondsLeft] = useState(COUNTDOWN);
    const [taken, setTaken] = useState(null);
    // Read once, so the hint doesn't vanish while the camera is open.
    const [showHint] = useState(() => readPairsTaken() < HINT_PAIRS);

    const isReviewing = phase === "review";

    // The camera runs while live or counting down, and stops for the review.
    useEffect(() => {
        if (unsupported || isReviewing) {
            return undefined;
        }

        let cancelled = false;
        let stream = null;

        navigator.mediaDevices
            .getUserMedia({
                video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1920 } },
                audio: false
            })
            .then(async (opened) => {
                if (cancelled) {
                    stopStream(opened);
                    return;
                }

                stream = opened;
                // A computer's webcam reports no direction: it faces you,
                // so it is mirrored like the selfie camera.
                const settings = opened.getVideoTracks()[0]?.getSettings?.() ?? {};
                setIsMirrored(settings.facingMode !== "environment");

                if (videoRef.current) {
                    videoRef.current.srcObject = opened;
                    videoRef.current.play().catch(() => {});
                }

                try {
                    const devices = await navigator.mediaDevices.enumerateDevices();
                    if (!cancelled) {
                        setCanFlip(devices.filter((device) => device.kind === "videoinput").length > 1);
                    }
                } catch {
                    // Without the list, it works as one camera.
                }
            })
            .catch((error) => {
                if (cancelled) {
                    return;
                }

                // The second camera wouldn't open: review the first photo alone.
                if (firstShotRef.current) {
                    const first = firstShotRef.current;
                    firstShotRef.current = null;
                    setTaken({ image: first.dataUrl, selfie: null });
                    setPhase("review");
                    return;
                }

                setCameraError(describeCameraError(error));
            });

        return () => {
            cancelled = true;
            stopStream(stream);
        };
    }, [unsupported, facing, attempt, isReviewing]);

    // The review starts on "Use photos".
    useEffect(() => {
        if (isReviewing) {
            useButtonRef.current?.focus();
        }
    }, [isReviewing]);

    const takeSecond = useCallback(() => {
        const video = videoRef.current;
        const first = firstShotRef.current;

        if (!video || !first) {
            return;
        }

        firstShotRef.current = null;

        try {
            const isSelfie = facing === "user";
            const second = grabFrame(video, { mirrored: isMirrored, maxSide: isSelfie ? MAX_SIDE.selfie : MAX_SIDE.main });

            setTaken(isSelfie
                ? { image: first.dataUrl, selfie: second }
                : { image: second, selfie: first.dataUrl });
            countPairTaken();
        } catch (error) {
            console.error("Failed to take the second photo:", error);
            setTaken({ image: first.dataUrl, selfie: null });
        }

        setPhase("review");
    }, [facing, isMirrored]);

    // The countdown, once the other camera shows its picture.
    useEffect(() => {
        if (phase !== "second" || !isReady) {
            return undefined;
        }

        const timer = secondsLeft <= 0
            ? setTimeout(takeSecond, 0)
            : setTimeout(() => setSecondsLeft((seconds) => seconds - 1), 1000);
        return () => clearTimeout(timer);
    }, [phase, isReady, secondsLeft, takeSecond]);

    const restart = () => {
        setCameraError("");
        setIsReady(false);
        setAttempt((count) => count + 1);
    };

    const flip = () => {
        setIsReady(false);
        const next = OTHER[facing];
        setFacing(next);
        setStartFacing(next);
    };

    const capture = () => {
        const video = videoRef.current;

        if (!video || !isReady) {
            return;
        }

        // During the countdown, the shutter takes the second photo now.
        if (phase === "second") {
            takeSecond();
            return;
        }

        if (phase !== "live") {
            return;
        }

        try {
            const isSelfie = facing === "user";
            const dataUrl = grabFrame(video, { mirrored: isMirrored, maxSide: isSelfie ? MAX_SIDE.selfie : MAX_SIDE.main });

            if (!canFlip) {
                setTaken({ image: dataUrl, selfie: null });
                setPhase("review");
                return;
            }

            // Now the other camera, after a countdown.
            firstShotRef.current = { dataUrl, facing };
            setFirstShot(dataUrl);
            setSecondsLeft(COUNTDOWN);
            setPhase("second");
            setIsReady(false);
            setFacing(OTHER[facing]);
        } catch (error) {
            console.error("Failed to take the photo:", error);
            setCameraError("Couldn't take the photo. Try again.");
        }
    };

    const retake = () => {
        firstShotRef.current = null;
        setTaken(null);
        setFirstShot(null);
        setIsReady(false);
        setFacing(startFacing);
        setPhase("live");
    };

    const choosePhoto = async (event) => {
        const file = event.target.files?.[0];
        event.target.value = "";

        if (!file) {
            return;
        }

        const problem = getEchoImageError(file);
        setFileError(problem);

        if (!problem) {
            try {
                setTaken({ image: await readAsDataUrl(file), selfie: null });
                setPhase("review");
            } catch {
                setFileError("Couldn't open that photo. Try another.");
            }
        }
    };

    const problem = unsupported || cameraError;
    const isCountingDown = phase === "second";

    return (
        <div className="fixed inset-0 z-[60] flex flex-col bg-black pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] sm:static sm:z-auto sm:mx-auto sm:w-fit sm:min-w-80 sm:bg-transparent sm:p-0">
            <h1 className="sr-only">{isReviewing ? "Your photos" : "Snap this moment"}</h1>

            {/* Close, and where you are in the steps */}
            <div className="flex h-14 shrink-0 items-center justify-between px-3 sm:px-0">
                <button type="button" onClick={onClose} aria-label="Close" className="flex h-11 w-11 items-center justify-center rounded-full text-white transition hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white">
                    <FiX size={24} aria-hidden="true" />
                </button>
                <StepProgress step={step} total={totalSteps} />
                <span className="w-11" />
            </div>

            {isReviewing && taken ? (
                // The photos as the Echo will show them, to use or retake,
                // on a print with a Polaroid's deep bottom edge.
                <div className="mx-auto flex w-[min(100%-2rem,calc((100dvh-12rem)*0.66))] flex-col sm:w-[min(24rem,calc((100dvh-14rem)*0.6))] short:w-[min(24rem,calc((100dvh-14.5rem)*0.6))] md:w-[min(26rem,calc((100dvh-14.5rem)*0.6))] short:md:w-[min(26rem,calc((100dvh-14.5rem)*0.6))]">
                    <EchoPhoto image={taken.image} selfie={taken.selfie} alt="Your photo" deepEdge />
                    {taken.selfie && (
                        <p className="mt-3 text-center text-sm text-zinc-400">Tap the small photo to swap them</p>
                    )}
                    <div className="mt-5 flex gap-3">
                        <button type="button" onClick={retake} className={`${PILL} border border-white/15 text-white hover:bg-white/10`}>
                            <FiRotateCcw size={17} aria-hidden="true" />
                            Retake
                        </button>
                        <button
                            ref={useButtonRef}
                            type="button"
                            onClick={() => onPhotos(taken)}
                            className={`${PILL} bg-linear-to-r from-purple-500 to-pink-500 text-white shadow-lg shadow-purple-500/25 hover:opacity-90`}
                        >
                            {taken.selfie ? "Use photos" : "Use photo"}
                        </button>
                    </div>
                </div>
            ) : (
                <>
                    {/* The frame: what the photo will be, with the buttons over
                        its bottom. On phones it fits the screen; from sm up the page. */}
                    <div className={`relative mx-auto aspect-[3/4] w-[min(100%-1rem,calc((100dvh-15rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))*0.75))] shrink-0 overflow-hidden rounded-3xl bg-zinc-950 ${FRAME_WIDTH} sm:border sm:border-white/10`}>
                        {problem ? (
                            <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center text-sm text-zinc-300">
                                <FiCameraOff aria-hidden="true" className="text-4xl text-zinc-500" />
                                <p role="alert" className="max-w-xs">{problem}</p>
                                {!unsupported && (
                                    <button type="button" onClick={restart} className="rounded-full border border-white/15 bg-white/5 px-5 py-2.5 font-medium text-white transition hover:bg-white/10">
                                        Try again
                                    </button>
                                )}
                                <button type="button" onClick={() => fileRef.current?.click()} className="rounded-full bg-linear-to-r from-purple-500 to-pink-500 px-5 py-2.5 font-medium text-white transition hover:opacity-90">
                                    Choose from photos
                                </button>
                            </div>
                        ) : (
                            <>
                                <video
                                    ref={videoRef}
                                    muted
                                    playsInline
                                    autoPlay
                                    aria-label={facing === "user" ? "Selfie camera" : "Back camera"}
                                    onLoadedMetadata={() => setIsReady(true)}
                                    className={`h-full w-full object-cover ${isMirrored ? "-scale-x-100" : ""}`}
                                />

                                {!isReady && !isCountingDown && (
                                    <p className="absolute inset-0 flex items-center justify-center text-sm text-zinc-400">
                                        Opening the camera...
                                    </p>
                                )}

                                {/* The first photo, small, and the countdown to the second */}
                                {isCountingDown && firstShot && (
                                    <>
                                        <img
                                            src={firstShot}
                                            alt=""
                                            className="absolute left-3 top-3 aspect-[3/4] w-[24%] rounded-xl object-cover shadow-lg shadow-black/50 ring-2 ring-black/60"
                                        />
                                        <div role="status" className="absolute inset-0 flex flex-col items-center justify-center text-white [text-shadow:0_2px_12px_rgba(0,0,0,0.7)]">
                                            <span className="text-base font-semibold">
                                                {facing === "user" ? "Now your selfie" : "Now the back camera"}
                                            </span>
                                            {isReady && (
                                                <span className="mt-1 text-7xl font-bold tabular-nums">
                                                    <span className="sr-only">in </span>
                                                    {Math.max(secondsLeft, 1)}
                                                </span>
                                            )}
                                        </div>
                                    </>
                                )}
                            </>
                        )}

                    </div>

                    {/* Photos, the shutter and Flip, under the frame so they hide none of it */}
                    {!problem && (
                        <div className={`mx-auto flex w-full max-w-sm items-center justify-between px-8 pt-5 sm:px-1 md:pb-4 tall:pt-8 ${FRAME_WIDTH}`}>
                            <span className="relative flex w-14 justify-center">
                                <button type="button" onClick={() => fileRef.current?.click()} disabled={isCountingDown} className={ROUND_BUTTON} aria-label="Choose from photos">
                                    <FiImage size={20} aria-hidden="true" />
                                </button>
                                <span aria-hidden="true" className="absolute top-full mt-1.5 text-xs text-zinc-400">Photos</span>
                            </span>

                            <button
                                type="button"
                                onClick={capture}
                                disabled={!isReady}
                                aria-label={isCountingDown ? "Take it now" : canFlip ? "Take the photos: back camera and selfie" : "Take the photo"}
                                className="flex h-20 w-20 items-center justify-center rounded-full ring-4 md:h-16 md:w-16 tall:h-20 tall:w-20 ring-white transition focus:outline-none focus-visible:ring-purple-400 disabled:opacity-50"
                            >
                                <span className="h-16 w-16 rounded-full bg-white transition md:h-12 md:w-12 tall:h-16 tall:w-16 active:scale-90 motion-reduce:transition-none" />
                            </button>

                            <span className="relative flex w-14 justify-center">
                                {canFlip && (
                                    <>
                                        <button
                                            type="button"
                                            onClick={flip}
                                            disabled={!isReady || isCountingDown}
                                            className={ROUND_BUTTON}
                                            aria-label={facing === "user" ? "Start with the back camera" : "Start with the selfie camera"}
                                        >
                                            <FiRefreshCw size={20} aria-hidden="true" />
                                        </button>
                                        <span aria-hidden="true" className="absolute top-full mt-1.5 text-xs text-zinc-400">Flip</span>
                                    </>
                                )}
                            </span>
                        </div>
                    )}

                    {fileError && (
                        <p role="alert" className="mt-3 px-5 text-center text-sm text-red-400">{fileError}</p>
                    )}

                    {/* How the two photos work, in the order Flip set, for
                        the first few pairs; during the countdown, always */}
                    {canFlip && !problem && (isCountingDown || showHint) && (
                        <p className="mt-auto pb-3 pt-2 text-center text-xs text-zinc-500 sm:mt-3">
                            {isCountingDown
                                ? "Tap the shutter to take it now"
                                : facing === "user"
                                    ? "One tap takes both: a selfie, then the back camera"
                                    : "One tap takes both: the back camera, then a selfie"}
                        </p>
                    )}
                </>
            )}

            <input
                ref={fileRef}
                type="file"
                accept={ECHO_IMAGE_TYPES.join(",")}
                onChange={choosePhoto}
                className="hidden"
                tabIndex={-1}
                aria-hidden="true"
            />
        </div>
    );
}

export default EchoCamera;
