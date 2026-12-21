import { useCallback, useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useLocation, useNavigate } from "react-router-dom";
import { FiChevronLeft } from "react-icons/fi";

import { createMemory } from "../store/slices/memoriesSlice";
import { useAuth } from "../hooks/useAuth";
import useLocationSharing from "../hooks/useLocationSharing";
import useEchoLocation from "../hooks/useEchoLocation";
import useSpotifyPlayer from "../components/spotify/useSpotifyPlayer";
import { createClientRequestId } from "../utils/clientRequestId";
import { getMood, getMoodColor } from "../utils/moods";
import { clearDraft, loadDraft, saveDraft, saveDraftPhotos } from "../utils/echoDraft";
import EchoCamera from "../components/create/EchoCamera";
import StepProgress from "../components/create/StepProgress";
import MoodSelect from "../components/memory/MoodSelect";
import SongSelector from "../components/memory/SongSelector";
import MoodSongStrip from "../components/memory/MoodSongStrip";
import EchoPhoto from "../components/memory/EchoPhoto";
import UserAvatar from "../components/friends/UserAvatar";
import ScaleToFit from "../components/create/ScaleToFit";
import EchoPlace from "../components/create/EchoPlace";
import { CAPTION_MAX } from "../utils/printCaption";

const STEPS = ["photo", "mood", "song", "caption"];
// Where Echoes are posted from, until places can be chosen.

// The draft lives in this tab's session storage (see echoDraft.js).
const draftStorage = () => window.sessionStorage;

/** A photo kept as a data URL, back as a file to upload. */
async function toFile(dataUrl, name) {
    const blob = await (await fetch(dataUrl)).blob();
    return new File([blob], name, { type: blob.type || "image/jpeg" });
}

/** The step's question, focused when the step opens. */
function StepHeading({ headingRef, children, hint }) {
    return (
        <div>
            <h1 ref={headingRef} tabIndex={-1} className="text-[1.625rem] font-bold leading-tight tracking-tight outline-none sm:text-3xl">
                {children}
            </h1>
            {hint && <div className="mt-1.5 text-[15px] text-zinc-400">{hint}</div>}
        </div>
    );
}

/**
 * A new Echo, one step at a time: snap the photos (the back camera and a
 * selfie, with one tap), say how you feel, pick the song that sounds like
 * it, then caption it and post. Back keeps what was chosen; going back to
 * the photos takes new ones. The draft is kept in the tab, so a reload or
 * connecting Spotify mid-way comes back to the same step; posting or
 * closing forgets it.
 */
