import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { FiX } from "react-icons/fi";

import { getFromStorage, saveToStorage } from "../../utils/storage";
import { useRecaps } from "../../hooks/useRecaps";
import { getFeedBannerKey, getFeedBannerState } from "../../utils/recap";

// The banner's record. On the reveal it spins and pulses on four beats,
// and each beat sends musical notes flying out of it in a wave. Times in
// seconds.
const BEATS = [0.4, 1.0, 1.6, 2.2];
const REVEAL = BEATS.at(-1) + 1.2;
const NOTE_SYMBOLS = ["♪", "♫", "♬"];
const NOTE_COLORS = ["text-white", "text-pink-300", "text-purple-200"];

// Grows to 1.12 on each beat and settles back.
const PULSE = (() => {
    const values = [1];
    const times = [0];

    BEATS.forEach((beat) => {
        values.push(1, 1.12, 1);
        times.push(beat / REVEAL, (beat + 0.08) / REVEAL, (beat + 0.4) / REVEAL);
    });

    values.push(1);
    times.push(1);

    return { values, times };
})();

// Six notes per beat, one after another. Each climbs at an angle out of
// the record to just above the banner's top edge, clear of the text, then
// rides a small wave along that edge, nearly to the banner's far end. Alternate beats start the
// wave the other way, so the streams weave together.
const NOTES_PER_BEAT = 6;
const NOTES = BEATS.flatMap((beat, beatIndex) => Array.from({ length: NOTES_PER_BEAT }, (_, index) => {
    // How far along the banner the note ends, from the record to its end.
    const across = 0.62 + index * 0.065;
    const rise = 85 + (index % 3) * 10;
    const swing = (beatIndex % 2 === 0 ? -1 : 1) * (5 + (index % 3) * 3);

    return {
        key: `${beat}:${index}`,
        symbol: NOTE_SYMBOLS[(beatIndex + index) % NOTE_SYMBOLS.length],
        color: NOTE_COLORS[(beatIndex * 2 + index) % NOTE_COLORS.length],
        delay: beat + index * 0.07,
        // Up and to the right at an angle, then along the top edge.
        x: [0, 0.1, 0.22, 0.46, 0.72, 1].map((step) => `${(step * across * 100).toFixed(1)}%`),
        y: [0, -rise * 0.6, -rise, swing - rise, -swing - rise, swing * 0.5 - rise]
    };
}));

function Record({ animate }) {
    return (
        <motion.span
            className="absolute inset-0 rounded-full shadow-lg shadow-black/50 ring-1 ring-white/15"
            style={{ background: "repeating-radial-gradient(circle, #121218 0 1.5px, #23232d 1.5px 3px)" }}
            animate={animate ? { rotate: [0, 1080], scale: PULSE.values } : undefined}
            transition={{
                rotate: { duration: REVEAL, ease: [0.3, 0, 0.3, 1] },
                scale: { duration: REVEAL, times: PULSE.times, ease: "easeOut" }
            }}
        >
            {/* A glint turns with the record, so the spin is visible (the
                grooves look the same at every angle). */}
            <span
                className="absolute inset-0 rounded-full"
                style={{ background: "conic-gradient(transparent 0 15%, rgba(255,255,255,0.18) 22%, transparent 30% 65%, rgba(255,255,255,0.12) 72%, transparent 80%)" }}
            />
            <span className="absolute inset-[32%] rounded-full bg-linear-to-br from-purple-500 to-pink-500" />
            <span className="absolute left-1/2 top-1/2 h-1 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#0B0B10]" />
        </motion.span>
    );
}

// A strip from the record's centre to the right edge of the banner's
// content (100cqw is the content's width; the record's centre is 32px
// in on phones, 36px wider). Each note rides a full-width track across it, so a track's x in %
// is how far along the banner the note is, whatever the banner's width.
// The tracks themselves would stick out past the banner, so the strip
// clips sideways.
function FlyingNotes() {
    return (
        <div className="pointer-events-none absolute left-1/2 top-1/2 h-0 w-[calc(100cqw-32px)] overflow-x-clip sm:w-[calc(100cqw-36px)] @max-[15rem]:w-[50cqw]" aria-hidden="true">
            {NOTES.map((note) => (
                <motion.div
                    key={note.key}
                    className="absolute left-0 top-0 w-full"
                    initial={{ x: "0%" }}
                    animate={{ x: note.x }}
                    transition={{ duration: 2, delay: note.delay, ease: "linear" }}
                >
                    <motion.span
                        className={`absolute -left-2 -top-3 text-xl font-bold ${note.color}`}
                        initial={{ y: 0, opacity: 0, scale: 0.4 }}
                        animate={{ y: note.y, opacity: [0, 1, 1, 1, 0.8, 0], scale: [0.4, 1, 1, 1, 1, 0.8], rotate: [0, -12, 0, 12, 0, -8] }}
                        transition={{ duration: 2, delay: note.delay, ease: "linear" }}
                    >
                        {note.symbol}
                    </motion.span>
                </motion.div>
            ))}
        </div>
    );
}

// Soft colour blobs that drift around inside the banner, each on its own
// path and pace so the mix keeps changing. Positions are % of the blob.
const BLOBS = [
    { color: "bg-purple-500", x: ["-20%", "90%", "40%", "-20%"], y: ["-30%", "10%", "-50%", "-30%"], duration: 11 },
    { color: "bg-pink-500", x: ["120%", "10%", "70%", "120%"], y: ["-10%", "-60%", "0%", "-10%"], duration: 14 },
    { color: "bg-fuchsia-500", x: ["50%", "130%", "-10%", "50%"], y: ["-60%", "-20%", "-20%", "-60%"], duration: 17 },
    { color: "bg-indigo-500", x: ["100%", "30%", "-30%", "100%"], y: ["0%", "-40%", "-10%", "0%"], duration: 20 }
];

