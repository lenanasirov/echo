import { useId, useRef, useState } from "react";
import { FiChevronDown, FiLock, FiTrash2 } from "react-icons/fi";

import { getMood, getMoodColor } from "../../utils/moods";
import ConfirmDialog from "../common/ConfirmDialog";
import MoodSelect from "./MoodSelect";
import MoodSongStrip from "./MoodSongStrip";
import SongSelector from "./SongSelector";
import EchoPhoto from "./EchoPhoto";
import { CAPTION_MAX } from "../../utils/printCaption";


function SectionLabel({ children, id }) {
    return (
        <h2 id={id} className="text-xs font-semibold uppercase tracking-[0.14em] text-zinc-500">
            {children}
        </h2>
    );
}

// Enough to tell two songs apart
const songKey = (song) => (song ? [song.id ?? song.spotifyId ?? "", song.title, song.artist].join("|") : "");

// The caption's count shows from here on, as it nears the limit.
const COUNT_FROM = CAPTION_MAX - 10;

const CHANGE_BUTTON = "text-sm font-semibold text-purple-300 transition hover:text-white focus:outline-none focus-visible:rounded focus-visible:ring-2 focus-visible:ring-purple-400";

/**
 * Editing an Echo: its mood, song and caption. The photos stay as they
 * were posted. The mood and song show as they are, each opening its picker.
 * Save, at the top (which stays in view) and at the bottom, sends the
 * changes once there are any; Delete Echo removes it after asking, and
 * Cancel asks first when there are changes. On a computer the print
 * stands on the left and the fields on the right, like Create's caption
 * step.
 */
