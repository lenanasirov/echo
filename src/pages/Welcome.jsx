import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import Logo from "../components/common/Logo";
import Button from "../components/common/Button";
import SongSelector from "../components/memory/SongSelector";
import BioField from "../components/profile/BioField";
import GenrePicker from "../components/profile/GenrePicker";
import ProfilePhotoField from "../components/profile/ProfilePhotoField";
import { useAuth } from "../hooks/useAuth";
import { getProfileChanges, isBioTooLong } from "../utils/profile";

const STEPS = [
    {
        id: "photo",
        label: "Photo",
        title: "Add a profile photo",
        text: "Friends will recognise you in the Feed, in comments and on your profile."
    },
    {
        id: "about",
        label: "About you",
        title: "Tell friends about you",
        text: "A short bio and the genres you love most."
    },
    {
        id: "song",
        label: "Signature song",
        title: "Pick your signature song",
        text: "The song that says the most about you right now. It plays on your profile's record."
    }
];

const inputClass = "w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-white outline-none transition focus:border-purple-500";

/**
 * Optional setup right after registering: a photo, a bio and genres, and
 * a signature song, one step at a time. Every step can be skipped; each
 * saves through the same endpoints as Edit Profile, and the last step
 * opens the Feed.
 */
function Welcome() {
    const navigate = useNavigate();
    const { user, updateProfile } = useAuth();
    const headingRef = useRef(null);

    // The step is kept in the URL (?step=song), so coming back from
    // connecting Spotify, or a reload, stays on it.
    const [searchParams, setSearchParams] = useSearchParams();
    const stepIndex = Math.max(0, STEPS.findIndex((item) => item.id === searchParams.get("step")));
    const setStepIndex = (index) => setSearchParams({ step: STEPS[index].id }, { replace: true });
    const [bio, setBio] = useState(user?.bio || "");
    const [favoriteGenres, setFavoriteGenres] = useState(user?.favoriteGenres ?? []);
    const [profileSong, setProfileSong] = useState(user?.profileSong ?? null);
    const [isSaving, setIsSaving] = useState(false);
    const [saveError, setSaveError] = useState("");

    // Each new step is announced by moving focus to its title.
    useEffect(() => {
        headingRef.current?.focus();
    }, [stepIndex]);

    if (!user) {
        return null;
    }

    const step = STEPS[stepIndex];
    const isLastStep = stepIndex === STEPS.length - 1;

    const goNext = () => {
        setSaveError("");

        if (isLastStep) {
            navigate("/feed", { replace: true });
        } else {
            setStepIndex(stepIndex + 1);
        }
    };

    // Saves this step's details (only what changed), then moves on.
    const handleContinue = async () => {
        const details = step.id === "about"
            ? { bio, favoriteGenres }
            : step.id === "song"
                ? { profileSong }
                : {};

        const changes = getProfileChanges(user, {
            name: user.name,
            username: user.username,
            bio: user.bio ?? "",
            profileSong: user.profileSong ?? null,
            favoriteGenres: user.favoriteGenres ?? [],
            ...details
        });

        if (Object.keys(changes).length > 0) {
            setIsSaving(true);
            setSaveError("");

            const result = await updateProfile(changes);
            setIsSaving(false);

            if (!result.success) {
                setSaveError(result.message);
                return;
            }
        }

        goNext();
    };

    const canContinue = !isSaving && !(step.id === "about" && isBioTooLong(bio));

    return (
        <div className="min-h-screen bg-[#0B0B10] text-white">
            <header className="mx-auto flex max-w-2xl items-center justify-between px-5 pt-6 sm:px-8">
                <Logo />
                <Link
                    to="/feed"
                    replace
                    className="rounded-full px-3 py-2 text-sm text-zinc-400 transition hover:text-white"
                >
                    Set up later
                </Link>
            </header>

            <main className="mx-auto max-w-2xl px-5 pb-16 pt-8 sm:px-8">
                <p className="text-sm font-medium text-pink-300">
                    Welcome to Echo, {user.name}
                </p>

                {/* Progress */}
                <div className="mt-4">
                    <p className="text-xs uppercase tracking-[0.2em] text-zinc-500" aria-hidden="true">
                        Step {stepIndex + 1} of {STEPS.length}
                    </p>
                    <ol className="mt-3 grid grid-cols-3 gap-2" aria-label="Setup progress">
                        {STEPS.map((item, index) => (
                            <li key={item.id} aria-current={index === stepIndex ? "step" : undefined}>
                                {/* One gradient across the whole bar: each
                                    step shows its own slice of it. */}
                                <span
                                    className={`block h-1.5 rounded-full transition-colors ${
                                        index <= stepIndex
                                            ? "bg-linear-to-r from-purple-500 via-fuchsia-500 to-pink-500"
                                            : "bg-white/10"
                                    }`}
                                    style={index <= stepIndex ? {
                                        backgroundSize: `${STEPS.length * 100}% 100%`,
                                        backgroundPosition: `${(index / (STEPS.length - 1)) * 100}% 0`
                                    } : undefined}
                                    aria-hidden="true"
                                />
                                <span className={`mt-2 block text-xs ${index === stepIndex ? "text-white" : "text-zinc-500"}`}>
                                    <span className="sr-only">
                                        Step {index + 1} of {STEPS.length}:{" "}
                                    </span>
                                    {item.label}
                                    {index < stepIndex && <span className="sr-only"> (done)</span>}
                                </span>
                            </li>
                        ))}
                    </ol>
                </div>

                <section
                    className="mt-8 rounded-3xl border border-white/10 bg-[#15151D] p-5 sm:p-8"
                    aria-labelledby="welcome-step-title"
                >
                    <h1
                        id="welcome-step-title"
                        ref={headingRef}
                        tabIndex={-1}
                        className="text-3xl font-bold outline-none sm:text-4xl"
                    >
                        {step.title}
                    </h1>
                    <p className="mt-2 text-zinc-400">{step.text}</p>

                    <div className="mt-8">
                        {step.id === "photo" && <ProfilePhotoField centered />}

                        {step.id === "about" && (
                            <>
                                <label htmlFor="welcome-bio" className="text-sm font-medium text-zinc-400">
                                    Bio
                                </label>
                                <BioField
                                    id="welcome-bio"
                                    value={bio}
                                    onChange={setBio}
                                    className="mt-2"
                                    inputClassName={inputClass}
                                />

                                <div className="mt-6">
                                    <GenrePicker value={favoriteGenres} onChange={setFavoriteGenres} />
                                </div>
                            </>
                        )}

                        {step.id === "song" && (
                            <SongSelector
                                selectedSong={profileSong}
                                setSelectedSong={setProfileSong}
                            />
                        )}
                    </div>

                    {saveError && (
                        <p role="alert" className="mt-6 text-sm text-red-400">
                            {saveError}
                        </p>
                    )}

                    {/* Back on the left; Skip beside the main button on
                        the right. On phones: main button, Skip, Back. */}
                    <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                            {stepIndex > 0 && (
                                <button
                                    type="button"
                                    onClick={() => setStepIndex(stepIndex - 1)}
                                    disabled={isSaving}
                                    className="w-full rounded-full px-5 py-3 text-sm font-medium text-zinc-400 transition hover:text-white disabled:opacity-50 sm:w-auto"
                                >
                                    Back
                                </button>
                            )}
                        </div>

                        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center">
                            <button
                                type="button"
                                onClick={goNext}
                                disabled={isSaving}
                                className="rounded-full border border-white/10 bg-white/5 px-5 py-3 text-sm font-medium text-zinc-200 transition hover:border-white/20 hover:text-white disabled:opacity-50"
                            >
                                Skip
                                <span className="sr-only"> {step.label.toLowerCase()}</span>
                            </button>

                            <Button
                                type="button"
                                onClick={handleContinue}
                                disabled={!canContinue}
                                className="w-full sm:w-auto"
                            >
                                {isSaving ? "Saving..." : isLastStep ? "Finish" : "Continue"}
                            </Button>
                        </div>
                    </div>
                </section>
            </main>
        </div>
    );
}

export default Welcome;