function MovingGradient({ still }) {
    return (
        <div className="absolute inset-0" aria-hidden="true">
            <div className="absolute inset-0 bg-linear-to-r from-purple-600/40 via-pink-500/30 to-indigo-600/40" />
            {!still && BLOBS.map((blob) => (
                <motion.div
                    key={blob.color}
                    className={`absolute left-0 top-0 h-64 w-1/2 rounded-full opacity-70 blur-3xl ${blob.color}`}
                    initial={{ x: blob.x[0], y: blob.y[0] }}
                    animate={{ x: blob.x, y: blob.y, scale: [1, 1.25, 0.9, 1] }}
                    transition={{ duration: blob.duration, ease: "easeInOut", repeat: Infinity }}
                />
            ))}
        </div>
    );
}

function Banner({ userId, recap }) {
    const storageKey = getFeedBannerKey(userId, recap.year);
    const [stored, setStored] = useState(() => getFromStorage(storageKey));
    // Decided once, so the reveal plays through even after it is recorded.
    const [reveal] = useState(() => Boolean(getFeedBannerState(recap, stored)?.reveal));
    const reduceMotion = useReducedMotion();
    const banner = getFeedBannerState(recap, stored);

    useEffect(() => {
        if (reveal) {
            saveToStorage(storageKey, { ...getFromStorage(storageKey), revealSeen: true });
        }
    }, [reveal, storageKey]);

    if (!banner) {
        return null;
    }

    const close = () => {
        const next = { ...stored, revealSeen: true, dismissed: banner.phase };
        saveToStorage(storageKey, next);
        setStored(next);
    };

    const isComplete = banner.phase === "complete";
    const animate = reveal && !reduceMotion;

    return (
        <motion.div
            initial={reveal ? (reduceMotion ? { opacity: 0 } : { opacity: 0, y: -16, scale: 0.96 }) : false}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={reduceMotion ? { duration: 0.3 } : { type: "spring", stiffness: 160, damping: 18 }}
            className="relative mt-8"
            role="region"
            aria-label={`Your ${banner.year} Sound Journey`}
        >
            <div className="@container relative rounded-3xl border border-purple-500/30 p-6 sm:p-7">
                {/* Only the background is clipped, so notes can fly out over the top. */}
                <div className="absolute inset-0 overflow-hidden rounded-3xl" aria-hidden="true">
                    <MovingGradient still={reduceMotion} />
                    <div className="absolute inset-0 bg-[#15151D]/50" />
                </div>

                {/* Phones: the record beside the title and subtitle, the button
                    full width below. Wider: all in one row. Very narrow
                    (under 15rem of content): stacked and centred. */}
                <div className="relative grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-1 @max-[15rem]:grid-cols-1 @max-[15rem]:justify-items-center @max-[15rem]:gap-y-2 @max-[15rem]:text-center sm:grid-cols-[auto_1fr_auto] sm:gap-x-5 sm:pr-10">
                    <span className="relative row-span-2 h-16 w-16 shrink-0 sm:h-18 sm:w-18 @max-[15rem]:row-span-1" aria-hidden="true">
                        {animate && <FlyingNotes />}
                        <Record animate={animate} />
                    </span>

                    <p className="relative self-end pr-6 text-lg font-bold leading-snug text-pretty text-white sm:pr-0 sm:text-xl @max-[15rem]:pr-0">
                        {isComplete
                            ? `Your complete ${banner.year} Sound Journey`
                            : `Your ${banner.year} Sound Journey is here`}
                    </p>
                    <p className="relative col-start-2 self-start text-sm text-pretty text-zinc-300 @max-[15rem]:col-start-1">
                        {isComplete
                            ? `Every song, mood and moment of ${banner.year}.`
                            : "Your year in songs, moods and moments, so far."}
                    </p>

                    <Link
                        to={`/recap/${banner.year}`}
                        className="col-span-2 mt-4 inline-flex items-center justify-center rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-[#0B0B10] transition hover:scale-105 sm:col-span-1 sm:col-start-3 sm:row-span-2 sm:row-start-1 sm:mt-0 @max-[15rem]:col-span-1 @max-[15rem]:justify-self-stretch"
                    >
                        {isComplete ? "Watch it" : "Watch now"}
                    </Link>
                </div>

                <button
                    type="button"
                    onClick={close}
                    className="absolute right-2 top-2 rounded-full p-1.5 text-zinc-300 sm:right-3 sm:top-3 sm:p-2 transition hover:bg-white/10 hover:text-white"
                    aria-label={`Hide the ${banner.year} Sound Journey`}
                >
                    <FiX className="h-5 w-5" />
                </button>
            </div>
        </motion.div>
    );
}

/**
 * The Sound Journey banner at the top of the Feed (issue #41). Shown from
 * December 1 to January 31 until closed; the first time, it arrives with a
 * reveal animation. What was seen and closed is remembered per browser.
 */
function SoundJourneyBanner({ userId }) {
    const recaps = useRecaps(userId);
    // The server lists years newest first; only one is in the Feed at a time.
    const recap = recaps?.find((entry) => entry.inFeed);

    if (!recap) {
        return null;
    }

    return <Banner key={`${userId}:${recap.year}`} userId={userId} recap={recap} />;
}

export default SoundJourneyBanner;
