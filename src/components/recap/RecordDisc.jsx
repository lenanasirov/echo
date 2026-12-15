import { motion } from "framer-motion";

/**
 * The Sound Journey record: grooves, a glint and a pink-purple label. It
 * fills its parent, so size it with a wrapper. Motion props (animate,
 * transition, ...) pass through, as the Feed banner's reveal uses them.
 * `label` replaces the plain label (the profile puts a photo there), and
 * `labelInset` sets how far in from the edge the label starts.
 */
function RecordDisc({ className = "", style, label = null, labelInset = "32%", ...motionProps }) {
    return (
        <motion.span
            className={`absolute inset-0 rounded-full shadow-lg shadow-black/50 ring-1 ring-white/15 ${className}`}
            style={{ background: "repeating-radial-gradient(circle, #121218 0 1.5px, #23232d 1.5px 3px)", ...style }}
            aria-hidden="true"
            {...motionProps}
        >
            {/* A glint turns with the record, so a spin is visible (the
                grooves look the same at every angle). */}
            <span
                className="absolute inset-0 rounded-full"
                style={{ background: "conic-gradient(transparent 0 15%, rgba(255,255,255,0.18) 22%, transparent 30% 65%, rgba(255,255,255,0.12) 72%, transparent 80%)" }}
            />
            <span
                className="absolute overflow-hidden rounded-full bg-linear-to-br from-purple-500 to-pink-500"
                style={{ inset: labelInset }}
            >
                {label}
            </span>
            {/* The spindle hole, left off a photo label so it never
                covers a face. */}
            {!label && (
                <span className="absolute left-1/2 top-1/2 h-1 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#0B0B10]" />
            )}
        </motion.span>
    );
}

export default RecordDisc;
