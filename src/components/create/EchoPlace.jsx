import { FiMapPin } from "react-icons/fi";

const LINK = "rounded-md font-medium text-purple-300 transition hover:text-purple-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-500/50 disabled:cursor-wait disabled:opacity-60";
const QUIET = "rounded-md text-zinc-400 transition hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-500/50 disabled:cursor-wait disabled:opacity-60";

/**
 * The place a new Echo is posted from, as one quiet line under its caption.
 * With location sharing off, "Add location" turns it on (the browser asks
 * first); with it on, it shows the place as it's found (from
 * `echoLocation`, see useEchoLocation), and the place can be left out of
 * this one Echo. `sharing` is useLocationSharing's.
 */
function EchoPlace({ sharing, echoLocation, isLeftOut, onLeaveOut }) {
    let line;
    let note = null;

    const add = (onClick) => (
        <button type="button" onClick={onClick} disabled={sharing.isPending} className={QUIET}>
            {sharing.isPending ? "Checking..." : "Add location"}
        </button>
    );

    if (!sharing.isOn) {
        line = add(() => sharing.setSharing(true));
        note = sharing.error && <span className="text-red-400">{sharing.error}</span>;
    } else if (echoLocation.status === "finding") {
        line = <span className="text-zinc-500">Finding where you are...</span>;
    } else if (echoLocation.status === "found" && echoLocation.place) {
        line = isLeftOut ? add(() => onLeaveOut(false)) : (
            <>
                <span className="min-w-0 truncate text-zinc-200">
                    <span className="sr-only">Place: </span>
                    {echoLocation.place}
                </span>
                <span aria-hidden="true" className="text-zinc-600">·</span>
                <button type="button" onClick={() => onLeaveOut(true)} aria-label="Leave the place out" className={LINK}>
                    Remove
                </button>
            </>
        );
    } else if (echoLocation.status === "found") {
        line = <span className="text-zinc-500">Couldn't name this place</span>;
    } else {
        line = (
            <>
                <span className="text-zinc-500">No location</span>
                <span aria-hidden="true" className="text-zinc-600">·</span>
                <button type="button" onClick={echoLocation.retry} className={LINK}>Try again</button>
            </>
        );
        note = <span className="text-amber-300">{echoLocation.message}</span>;
    }

    return (
        <div className="mt-3 px-1 text-sm">
            <div aria-live="polite" className="flex min-h-8 items-center gap-2">
                <FiMapPin aria-hidden="true" className="shrink-0 text-zinc-500" />
                {line}
            </div>
            {note && <p className="mt-1">{note}</p>}
        </div>
    );
}

export default EchoPlace;
