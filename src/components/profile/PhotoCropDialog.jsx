import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FiMinus, FiPlus } from "react-icons/fi";

import { clampCropOffset, getCropRect, getCropView, toStoredCrop } from "../../utils/profile";

// The crop frame's size on screen, and the saved photo's size.
const FRAME = 240;
const OUTPUT = 512;
// The longest side the original is kept at, so it can be reframed later.
const ORIGINAL_MAX = 2048;
const MAX_ZOOM = 3;
const KEY_STEP = 10;

function toJpeg(canvas) {
    return new Promise((resolve, reject) => {
        canvas.toBlob(
            (blob) => (blob ? resolve(blob) : reject(new Error("Couldn't prepare the photo."))),
            "image/jpeg",
            0.9
        );
    });
}

function drawToCanvas(width, height, draw) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext("2d");
    context.imageSmoothingQuality = "high";
    draw(context);

    return toJpeg(canvas);
}

function exportPhoto(image, rect) {
    return drawToCanvas(OUTPUT, OUTPUT, (context) => {
        context.drawImage(image, rect.x, rect.y, rect.size, rect.size, 0, 0, OUTPUT, OUTPUT);
    });
}

// The whole photo, shrunk to at most ORIGINAL_MAX on its longest side.
function exportOriginal(image, size) {
    const ratio = Math.min(1, ORIGINAL_MAX / Math.max(size.width, size.height));
    const width = Math.round(size.width * ratio);
    const height = Math.round(size.height * ratio);

    return drawToCanvas(width, height, (context) => context.drawImage(image, 0, 0, width, height));
}

/**
 * Lets the user frame a photo in a circle before it is uploaded: drag or
 * use the arrow keys to move it, and the slider to zoom. `imageUrl` is a
 * chosen file's object URL, which the caller owns, or a stored photo's
 * address (loaded with CORS so it can be redrawn). `initialCrop` is a saved
 * framing to start from. `onSave(photo, { crop, original })` gets the square
 * JPEG, its framing, and (with `includeOriginal`) the whole photo as a JPEG,
 * and returns { success, message }.
 */
