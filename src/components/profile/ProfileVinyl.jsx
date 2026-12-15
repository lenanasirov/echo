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
                    <img
                        src={albumArtUrl}
                        alt=""
                        className="echo-glow absolute -inset-[25%] h-[150%] w-[150%] max-w-none object-cover blur-2xl saturate-125"
                        style={ALBUM_GLOW_MASK}
                    />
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
// photo label reaches 44%; a smooth black band runs to 54%, then the
// grooves, a few wider track lines, and a ridged rim.
const LABEL_INSET = "28%";
const TRACK_LINES = [60, 65.5, 71, 76, 81, 85.5, 90];

const line = (at, alpha, width = 0.45) =>
    `transparent ${at - width}%, rgba(255,255,255,${alpha}) ${at}%, transparent ${at + width}%`;

// The record itself: black vinyl, fine grooves and the track lines. It
// turns while the song plays; a faint unevenness in its shine shows it.
const VINYL = {
    background: [
        `radial-gradient(circle closest-side, ${[
            line(50, 0.07),
            line(54, 0.1),
            ...TRACK_LINES.map((at) => line(at, 0.09)),
            line(95.5, 0.12, 0.35),
            line(97.2, 0.12, 0.35),
            line(98.8, 0.18, 0.4)
        ].join(", ")}, transparent 100%)`,
        "radial-gradient(circle closest-side, transparent 55%, rgba(255,255,255,0.018) 55.5% 94.5%, transparent 95%)",
        "repeating-radial-gradient(circle closest-side, rgba(255,255,255,0.025) 0 1px, transparent 1px 3px)",
        // Starts and ends on the same shade, so there is no seam.
        "conic-gradient(from 40deg, rgba(255,255,255,0.03), transparent 25%, rgba(255,255,255,0.02) 55%, transparent 80%, rgba(255,255,255,0.03))",
        "radial-gradient(circle closest-side, #050507 0 54%, #0c0c0f 54.5% 100%)"
    ].join(", ")
};

// Light on glossy vinyl: wide soft streaks that stay put while the record
// turns, kept off the label.
const OFF_LABEL = "radial-gradient(circle closest-side, transparent 45%, #000 46%)";
const SHINE = {
    background: "conic-gradient(from 0deg, transparent 0deg, rgba(255,255,255,0.08) 10deg, rgba(255,255,255,0.28) 30deg, rgba(255,255,255,0.08) 50deg, transparent 66deg, transparent 92deg, rgba(255,255,255,0.12) 110deg, transparent 130deg, transparent 178deg, rgba(255,255,255,0.08) 192deg, rgba(255,255,255,0.32) 212deg, rgba(255,255,255,0.08) 232deg, transparent 250deg)",
    WebkitMaskImage: OFF_LABEL,
    maskImage: OFF_LABEL,
    filter: "blur(3px)"
};

/**
 * A glossy black vinyl record with the user's photo (or initial) as its
 * label. While their signature song plays the record turns; the light on
 * it and the photo stay still. It fills its parent, so size it with a
 * wrapper. Decorative: the name is shown beside it.
 */
function ProfileVinyl({ user, isPlaying = false }) {
    return (
        <div className="relative h-full w-full" aria-hidden="true">
            <span
                data-playing={isPlaying}
                className="echo-spin absolute inset-0 rounded-full shadow-2xl shadow-black/70 ring-1 ring-white/10"
                style={VINYL}
            />
            <span className="pointer-events-none absolute inset-0 overflow-hidden rounded-full">
                <span className="absolute inset-0" style={SHINE} />
            </span>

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