function CreateMemory() {
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const location = useLocation();
    const { user, applyStreak } = useAuth();

    // Where it's posted from, looked up as the page opens when the user
    // shares their location; it can be left out of this Echo.
    const locationSharing = useLocationSharing();
    const echoLocation = useEchoLocation(locationSharing.isOn);
    const [isPlaceLeftOut, setIsPlaceLeftOut] = useState(false);
    const place = !isPlaceLeftOut && echoLocation.status === "found" ? echoLocation.place : null;
    const { cycle } = useSelector((state) => state.echoCycle);
    const { pause } = useSpotifyPlayer();

    // One request ID per visit to this page, not per click. The server
    // assigns the memory ID; this only lets it recognize a retry. If a save
    // reaches the server but its response is lost, a retry reuses the ID
    // and the server rejects it as a duplicate instead of saving it twice.
    // A kept draft keeps its ID too.
    const [kept] = useState(() => loadDraft(draftStorage()));
    const [clientRequestId] = useState(() => kept?.clientRequestId ?? createClientRequestId());

    const [stepIndex, setStepIndex] = useState(kept?.step ?? 0);
    // The photos as data URLs: the back camera's and the selfie (or null).
    const [photos, setPhotos] = useState(kept ? { image: kept.image, selfie: kept.selfie } : null);
    const [mood, setMood] = useState(kept?.mood ?? "");
    const [song, setSong] = useState(kept?.song ?? null);
    const [caption, setCaption] = useState(kept?.caption ?? "");
    const [draftWarning, setDraftWarning] = useState("");
    const [error, setError] = useState("");
    const [isPosting, setIsPosting] = useState(false);
    // Blocks a second tap in the same frame, before the button disables.
    const isPostingRef = useRef(false);
    const headingRef = useRef(null);

    const step = STEPS[stepIndex];

    // Keep the choices as they change. The photos are kept when taken.
    useEffect(() => {
        if (photos) {
            saveDraft(draftStorage(), { step: stepIndex, mood, song, caption, clientRequestId });
        }
    }, [photos, stepIndex, mood, song, caption, clientRequestId]);

    // Each step starts at its question, for keyboards and screen readers.
    useEffect(() => {
        if (stepIndex > 0) {
            window.scrollTo(0, 0);
            headingRef.current?.focus();
        }
    }, [stepIndex]);

    const pauseSong = async () => {
        try {
            await pause();
        } catch (pauseError) {
            console.error("Failed to pause Spotify playback:", pauseError);
        }
    };

    const leave = () => {
        clearDraft(draftStorage());
        pauseSong();

        // Opened straight from a link or the home screen: the Feed, not
        // whatever was open before Echo.
        if (location.key === "default") {
            navigate("/feed", { replace: true });
        } else {
            navigate(-1);
        }
    };

    const handlePhotos = useCallback((taken) => {
        const kept = saveDraftPhotos(draftStorage(), taken);
        setDraftWarning(kept ? "" : "This Echo can't be kept if you leave the page before posting.");
        setPhotos(taken);
        setStepIndex(1);
    }, []);

    const back = () => {
        if (stepIndex === 1) {
            // Back to the camera for new photos.
            clearDraft(draftStorage());
            setPhotos(null);
        }

        setStepIndex((index) => Math.max(0, index - 1));
    };

    const next = () => setStepIndex((index) => Math.min(STEPS.length - 1, index + 1));

    const handlePost = async () => {
        if (isPostingRef.current || !photos?.image || !mood || !song) {
            return;
        }

        setError("");

        if (!cycle) {
            setError("Couldn't save your Echo. Please check your connection and try again.");
            return;
        }

        isPostingRef.current = true;
        setIsPosting(true);

        try {
            const [imageFile, selfieFile] = await Promise.all([
                toFile(photos.image, "echo.jpg"),
                photos.selfie ? toFile(photos.selfie, "selfie.jpg") : null
            ]);

            const result = await dispatch(createMemory({
                clientRequestId,
                user: {
                    id: user.id,
                    name: user.name,
                    username: user.username,
                    avatarUrl: user.avatarUrl
                },
                imageFile,
                selfieFile,
                song,
                mood,
                caption: caption.trim(),
                location: place,
                createdAt: new Date().toISOString(),
                vibeCount: 0,
                viewerVibe: null,
                vibeCounts: {},
                recentVibers: [],
                comments: []
            })).unwrap();
            applyStreak(result.streak);
        } catch (createError) {
            console.error("Failed to create memory:", createError);
            setError(
                typeof createError === "string" && createError
                    ? createError
                    : "Couldn't save your Echo. Please try again."
            );
            isPostingRef.current = false;
            setIsPosting(false);
            return;
        }

        clearDraft(draftStorage());
        await pauseSong();
        navigate("/feed");
    };

    if (step === "photo") {
        return (
            <section className="px-4 sm:px-8 sm:py-10 short:py-2">
                <EchoCamera step={1} totalSteps={STEPS.length} onPhotos={handlePhotos} onClose={leave} />
            </section>
        );
    }

    const moodInfo = getMood(mood);
    const moodColor = getMoodColor(mood);
    const canGoOn = step === "mood" ? Boolean(mood) : step === "song" ? Boolean(song) : true;
    const draft = { mood, song };

    // Post: under the steps on a phone, beside the preview on a computer.
    const postButton = (
        <button
            type="button"
            onClick={handlePost}
            disabled={isPosting}
            aria-busy={isPosting}
            className="h-13 w-full rounded-full bg-linear-to-r from-purple-500 to-pink-500 font-semibold text-white shadow-lg shadow-purple-500/25 transition hover:opacity-90 focus:outline-none focus-visible:ring-4 focus-visible:ring-purple-400/50 disabled:cursor-wait disabled:opacity-60"
        >
            {isPosting ? "Posting..." : "Post Echo"}
        </button>
    );

    return (
        <section className="px-5 pt-2 sm:px-8 sm:pt-10 short:pt-0">
            {/* On a computer the Post step puts the preview beside the
                caption, so it all fits. */}
            <div className={`mx-auto max-w-xl ${step === "caption" ? "md:max-w-3xl" : ""}`}>
                {/* Back, and where you are in the steps */}
                <div className="-mx-2 flex h-14 items-center justify-between">
                    <button
                        type="button"
                        onClick={back}
                        aria-label={stepIndex === 1 ? "Back to the camera" : "Back"}
                        className="flex h-11 w-11 items-center justify-center rounded-full text-zinc-200 transition hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-400"
                    >
                        <FiChevronLeft size={26} aria-hidden="true" />
                    </button>
                    <StepProgress step={stepIndex + 1} total={STEPS.length} />
                    <span className="w-11" />
                </div>

                {step === "mood" && (
                    <div className="mt-2">
                        <div className="mb-5 flex items-end short:hidden">
                            <img
                                src={photos.image}
                                alt="Your photo"
                                className="h-16 w-12 -rotate-3 rounded-xl object-cover shadow-lg shadow-black/50"
                            />
                            {photos.selfie && (
                                <img
                                    src={photos.selfie}
                                    alt="Your selfie"
                                    className="-ml-3 h-10 w-10 rotate-6 rounded-full object-cover shadow-lg shadow-black/50 ring-4 ring-[#15151D]"
                                />
                            )}
                        </div>
                        {draftWarning && (
                            <p className="mb-3 text-sm text-amber-300">{draftWarning}</p>
                        )}
                        <StepHeading headingRef={headingRef}>What's your mood right now?</StepHeading>
                        <div className="mt-4">
                            <MoodSelect value={mood} onChange={setMood} legend="Your mood" legendClassName="sr-only" />
                        </div>
                    </div>
                )}

                {step === "song" && (
                    <div className="mt-2">
                        <StepHeading
                            headingRef={headingRef}
                            hint={(
                                <>
                                    <span className="font-semibold" style={{ color: moodColor }}>
                                        {moodInfo.emoji} {moodInfo.name}
                                    </span>
                                    {" · "}pick its soundtrack
                                </>
                            )}
                        >
                            Which song feels like this?
                        </StepHeading>

                        <SongSelector selectedSong={song} setSelectedSong={setSong} showSelected={false} />

                        {/* Not on a short screen: the Post step shows it too */}
                        {song && (
                            <div className="mt-5 short:hidden">
                                <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-zinc-500">
                                    How it will look
                                </p>
                                <MoodSongStrip memory={draft} />
                            </div>
                        )}
                    </div>
                )}

                {step === "caption" && (
                    <div className="mt-2 md:grid md:grid-cols-[auto_minmax(0,22rem)] md:grid-rows-[1fr_auto_auto_1fr] md:items-start md:justify-center md:gap-x-12">
                        {/* On a computer: the print, with the caption beside it,
                            centred on it, like the camera step. */}
                        <div className="md:col-start-2 md:row-start-2">
                            <StepHeading headingRef={headingRef}>Caption this moment</StepHeading>
                        </div>

                        <div className="md:col-start-2 md:row-start-3">
                            {/* The caption: on a phone above the preview, on a computer
                                beside it. It shows on the print as it's typed, so
                                it needs no explaining; the count shows once typing. */}
                            <div className="mt-5 flex items-center gap-3 rounded-2xl border border-white/10 bg-[#15151D] pr-4 transition focus-within:border-purple-500">
                                <label htmlFor="echo-caption" className="sr-only">Caption (optional)</label>
                                <input
                                    id="echo-caption"
                                    type="text"
                                    value={caption}
                                    onChange={(event) => setCaption(event.target.value)}
                                    placeholder="Add a caption (optional)"
                                    maxLength={CAPTION_MAX}
                                    autoComplete="off"
                                    className="h-13 min-w-0 flex-1 bg-transparent pl-4 text-base sm:text-[15px] text-white outline-none placeholder:text-zinc-500"
                                />
                                {caption && (
                                    <span className={`shrink-0 text-xs tabular-nums ${caption.length >= CAPTION_MAX ? "text-amber-300" : "text-zinc-500"}`}>
                                        <span className="sr-only">Characters: </span>
                                        {caption.length}/{CAPTION_MAX}
                                    </span>
                                )}
                            </div>

                            <EchoPlace
                                sharing={locationSharing}
                                echoLocation={echoLocation}
                                isLeftOut={isPlaceLeftOut}
                                onLeaveOut={setIsPlaceLeftOut}
                            />

                            {error && (
                                <p role="alert" className="mt-4 text-sm text-red-400">{error}</p>
                            )}

                            <div className="mt-6 hidden md:block">{postButton}</div>
                        </div>

                        {/* The Echo as it will look in the Feed: your name and
                            the place on top, the caption handwritten as you
                            type, and the song on the paper. On a computer it is
                            shown at phone size beside the caption, scaled
                            down if the window is too short for it. */}
                        <ScaleToFit
                            className="mt-5 md:col-start-1 md:row-span-4 md:row-start-1 md:mt-0 md:max-h-[calc(100dvh-10.5rem)]"
                            innerClassName="md:w-80"
                        >
                            <EchoPhoto
                                image={photos.image}
                                selfie={photos.selfie}
                                caption={caption}
                                alt="Your photo"
                                header={
                                    <div className="flex min-w-0 flex-1 items-center gap-2">
                                        <UserAvatar user={user} size="xs" />
                                        <span className="truncate text-sm font-semibold text-[#26263A]">{user?.name}</span>
                                        <span className="ml-auto shrink-0 truncate pr-[0.2em] font-hand text-base font-semibold text-zinc-500">
                                            {place ? `${place} · now` : "now"}
                                        </span>
                                    </div>
                                }
                            >
                                <div className="echo-paper pb-3">
                                    <MoodSongStrip memory={draft} onPaper />
                                </div>
                            </EchoPhoto>
                        </ScaleToFit>
                    </div>
                )}

                {/* Next, or Post: kept in reach at the bottom, over a fade */}
                <div className={`sticky bottom-0 -mx-5 mt-6 bg-linear-to-t from-[#0B0B10] from-60% to-transparent px-5 pt-6 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:mx-0 sm:px-0 sm:pb-6 short:mt-3 short:pt-3 short:pb-4 ${step === "caption" ? "md:hidden" : ""}`}>
                    {step === "caption" ? postButton : (
                        <button
                            type="button"
                            onClick={next}
                            disabled={!canGoOn}
                            className="h-13 w-full rounded-full bg-linear-to-r from-purple-500 to-pink-500 font-semibold text-white shadow-lg shadow-purple-500/25 transition hover:opacity-90 focus:outline-none focus-visible:ring-4 focus-visible:ring-purple-400/50 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                            {step === "mood" && !mood ? "Pick a mood" : step === "song" && !song ? "Pick a song" : "Next"}
                        </button>
                    )}
                </div>
            </div>
        </section>
    );
}

export default CreateMemory;
