import { useRef, useState } from "react";
import { FiCamera, FiCrop, FiTrash2 } from "react-icons/fi";

import UserAvatar from "../friends/UserAvatar";
import PhotoCropDialog from "./PhotoCropDialog";
import { useAuth } from "../../hooks/useAuth";

const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
// Photos are cropped and shrunk before upload, so larger originals are fine.
const MAX_PHOTO_BYTES = 20 * 1024 * 1024;

const iconButtonClass = "peer flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/5 text-zinc-300 transition disabled:cursor-not-allowed disabled:opacity-50";

/** A round icon button with a small label shown on hover and focus. */
function IconButton({ label, onClick, disabled, className, buttonRef, children }) {
    return (
        <span className="relative flex">
            <button
                ref={buttonRef}
                type="button"
                onClick={onClick}
                disabled={disabled}
                aria-label={label}
                className={`${iconButtonClass} ${className}`}
            >
                {children}
            </button>
            <span
                aria-hidden="true"
                className="pointer-events-none absolute top-full left-1/2 z-10 mt-2 -translate-x-1/2 rounded-md bg-zinc-800 px-2 py-1 text-xs whitespace-nowrap text-zinc-200 opacity-0 shadow-lg transition peer-hover:opacity-100 peer-focus-visible:opacity-100"
            >
                {label}
            </span>
        </span>
    );
}

/**
 * The signed-in user's photo with Upload/Change, Edit and Remove. A chosen
 * photo is framed in the crop dialog and saved straight away; Edit reframes
 * the current photo in the same dialog. `centered` stacks
 * the photo over the buttons at every size (the welcome steps).
 */
function ProfilePhotoField({ centered = false }) {
    const { user, changeProfilePhoto } = useAuth();
    const photoButtonRef = useRef(null);
    const editButtonRef = useRef(null);
    const photoInputRef = useRef(null);

    // The photo being framed: a chosen file's object URL, or the stored
    // photo when editing (its original and framing, when there is one).
    const [cropPhoto, setCropPhoto] = useState(null);
    const [photoMessage, setPhotoMessage] = useState({ text: "", isError: false });
    const [isRemovingPhoto, setIsRemovingPhoto] = useState(false);

    const handlePhotoChosen = (event) => {
        const file = event.target.files?.[0];
        // Let the same file be chosen again after a cancel.
        event.target.value = "";

        if (!file) {
            return;
        }

        if (!PHOTO_TYPES.includes(file.type)) {
            setPhotoMessage({ text: "Choose a JPEG, PNG or WebP photo.", isError: true });
            return;
        }

        if (file.size > MAX_PHOTO_BYTES) {
            setPhotoMessage({ text: "That photo is too large. Choose one under 20 MB.", isError: true });
            return;
        }

        setPhotoMessage({ text: "", isError: false });
        setCropPhoto({ url: URL.createObjectURL(file), isEdit: false, keepOriginal: false });
    };

    // Reframes the stored original. A photo saved before originals were
    // kept is reframed from itself, and saved as its own original.
    const handlePhotoEdit = () => {
        const hasOriginal = Boolean(user.avatarOriginalUrl);

        setPhotoMessage({ text: "", isError: false });
        setCropPhoto({
            url: hasOriginal ? user.avatarOriginalUrl : user.avatarUrl,
            initialCrop: hasOriginal ? user.avatarCrop : null,
            isEdit: true,
            keepOriginal: hasOriginal
        });
    };

    const closeCropDialog = () => {
        if (!cropPhoto.isEdit) {
            URL.revokeObjectURL(cropPhoto.url);
        }

        (cropPhoto.isEdit ? editButtonRef : photoButtonRef).current?.focus();
        setCropPhoto(null);
    };

    const handlePhotoSave = async (photo, { crop, original }) => {
        const result = await changeProfilePhoto(photo, {
            crop,
            original: cropPhoto.keepOriginal ? null : original,
            keepOriginal: cropPhoto.keepOriginal
        });

        if (result.success) {
            closeCropDialog();
            setPhotoMessage({ text: "Photo updated.", isError: false });
        }

        return result;
    };

    const handlePhotoRemove = async () => {
        setIsRemovingPhoto(true);
        setPhotoMessage({ text: "", isError: false });

        const result = await changeProfilePhoto(null);

        setIsRemovingPhoto(false);
        setPhotoMessage(result.success
            ? { text: "Photo removed. Your initial is shown instead.", isError: false }
            : { text: result.message, isError: true });

        if (result.success) {
            photoButtonRef.current?.focus();
        }
    };

    if (!user) {
        return null;
    }

    return (
        <>
            <div className={`flex flex-col items-center gap-5 ${centered ? "" : "sm:flex-row"}`}>
                <UserAvatar user={user} size={centered ? "xl" : "lg"} />

                <div className={`flex flex-col items-center gap-3 ${centered ? "" : "sm:items-start"}`}>
                    <div className="flex flex-wrap justify-center gap-2">
                        <button
                            ref={photoButtonRef}
                            type="button"
                            onClick={() => photoInputRef.current?.click()}
                            className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm text-zinc-200 transition hover:border-purple-500 hover:text-white"
                        >
                            <FiCamera aria-hidden="true" />
                            {user.avatarUrl ? "Change photo" : "Upload photo"}
                        </button>

                        {user.avatarUrl && (
                            <>
                                <IconButton
                                    label="Edit photo"
                                    buttonRef={editButtonRef}
                                    onClick={handlePhotoEdit}
                                    disabled={isRemovingPhoto}
                                    className="hover:border-purple-500 hover:text-white"
                                >
                                    <FiCrop aria-hidden="true" />
                                </IconButton>

                                <IconButton
                                    label={isRemovingPhoto ? "Removing photo..." : "Remove photo"}
                                    onClick={handlePhotoRemove}
                                    disabled={isRemovingPhoto}
                                    className="hover:border-red-400/60 hover:bg-red-500/10 hover:text-red-300"
                                >
                                    <FiTrash2 aria-hidden="true" />
                                </IconButton>
                            </>
                        )}
                    </div>

                    <input
                        ref={photoInputRef}
                        type="file"
                        accept={PHOTO_TYPES.join(",")}
                        onChange={handlePhotoChosen}
                        className="sr-only"
                        tabIndex={-1}
                        aria-hidden="true"
                    />

                    <p
                        role="status"
                        className={`min-h-5 text-sm ${centered ? "text-center" : ""} ${photoMessage.isError ? "text-red-400" : "text-zinc-500"}`}
                    >
                        {photoMessage.text || (user.avatarUrl
                            ? "Photos are saved as soon as you choose them."
                            : "Without a photo, your initial is shown.")}
                    </p>
                </div>
            </div>

            {cropPhoto && (
                <PhotoCropDialog
                    imageUrl={cropPhoto.url}
                    title={cropPhoto.isEdit ? "Adjust your photo" : "Frame your photo"}
                    initialCrop={cropPhoto.initialCrop}
                    includeOriginal={!cropPhoto.keepOriginal}
                    onCancel={closeCropDialog}
                    onSave={handlePhotoSave}
                />
            )}
        </>
    );
}

export default ProfilePhotoField;