function PhotoCropDialog({ imageUrl, title = "Frame your photo", initialCrop = null, includeOriginal = false, onCancel, onSave }) {
    const titleId = useId();
    const hintId = useId();
    const imageRef = useRef(null);
    const frameRef = useRef(null);
    const dragRef = useRef(null);

    const [size, setSize] = useState(null);
    const [zoom, setZoom] = useState(1);
    const [offset, setOffset] = useState({ x: 0, y: 0 });
    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        frameRef.current?.focus();

        const onKeyDown = (event) => {
            if (event.key === "Escape" && !isSaving) {
                onCancel();
            }
        };

        document.addEventListener("keydown", onKeyDown);
        return () => document.removeEventListener("keydown", onKeyDown);
    }, [isSaving, onCancel]);

    const moveTo = (next, nextZoom = zoom) => {
        if (size) {
            setOffset(clampCropOffset(size, FRAME, nextZoom, next));
        }
    };

    const changeZoom = (value) => {
        const nextZoom = Math.min(MAX_ZOOM, Math.max(1, value));
        setZoom(nextZoom);
        moveTo(offset, nextZoom);
    };

    const handlePointerDown = (event) => {
        if (!size || isSaving) {
            return;
        }

        event.currentTarget.setPointerCapture(event.pointerId);
        dragRef.current = { x: event.clientX - offset.x, y: event.clientY - offset.y };
    };

    const handlePointerMove = (event) => {
        if (dragRef.current) {
            moveTo({ x: event.clientX - dragRef.current.x, y: event.clientY - dragRef.current.y });
        }
    };

    const handlePointerUp = () => {
        dragRef.current = null;
    };

    const handleFrameKeyDown = (event) => {
        const moves = {
            ArrowLeft: { x: KEY_STEP, y: 0 },
            ArrowRight: { x: -KEY_STEP, y: 0 },
            ArrowUp: { x: 0, y: KEY_STEP },
            ArrowDown: { x: 0, y: -KEY_STEP }
        };
        const move = moves[event.key];

        if (move) {
            event.preventDefault();
            moveTo({ x: offset.x + move.x, y: offset.y + move.y });
        } else if (event.key === "+" || event.key === "=") {
            changeZoom(zoom + 0.1);
        } else if (event.key === "-") {
            changeZoom(zoom - 0.1);
        }
    };

    const handleSave = async () => {
        if (!size || isSaving) {
            return;
        }

        setIsSaving(true);
        setError("");

        try {
            const rect = getCropRect(size, FRAME, zoom, offset);
            const photo = await exportPhoto(imageRef.current, rect);
            const original = includeOriginal ? await exportOriginal(imageRef.current, size) : null;
            const result = await onSave(photo, { crop: toStoredCrop(size, rect), original });

            if (!result.success) {
                setError(result.message);
                setIsSaving(false);
            }
        } catch (saveError) {
            console.error("Failed to prepare profile photo:", saveError);
            setError("Couldn't prepare this photo. Try another one.");
            setIsSaving(false);
        }
    };

    const scale = size ? (FRAME / Math.min(size.width, size.height)) * zoom : 1;

    return createPortal(
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm"
            onClick={() => !isSaving && onCancel()}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                onClick={(event) => event.stopPropagation()}
                className="w-full max-w-sm rounded-3xl border border-white/10 bg-[#15151D] p-5 text-center shadow-2xl shadow-black/40 sm:p-6"
            >
                <h2 id={titleId} className="text-lg font-semibold text-white">
                    {title}
                </h2>

                <p id={hintId} className="mt-1 text-sm text-zinc-400">
                    Drag to move it, or use the arrow keys.
                </p>

                <div
                    ref={frameRef}
                    tabIndex={0}
                    role="group"
                    aria-label="Photo position"
                    aria-describedby={hintId}
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerCancel={handlePointerUp}
                    onKeyDown={handleFrameKeyDown}
                    style={{ width: FRAME, height: FRAME }}
                    className="relative mx-auto mt-5 cursor-grab touch-none select-none overflow-hidden rounded-2xl bg-black outline-none focus-visible:ring-2 focus-visible:ring-purple-400 active:cursor-grabbing"
                >
                    {imageUrl && (
                        <img
                            ref={imageRef}
                            src={imageUrl}
                            crossOrigin="anonymous"
                            alt=""
                            draggable="false"
                            onLoad={(event) => {
                                const loaded = {
                                    width: event.currentTarget.naturalWidth,
                                    height: event.currentTarget.naturalHeight
                                };

                                if (initialCrop) {
                                    const view = getCropView(loaded, FRAME, initialCrop, MAX_ZOOM);
                                    setZoom(view.zoom);
                                    setOffset(view.offset);
                                }

                                setSize(loaded);
                            }}
                            onError={() => setError(imageUrl.startsWith("blob:")
                                ? "This file can't be opened as a photo. Try a JPEG, PNG or WebP image."
                                : "Your photo couldn't be loaded. Try again, or upload a new one.")}
                            className="pointer-events-none absolute max-w-none"
                            style={size ? {
                                width: size.width * scale,
                                height: size.height * scale,
                                left: FRAME / 2 - (size.width * scale) / 2 + offset.x,
                                top: FRAME / 2 - (size.height * scale) / 2 + offset.y
                            } : { opacity: 0 }}
                        />
                    )}

                    {/* The circle the photo will be shown in */}
                    <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 rounded-full shadow-[0_0_0_9999px_rgba(0,0,0,0.6)] ring-2 ring-white/70"
                    />
                </div>

                <div className="mt-5 flex items-center gap-3">
                    <button
                        type="button"
                        onClick={() => changeZoom(zoom - 0.25)}
                        disabled={!size || zoom <= 1 || isSaving}
                        aria-label="Zoom out"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-zinc-400 transition hover:bg-white/10 hover:text-white disabled:opacity-40"
                    >
                        <FiMinus aria-hidden="true" />
                    </button>

                    <input
                        type="range"
                        min="1"
                        max={MAX_ZOOM}
                        step="0.01"
                        value={zoom}
                        onChange={(event) => changeZoom(Number(event.target.value))}
                        disabled={!size || isSaving}
                        aria-label="Zoom"
                        className="w-full accent-purple-500"
                    />

                    <button
                        type="button"
                        onClick={() => changeZoom(zoom + 0.25)}
                        disabled={!size || zoom >= MAX_ZOOM || isSaving}
                        aria-label="Zoom in"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-zinc-400 transition hover:bg-white/10 hover:text-white disabled:opacity-40"
                    >
                        <FiPlus aria-hidden="true" />
                    </button>
                </div>

                {error && (
                    <p role="alert" className="mt-4 text-sm text-red-400">
                        {error}
                    </p>
                )}

                <div className="mt-6 grid grid-cols-2 gap-3">
                    <button
                        type="button"
                        onClick={onCancel}
                        disabled={isSaving}
                        className="rounded-full border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-medium text-zinc-300 transition hover:border-white/20 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        Cancel
                    </button>

                    <button
                        type="button"
                        onClick={handleSave}
                        disabled={!size || isSaving}
                        className="rounded-full bg-linear-to-r from-purple-500 to-pink-500 px-4 py-2.5 text-sm font-medium text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {isSaving ? "Saving..." : "Use photo"}
                    </button>
                </div>
            </div>
        </div>,
        document.body
    );
}

export default PhotoCropDialog;
