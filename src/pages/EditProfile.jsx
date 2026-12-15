import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FiCamera, FiTrash2 } from "react-icons/fi";

import Button from "../components/common/Button";
import UserAvatar from "../components/friends/UserAvatar";
import SongSelector from "../components/memory/SongSelector";
import PhotoCropDialog from "../components/profile/PhotoCropDialog";
import { useAuth } from "../hooks/useAuth";
import {
    BIO_MAX_LENGTH,
    GENRES,
    MAX_FAVORITE_GENRES,
    countCharacters,
    getProfileChanges,
    toggleGenre
} from "../utils/profile";

const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
// Photos are cropped and shrunk before upload, so larger originals are fine.
const MAX_PHOTO_BYTES = 20 * 1024 * 1024;

const inputClass = `
    mt-2
    w-full
    rounded-xl
    border
    border-white/10
    bg-white/5
    px-4
    py-3
    text-white
    outline-none
    transition
    focus:border-purple-500
`;

function SectionLabel({ htmlFor, id, children }) {
    const Tag = htmlFor ? "label" : "h2";

    return (
        <Tag htmlFor={htmlFor} id={id} className="text-sm font-medium text-zinc-400">
            {children}
        </Tag>
    );
}

function EditProfile() {
    const navigate = useNavigate();
    const { user, updateProfile, changeProfilePhoto } = useAuth();
    const photoButtonRef = useRef(null);
    const photoInputRef = useRef(null);

    const [name, setName] = useState(user?.name || "");
    const [username, setUsername] = useState(user?.username || "");
    const [bio, setBio] = useState(user?.bio || "");
    const [profileSong, setProfileSong] = useState(user?.profileSong ?? null);
    const [favoriteGenres, setFavoriteGenres] = useState(user?.favoriteGenres ?? []);

    // The chosen photo's object URL while it is being framed.
    const [photoUrl, setPhotoUrl] = useState(null);
    const [photoMessage, setPhotoMessage] = useState({ text: "", isError: false });
    const [isRemovingPhoto, setIsRemovingPhoto] = useState(false);
    const [genreNote, setGenreNote] = useState("");
    const [isSaving, setIsSaving] = useState(false);
    const [saveError, setSaveError] = useState("");

    if (!user) {
        return null;
    }

    const bioLength = countCharacters(bio.trim());
    const isBioTooLong = bioLength > BIO_MAX_LENGTH;
    const canSave = name.trim() && username.trim() && !isBioTooLong && !isSaving;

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
        setPhotoUrl(URL.createObjectURL(file));
    };

    const closeCropDialog = () => {
        URL.revokeObjectURL(photoUrl);
        setPhotoUrl(null);
        photoButtonRef.current?.focus();
    };

    const handlePhotoSave = async (photo) => {
        const result = await changeProfilePhoto(photo);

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

    const handleGenreClick = (genreId) => {
        const next = toggleGenre(favoriteGenres, genreId);

        setGenreNote(next === favoriteGenres
            ? `You can pick up to ${MAX_FAVORITE_GENRES}. Remove one to choose another.`
            : "");
        setFavoriteGenres(next);
    };

    const handleSubmit = async (event) => {
        event.preventDefault();

        if (!canSave) {
            return;
        }

        const changes = getProfileChanges(user, {
            name,
            username,
            bio,
            profileSong,
            favoriteGenres
        });

        if (Object.keys(changes).length === 0) {
            navigate("/profile");
            return;
        }

        setIsSaving(true);
        setSaveError("");

        const result = await updateProfile(changes);

        if (result.success) {
            navigate("/profile");
            return;
        }

        setIsSaving(false);
        setSaveError(result.message);
    };

    return (
        <section className="px-5 py-12 sm:px-8 md:py-16">
            <div className="mx-auto max-w-2xl">
                <h1 className="text-4xl font-bold">
                    Edit Profile
                </h1>

                <p className="mt-2 text-zinc-400">
                    Show friends who you are and what you listen to.
                </p>

                <form
                    onSubmit={handleSubmit}
                    noValidate
                    className="mt-10 rounded-3xl border border-white/10 bg-[#15151D] p-5 sm:p-8"
                >
                    {/* Photo */}
                    <div aria-labelledby="photo-heading" role="group">
                        <SectionLabel id="photo-heading">Profile photo</SectionLabel>

                        <div className="mt-4 flex flex-col items-center gap-5 sm:flex-row">
                            <UserAvatar user={user} size="lg" />

                            <div className="flex flex-col items-center gap-3 sm:items-start">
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
                                        <button
                                            type="button"
                                            onClick={handlePhotoRemove}
                                            disabled={isRemovingPhoto}
                                            className="flex items-center gap-2 rounded-full px-4 py-2 text-sm text-zinc-400 transition hover:text-red-300 disabled:cursor-not-allowed disabled:opacity-50"
                                        >
                                            <FiTrash2 aria-hidden="true" />
                                            {isRemovingPhoto ? "Removing..." : "Remove photo"}
                                        </button>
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
                                    className={`min-h-5 text-sm ${photoMessage.isError ? "text-red-400" : "text-zinc-500"}`}
                                >
                                    {photoMessage.text || (user.avatarUrl
                                        ? "Photos are saved as soon as you choose them."
                                        : "Without a photo, your initial is shown.")}
                                </p>
                            </div>
                        </div>
                    </div>

                    <div className="my-8 border-t border-white/10" />

                    {/* Name */}
                    <div>
                        <SectionLabel htmlFor="name">Name</SectionLabel>
                        <input
                            id="name"
                            type="text"
                            value={name}
                            onChange={(event) => setName(event.target.value)}
                            required
                            maxLength={100}
                            className={inputClass}
                        />
                    </div>

                    {/* Username */}
                    <div className="mt-6">
                        <SectionLabel htmlFor="username">Username</SectionLabel>
                        <input
                            id="username"
                            type="text"
                            value={username}
                            onChange={(event) => setUsername(event.target.value)}
                            required
                            maxLength={50}
                            autoCapitalize="none"
                            autoCorrect="off"
                            spellCheck="false"
                            className={inputClass}
                        />
                    </div>

                    {/* Email */}
                    <div className="mt-6">
                        <SectionLabel htmlFor="email">Email</SectionLabel>
                        <input
                            id="email"
                            type="email"
                            value={user.email}
                            disabled
                            aria-describedby="email-note"
                            className="mt-2 w-full cursor-not-allowed rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-zinc-500"
                        />
                        <p id="email-note" className="mt-2 text-xs text-zinc-500">
                            Email cannot be changed.
                        </p>
                    </div>

                    {/* Bio */}
                    <div className="mt-6">
                        <SectionLabel htmlFor="bio">Bio</SectionLabel>
                        <textarea
                            id="bio"
                            value={bio}
                            onChange={(event) => setBio(event.target.value)}
                            rows={3}
                            placeholder="A line or two about you and your music"
                            aria-describedby="bio-count"
                            aria-invalid={isBioTooLong}
                            className={`${inputClass} resize-none ${isBioTooLong ? "border-red-400/60" : ""}`}
                        />
                        <p
                            id="bio-count"
                            className={`mt-2 text-right text-xs ${isBioTooLong ? "text-red-400" : "text-zinc-500"}`}
                        >
                            {isBioTooLong
                                ? `${bioLength - BIO_MAX_LENGTH} over the ${BIO_MAX_LENGTH}-character limit`
                                : `${bioLength} / ${BIO_MAX_LENGTH}`}
                        </p>
                    </div>

                    <div className="my-8 border-t border-white/10" />

                    {/* Signature song */}
                    <div role="group" aria-labelledby="song-heading">
                        <SectionLabel id="song-heading">Signature song</SectionLabel>
                        <p className="mt-1 text-sm text-zinc-500">
                            The song that says the most about you right now. It plays on your profile's record.
                        </p>
                        <div className="mt-4">
                            <SongSelector
                                selectedSong={profileSong}
                                setSelectedSong={setProfileSong}
                            />
                        </div>
                    </div>

                    <div className="my-8 border-t border-white/10" />

                    {/* Genres */}
                    <fieldset>
                        <legend className="text-sm font-medium text-zinc-400">
                            Favourite genres
                        </legend>
                        <p className="mt-1 text-sm text-zinc-500">
                            Pick up to {MAX_FAVORITE_GENRES}. {favoriteGenres.length} chosen.
                        </p>

                        <div className="mt-4 flex flex-wrap gap-2">
                            {GENRES.map((genre) => {
                                const isSelected = favoriteGenres.includes(genre.id);

                                return (
                                    <button
                                        key={genre.id}
                                        type="button"
                                        aria-pressed={isSelected}
                                        onClick={() => handleGenreClick(genre.id)}
                                        className={`
                                            rounded-full
                                            border
                                            px-3.5
                                            py-1.5
                                            text-sm
                                            transition
                                            ${isSelected
                                                ? "border-purple-500 bg-purple-500/15 text-white"
                                                : "border-white/10 bg-white/5 text-zinc-300 hover:border-white/20"}
                                        `}
                                    >
                                        {genre.label}
                                    </button>
                                );
                            })}
                        </div>

                        <p role="status" className="mt-3 min-h-5 text-sm text-amber-300">
                            {genreNote}
                        </p>
                    </fieldset>

                    {saveError && (
                        <p role="alert" className="mt-6 text-sm text-red-400">
                            {saveError}
                        </p>
                    )}

                    {/* Actions */}
                    <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-end">
                        <button
                            type="button"
                            onClick={() => navigate("/profile")}
                            className="w-full rounded-full border border-white/10 bg-white/5 px-6 py-3 font-medium text-white shadow-lg transition duration-300 hover:border-white/20 hover:bg-white/10 sm:w-auto"
                        >
                            Cancel
                        </button>

                        <Button
                            type="submit"
                            disabled={!canSave}
                            className="w-full sm:w-auto"
                        >
                            {isSaving ? "Saving..." : "Save Changes"}
                        </Button>
                    </div>
                </form>
            </div>

            {photoUrl && (
                <PhotoCropDialog
                    imageUrl={photoUrl}
                    onCancel={closeCropDialog}
                    onSave={handlePhotoSave}
                />
            )}
        </section>
    );
}

export default EditProfile;
