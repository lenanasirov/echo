import { useEffect, useRef } from "react";

import UserAvatar from "../friends/UserAvatar";

// The album art blurred into a soft circle: solid behind the record,
// gone at its edge.
const ALBUM_GLOW_MASK = {
    WebkitMaskImage: "radial-gradient(circle closest-side, #000 45%, transparent 100%)",
    maskImage: "radial-gradient(circle closest-side, #000 45%, transparent 100%)"
};

/**
 * A soft glow that breathes around the record while the signature song
 * plays, in the colours of the song's album art (pink without art). It
 * fills its parent (size it like the record) and is drawn behind the
 * profile card, so it shows above the card and through the gap cut
 * around the record. Without motion it stays still.
 */
export function EchoGlow({ albumArtUrl = null }) {
    return (
        <div className="relative h-full w-full" aria-hidden="true">
            {/* Kept faint: at most about 40% strong */}
            <div className="absolute inset-0 opacity-50">
                {albumArtUrl ? (
                    // The mask and the blur on separate elements: Safari
                    // drops a mask on a blurred element, leaving a square.
                    <div className="echo-glow absolute -inset-[25%]" style={ALBUM_GLOW_MASK}>
                        <img
                            src={albumArtUrl}
                            alt=""
                            className="h-full w-full max-w-none object-cover blur-2xl saturate-125"
                        />
                    </div>
                ) : (
                    <span
                        className="echo-glow absolute -inset-[12%] rounded-full blur-2xl"
                        style={{ background: "radial-gradient(circle closest-side, rgba(236,72,153,0.5) 55%, rgba(168,85,247,0.3) 75%, transparent 100%)" }}
                    />
                )}
            </div>
        </div>
    );
}

// Radii are shares of the record's radius (circle closest-side). The
// photo label reaches 56%; a smooth black band runs to 64%, then the
// grooves, a few wider track lines, and a ridged rim.
const LABEL_INSET = "22%";
const TRACK_LINES = [69, 73.5, 78, 82.5, 87, 91];

const line = (at, alpha, width = 0.45) =>
    `transparent ${at - width}%, rgba(255,255,255,${alpha}) ${at}%, transparent ${at + width}%`;

// The record itself: black vinyl, fine grooves and the track lines. It
// turns while the song plays; a faint unevenness in its shine shows it.
const VINYL = {
    background: [
        `radial-gradient(circle closest-side, ${[
            line(60, 0.07),
            line(64, 0.1),
            ...TRACK_LINES.map((at) => line(at, 0.09)),
            line(95.5, 0.12, 0.35),
            line(97.2, 0.12, 0.35),
            line(98.8, 0.18, 0.4)
        ].join(", ")}, transparent 100%)`,
        "radial-gradient(circle closest-side, transparent 65%, rgba(255,255,255,0.018) 65.5% 94.5%, transparent 95%)",
        "repeating-radial-gradient(circle closest-side, rgba(255,255,255,0.025) 0 1px, transparent 1px 3px)",
        // Starts and ends on the same shade, so there is no seam.
        "conic-gradient(from 40deg, rgba(255,255,255,0.06), transparent 25%, rgba(255,255,255,0.045) 55%, transparent 80%, rgba(255,255,255,0.06))",
        "radial-gradient(circle closest-side, #050507 0 64%, #0c0c0f 64.5% 100%)"
    ].join(", ")
};

// Light on glossy vinyl: wide soft streaks that stay put while the record
// turns, kept off the label and inside the record's edge. The streaks are
// soft by their own gradient, not a blur: Safari doesn't clip a blurred
// element to a round box, and would draw them as a square.
const ON_VINYL = "radial-gradient(circle closest-side, transparent 57%, #000 59%, #000 98%, transparent 100%)";
const SHINE = {
    background: "conic-gradient(from 0deg, transparent 0deg, rgba(255,255,255,0.05) 8deg, rgba(255,255,255,0.14) 18deg, rgba(255,255,255,0.26) 30deg, rgba(255,255,255,0.14) 42deg, rgba(255,255,255,0.05) 54deg, transparent 68deg, transparent 92deg, rgba(255,255,255,0.06) 102deg, rgba(255,255,255,0.12) 110deg, rgba(255,255,255,0.06) 118deg, transparent 130deg, transparent 176deg, rgba(255,255,255,0.05) 190deg, rgba(255,255,255,0.16) 200deg, rgba(255,255,255,0.3) 212deg, rgba(255,255,255,0.16) 224deg, rgba(255,255,255,0.05) 236deg, transparent 252deg)",
    WebkitMaskImage: ON_VINYL,
    maskImage: ON_VINYL
};

/**
 * A glossy black vinyl record with the user's photo (or initial) as its
 * label. While their signature song plays the record turns; the light on
 * it and the photo stay still. It fills its parent, so size it with a
 * wrapper. Decorative: the name is shown beside it.
 */
function ProfileVinyl({ user, isPlaying = false }) {
    const recordRef = useRef(null);
    const turnRef = useRef(null);

    // One turn every 3.6 seconds, paused where it is when the song stops.
    // Run from script, not a CSS animation switched on and off, which
    // Safari doesn't always restart. Without motion it stays still.
    useEffect(() => {
        const record = recordRef.current;

        if (!record?.animate || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
            return undefined;
        }

        const turn = record.animate(
            [{ transform: "rotate(0deg)" }, { transform: "rotate(360deg)" }],
            { duration: 3600, iterations: Infinity }
        );
        turn.pause();
        turnRef.current = turn;

        return () => {
            turn.cancel();
            turnRef.current = null;
        };
    }, []);

    useEffect(() => {
        if (isPlaying) {
            turnRef.current?.play();
        } else {
            turnRef.current?.pause();
        }
    }, [isPlaying]);

    return (
        <div className="relative h-full w-full" aria-hidden="true">
            <span
                ref={recordRef}
                className="absolute inset-0 rounded-full shadow-2xl shadow-black/70 ring-1 ring-white/10"
                style={VINYL}
            />
            <span className="pointer-events-none absolute inset-0 rounded-full" style={SHINE} />

            {/* The label: outside the turning record, so it stays upright */}
            <div
                className="absolute overflow-hidden rounded-full shadow-[0_0_0_2px_rgba(0,0,0,0.6)]"
                style={{ inset: LABEL_INSET }}
            >
                <UserAvatar user={user} size="label" />
            </div>
        </div>
    );
}

export default ProfileVinyl;
