import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { FiX } from "react-icons/fi";

import { getFromStorage, saveToStorage } from "../../utils/storage";
import { useRecaps } from "../../hooks/useRecaps";
import { getFeedBannerKey, getFeedBannerState } from "../../utils/recap";
import RecordDisc from "./RecordDisc";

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
        <RecordDisc
            animate={animate ? { rotate: [0, 1080], scale: PULSE.values } : undefined}
            transition={{
                rotate: { duration: REVEAL, ease: [0.3, 0, 0.3, 1] },
                scale: { duration: REVEAL, times: PULSE.times, ease: "easeOut" }
            }}
        />
    );
}

// A strip from the record's centre to the right edge of the banner's
// content (100cqw is the content's width; the record's centre is 32px
// in on phones, 36px wider). Each note rides a full-width track across
// it, so a track's x in % is how far along the banner the note is, whatever the banner's width.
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
// Each blob is a radial gradient that fades to clear at its edge, not a
// blurred shape: Safari on iPhone cuts a blur off at the edge of a moving
// element's box, which showed as hard vertical lines.
const BLOBS = [
    { color: "#a855f7", x: ["-20%", "90%", "40%", "-20%"], y: ["-30%", "10%", "-50%", "-30%"], duration: 11 },
    { color: "#ec4899", x: ["120%", "10%", "70%", "120%"], y: ["-10%", "-60%", "0%", "-10%"], duration: 14 },
    { color: "#d946ef", x: ["50%", "130%", "-10%", "50%"], y: ["-60%", "-20%", "-20%", "-60%"], duration: 17 },
    { color: "#6366f1", x: ["100%", "30%", "-30%", "100%"], y: ["0%", "-40%", "-10%", "0%"], duration: 20 }
];

function MovingGradient({ still }) {
    return (
        <div className="absolute inset-0" aria-hidden="true">
            <div className="absolute inset-0 bg-linear-to-r from-purple-600/40 via-pink-500/30 to-indigo-600/40" />
            {!still && BLOBS.map((blob) => (
                <motion.div
                    key={blob.color}
                    className="absolute left-0 top-0 h-[200%] w-[60%] opacity-80"
                    style={{ background: `radial-gradient(closest-side, ${blob.color}, ${blob.color}00)` }}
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

                {/* Phones: the record beside the title and subtitle, with a
                    full-width button below. Wider: record, words and button
                    in one row. Very narrow (under 15rem of content): stacked
                    and centred. */}
                <div className="relative grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-1 @max-[15rem]:grid-cols-1 @max-[15rem]:justify-items-center @max-[15rem]:gap-y-2 @max-[15rem]:text-center @xl:grid-cols-[auto_1fr_auto] @xl:gap-x-5 @xl:pr-10">
                    <span className="relative col-start-1 row-span-2 row-start-1 h-16 w-16 shrink-0 self-center sm:h-18 sm:w-18 @max-[15rem]:row-span-1" aria-hidden="true">
                        {animate && <FlyingNotes />}
                        <Record animate={animate} />
                    </span>

                    <p className="relative col-start-2 row-start-1 self-end pr-8 text-lg font-bold leading-snug text-pretty text-white sm:text-xl @max-[15rem]:col-start-1 @max-[15rem]:row-start-auto @max-[15rem]:pr-0 @xl:pr-0">
                        {isComplete
                            ? `Your complete ${banner.year} Sound Journey`
                            : `Your ${banner.year} Sound Journey is here`}
                    </p>
                    <p className="relative col-start-2 row-start-2 self-start text-sm text-pretty text-zinc-300 @max-[15rem]:col-start-1 @max-[15rem]:row-start-auto">
                        {isComplete
                            ? `Every song, mood and moment of ${banner.year}.`
                            : "Your year in songs, moods and moments, so far."}
                    </p>

                    <Link
                        to={`/recap/${banner.year}`}
                        className="col-span-2 row-start-3 mt-4 inline-flex items-center justify-center justify-self-stretch rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-[#0B0B10] transition hover:scale-105 @max-[15rem]:col-span-1 @max-[15rem]:row-start-auto @xl:col-span-1 @xl:col-start-3 @xl:row-span-2 @xl:row-start-1 @xl:mt-0 @xl:justify-self-auto"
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
