import { useState } from "react";
import { useNavigate } from "react-router-dom";

import Button from "../components/common/Button";
import SongSelector from "../components/memory/SongSelector";
import BioField from "../components/profile/BioField";
import GenrePicker from "../components/profile/GenrePicker";
import ProfilePhotoField from "../components/profile/ProfilePhotoField";
import VibeSelfiesField from "../components/profile/VibeSelfiesField";
import { useAuth } from "../hooks/useAuth";
import {
    USERNAME_MAX_LENGTH,
    USERNAME_RULE,
    getProfileChanges,
    isBioTooLong,
    isValidUsername
} from "../utils/profile";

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
    const { user, updateProfile } = useAuth();

    const [name, setName] = useState(user?.name || "");
    const [username, setUsername] = useState(user?.username || "");
    const [bio, setBio] = useState(user?.bio || "");
    const [profileSong, setProfileSong] = useState(user?.profileSong ?? null);
    const [favoriteGenres, setFavoriteGenres] = useState(user?.favoriteGenres ?? []);

    const [isSaving, setIsSaving] = useState(false);
    const [saveError, setSaveError] = useState("");

    if (!user) {
        return null;
    }

    const isUsernameValid = isValidUsername(username, user?.username ?? null);
    const canSave = name.trim() && isUsernameValid && !isBioTooLong(bio) && !isSaving;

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

                        <div className="mt-4">
                            <ProfilePhotoField />
                        </div>
                    </div>

                    <div className="my-8 border-t border-white/10" />

                    {/* Vibe selfies */}
                    <div role="group" aria-labelledby="vibes-heading" aria-describedby="vibes-note">
                        <SectionLabel id="vibes-heading">Vibe selfies</SectionLabel>
                        <p id="vibes-note" className="mt-1 text-sm text-zinc-500">
                            Take a selfie making each face. When you react with it, friends see your selfie.
                        </p>
                        <VibeSelfiesField />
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
                            maxLength={Math.max(USERNAME_MAX_LENGTH, user?.username?.length ?? 0)}
                            autoCapitalize="none"
                            autoCorrect="off"
                            spellCheck="false"
                            aria-invalid={!isUsernameValid}
                            aria-describedby="username-rule"
                            className={inputClass}
                        />
                        <p
                            id="username-rule"
                            className={`mt-2 text-xs ${isUsernameValid ? "text-zinc-500" : "text-red-400"}`}
                        >
                            {USERNAME_RULE}
                        </p>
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
                        <BioField
                            value={bio}
                            onChange={setBio}
                            inputClassName={inputClass}
                        />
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
                    <GenrePicker value={favoriteGenres} onChange={setFavoriteGenres} />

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

        </section>
    );
}

export default EditProfile;
