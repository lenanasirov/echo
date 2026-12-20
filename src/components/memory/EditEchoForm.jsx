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

const CHANGE_BUTTON = "text-sm font-semibold text-purple-300 transition hover:text-white focus:outline-none focus-visible:rounded focus-visible:ring-2 focus-visible:ring-purple-400";

/**
 * Editing an Echo: its mood, song and caption. The photos stay as they
 * were posted. The mood and song show as they are, each opening its picker;
 * Save sends the changes, and Delete Echo removes it after asking.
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
    const isSavingRef = useRef(false);

    const moodInfo = getMood(mood);
    const moodColor = getMoodColor(mood);
    const canSave = Boolean(mood && song) && !isSaving;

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
            className="mx-auto max-w-xl"
        >
            {/* Cancel, the title and Save */}
            <div className="-mx-1 flex h-14 items-center justify-between">
                <button type="button" onClick={onCancel} className="rounded-full px-2 py-2 text-[15px] text-zinc-400 transition hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-400">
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

            {/* The photo, as posted */}
            {imageUrl && (
                <div className="mx-auto mt-2 w-48 sm:w-56">
                    <EchoPhoto image={imageUrl} selfie={memory.selfie} caption={caption} alt={memory.caption || "Your Echo's photo"} />
                    <p className="mt-2 flex items-center justify-center gap-1.5 text-xs text-zinc-500">
                        <FiLock size={12} aria-hidden="true" />
                        The photos stay as they were
                    </p>
                </div>
            )}

            {/* Mood */}
            <section className="mt-6" aria-labelledby={`${formId}-mood`}>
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
                <p className={`mt-1 text-right text-sm ${caption.length > CAPTION_MAX ? "text-amber-300" : "text-zinc-500"}`}>
                    {caption.length > CAPTION_MAX
                        ? `${caption.length}/${CAPTION_MAX}: shorten it to write it on the print`
                        : `${caption.length}/${CAPTION_MAX}`}
                </p>
            </section>

            {error && (
                <p role="alert" className="mt-4 text-sm text-red-400">{error}</p>
            )}

            {/* Delete */}
            <div className="mt-10 pb-[env(safe-area-inset-bottom)]">
                <button
                    type="button"
                    onClick={() => setIsConfirmingDelete(true)}
                    className="flex h-12 w-full items-center justify-center gap-2 rounded-full border border-red-400/40 text-[15px] font-semibold text-red-400 transition hover:bg-red-500/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
                >
                    <FiTrash2 size={17} aria-hidden="true" />
                    Delete Echo
                </button>
            </div>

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