function EditEchoForm({ memory, imageUrl, onSave, onCancel, onDelete, error = "" }) {
    const formId = useId();
    const [mood, setMood] = useState(() => {
        // A mood that is no longer offered starts empty, so a current one is picked.
        const known = getMood(memory?.mood);
        return known.known ? known.id : "";
    });
    const [song, setSong] = useState(memory?.song?.title ? memory.song : null);
    const [caption, setCaption] = useState(memory?.caption ?? "");
    const [isMoodOpen, setIsMoodOpen] = useState(() => !getMood(memory?.mood).known);
    const [isSongOpen, setIsSongOpen] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [isConfirmingDiscard, setIsConfirmingDiscard] = useState(false);
    const isSavingRef = useRef(false);

    const moodInfo = getMood(mood);
    const moodColor = getMoodColor(mood);
    const isChanged = mood !== (getMood(memory?.mood).known ? getMood(memory?.mood).id : "")
        || songKey(song) !== songKey(memory?.song?.title ? memory.song : null)
        || caption.trim() !== (memory?.caption ?? "").trim();
    const canSave = Boolean(mood && song) && isChanged && !isSaving;

    const handleSubmit = async (event) => {
        event.preventDefault();

        if (!canSave || isSavingRef.current) {
            return;
        }

        isSavingRef.current = true;
        setIsSaving(true);

        try {
            await onSave({ mood, song, caption: caption.trim() });
        } finally {
            // On success the page goes back; on failure the user can try again.
            isSavingRef.current = false;
            setIsSaving(false);
        }
    };

    // Leaving with changes asks first, so they aren't lost by accident.
    const handleCancel = () => {
        if (isChanged && !isSaving) {
            setIsConfirmingDiscard(true);
        } else {
            onCancel();
        }
    };

    const handleDelete = async () => {
        setIsDeleting(true);

        try {
            await onDelete();
        } catch {
            setIsDeleting(false);
            setIsConfirmingDelete(false);
        }
    };

    return (
        <form
            id={formId}
            onSubmit={handleSubmit}
            // Enter in the song search looks for songs; it doesn't save.
            onKeyDown={(event) => {
                if (event.key === "Enter" && event.target.tagName === "INPUT") {
                    event.preventDefault();
                }
            }}
            className="mx-auto max-w-xl md:max-w-3xl"
        >
            {/* Cancel, the title and Save, kept in view while scrolling */}
            <div className="sticky top-0 z-20 -mx-1 flex h-14 items-center justify-between bg-[#0B0B10]/90 backdrop-blur-md">
                <button type="button" onClick={handleCancel} className="rounded-full px-2 py-2 text-[15px] text-zinc-400 transition hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-400">
                    Cancel
                </button>
                <h1 className="text-[17px] font-semibold">Edit Echo</h1>
                <button
                    type="submit"
                    disabled={!canSave}
                    aria-busy={isSaving}
                    className="rounded-full px-2 py-2 text-[15px] font-semibold text-purple-300 transition hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 disabled:cursor-not-allowed disabled:text-zinc-600"
                >
                    {isSaving ? "Saving..." : "Save"}
                </button>
            </div>

            <div className="md:mt-6 md:grid md:grid-cols-[auto_minmax(0,26rem)] md:items-start md:justify-center md:gap-x-12">
                {/* The photo, as posted: on a computer it stays beside the fields */}
                {imageUrl && (
                    <div className="mx-auto mt-2 w-48 sm:w-56 md:sticky md:top-20 md:mt-0 md:w-72">
                        <EchoPhoto image={imageUrl} date={memory.createdAt} selfie={memory.selfie} caption={caption} alt={memory.caption || "Your Echo's photo"} />
                        <p className="mt-2 flex items-center justify-center gap-1.5 text-xs text-zinc-500">
                            <FiLock size={12} aria-hidden="true" />
                            The photos stay as they were
                        </p>
                    </div>
                )}

                <div className="min-w-0">
                    {/* Mood */}
                    <section className="mt-6 md:mt-0" aria-labelledby={`${formId}-mood`}>
                        <SectionLabel id={`${formId}-mood`}>Mood</SectionLabel>
                        <button
                            type="button"
                            onClick={() => setIsMoodOpen((open) => !open)}
                            aria-expanded={isMoodOpen}
                            aria-label={moodInfo.name ? `Mood: ${moodInfo.name}. Change mood` : "Pick a mood"}
                            className="mt-2 flex h-13 w-full items-center gap-3 rounded-2xl px-4 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-400"
                            style={{
                                backgroundColor: moodColor ? `${moodColor}1F` : "rgba(255,255,255,0.05)",
                                boxShadow: `inset 0 0 0 1px ${moodColor ? `${moodColor}59` : "rgba(255,255,255,0.1)"}`
                            }}
                        >
                            <span aria-hidden="true" className="text-2xl leading-none">{moodInfo.emoji}</span>
                            <span className="font-semibold" style={{ color: moodColor ?? "#a1a1aa" }}>
                                {moodInfo.name || "Pick a mood"}
                            </span>
                            <FiChevronDown aria-hidden="true" className={`ml-auto text-zinc-500 transition ${isMoodOpen ? "rotate-180" : ""}`} />
                        </button>
                        {isMoodOpen && (
                            <div className="mt-3">
                                <MoodSelect value={mood} onChange={setMood} legend="Your mood" legendClassName="sr-only" />
                            </div>
                        )}
                    </section>

                    {/* Song */}
                    <section className="mt-6" aria-labelledby={`${formId}-song`}>
                        <div className="flex items-baseline justify-between">
                            <SectionLabel id={`${formId}-song`}>Song</SectionLabel>
                            <button type="button" onClick={() => setIsSongOpen((open) => !open)} aria-expanded={isSongOpen} className={CHANGE_BUTTON}>
                                {isSongOpen ? "Done" : "Change"}
                            </button>
                        </div>
                        <div className="mt-2">
                            {song ? (
                                <MoodSongStrip memory={{ mood, song }} />
                            ) : (
                                <p className="rounded-2xl border border-dashed border-white/15 p-4 text-sm text-zinc-400">No song yet. Pick one.</p>
                            )}
                        </div>
                        {(isSongOpen || !song) && (
                            <SongSelector selectedSong={song} setSelectedSong={setSong} showSelected={false} />
                        )}
                    </section>

                    {/* Caption */}
                    <section className="mt-6">
                        <label htmlFor={`${formId}-caption`} className="text-xs font-semibold uppercase tracking-[0.14em] text-zinc-500">
                            Caption
                        </label>
                        <input
                            id={`${formId}-caption`}
                            type="text"
                            value={caption}
                            onChange={(event) => setCaption(event.target.value)}
                            placeholder="What makes this moment special?"
                            maxLength={CAPTION_MAX}
                            autoComplete="off"
                            className="mt-2 w-full rounded-2xl border border-white/10 bg-[#15151D] p-4 text-base sm:text-[15px] text-white outline-none transition placeholder:text-zinc-500 focus:border-purple-500"
                        />
                        {caption.length >= COUNT_FROM && (
                            <p className={`mt-1 text-right text-sm tabular-nums ${caption.length >= CAPTION_MAX ? "text-amber-300" : "text-zinc-500"}`}>
                                <span className="sr-only">Characters: </span>
                                {caption.length > CAPTION_MAX
                                    ? `${caption.length}/${CAPTION_MAX}: shorten it to write it on the print`
                                    : `${caption.length}/${CAPTION_MAX}`}
                            </p>
                        )}
                    </section>

                    {error && (
                        <p role="alert" className="mt-4 text-sm text-red-400">{error}</p>
                    )}

                    {/* Save at the end of the form too, then Delete, quieter */}
                    <div className="mt-8 flex flex-col items-center gap-2 pb-[env(safe-area-inset-bottom)]">
                        <button
                            type="submit"
                            disabled={!canSave}
                            aria-busy={isSaving}
                            className="h-12 w-full rounded-full bg-linear-to-r from-purple-500 to-pink-500 text-[15px] font-semibold text-white shadow-lg shadow-purple-500/20 transition hover:opacity-90 focus:outline-none focus-visible:ring-4 focus-visible:ring-purple-400/50 disabled:cursor-not-allowed disabled:opacity-35 disabled:shadow-none"
                        >
                            {isSaving ? "Saving..." : "Save changes"}
                        </button>
                        <button
                            type="button"
                            onClick={() => setIsConfirmingDelete(true)}
                            className="flex items-center justify-center gap-2 rounded-full px-4 py-3 text-[15px] font-medium text-red-400 transition hover:text-red-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
                        >
                            <FiTrash2 size={17} aria-hidden="true" />
                            Delete Echo
                        </button>
                    </div>

                </div>
            </div>

            <ConfirmDialog
                open={isConfirmingDiscard}
                title="Discard changes?"
                description="Your edits to this Echo won't be saved."
                confirmLabel="Discard"
                cancelLabel="Keep editing"
                onConfirm={() => {
                    setIsConfirmingDiscard(false);
                    onCancel();
                }}
                onCancel={() => setIsConfirmingDiscard(false)}
            />

            <ConfirmDialog
                open={isConfirmingDelete}
                title="Delete this Echo?"
                description="Its photo, vibes and comments go with it. This can't be undone."
                confirmLabel="Delete Echo"
                pendingLabel="Deleting..."
                isPending={isDeleting}
                onConfirm={handleDelete}
                onCancel={() => setIsConfirmingDelete(false)}
            />
        </form>
    );
}

export default EditEchoForm;
