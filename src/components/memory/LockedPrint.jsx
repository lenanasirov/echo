import { FiLock } from "react-icons/fi";

import UserAvatar from "../friends/UserAvatar";
import PrintDetails from "./PrintDetails";
import { getMoodColor } from "../../utils/moods";

// The same width as a portrait print (see EchoPhoto).
const MAX_WIDTH = "calc(min(42rem, 80vh) * 0.75)";
const FALLBACK_COLOR = "#A855F7";

/**
 * A friend's Echo before the viewer has posted, as a print that hasn't
 * developed yet: the friend's name and time on the top edge, a dark
 * photo glowing in their mood's colour with the lock, and "still
 * developing…" on the bottom edge. `below` (their mood) shows under the
 * print, at its width. The backend sends no photo, caption or song until then.
 */
function LockedPrint({ memory, name, place, time, onCreate, below = null }) {
    const color = getMoodColor(memory.mood) ?? FALLBACK_COLOR;

    return (
        // Framed like EchoPhoto (an Instax Mini): the container is as wide
        // as the print, so the frame's cqw sizes follow its width.
        <div className="@container mx-auto w-full" style={{ maxWidth: MAX_WIDTH }}>
        <div className="instax-paper rounded-(--instax-radius) shadow-[0_10px_26px_rgba(0,0,0,0.45)]">
            <header className="flex h-(--instax-top) min-w-0 items-center gap-2 px-(--instax-side)">
                <UserAvatar user={memory.user} size="xs" className="size-[min(9cqw,2.5rem)]!" />
                <h3 className="min-w-0 max-w-[55%] shrink-0 truncate text-sm font-semibold text-[#26263A]">{name}</h3>
                <PrintDetails place={place} time={time} />
            </header>

            <div className="px-(--instax-side)">
                <div
                    className="instax-window relative flex aspect-[46/62] items-center justify-center overflow-hidden rounded-[2px] bg-[#14141B] px-6 text-center"
                    style={{
                        backgroundImage: `radial-gradient(70% 55% at 50% 42%, ${color}59, transparent 75%), radial-gradient(60% 45% at 20% 90%, ${color}26, transparent 70%)`
                    }}
                >
                    <div className="max-w-xs">
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-white/20 bg-black/30 text-white">
                            <FiLock className="text-xl" aria-hidden="true" />
                        </div>
                        <p className="mt-4 text-lg font-semibold text-white">
                            Echo to unlock
                        </p>
                        <p className="mt-2 text-sm text-zinc-300">
                            Create your Echo to see what your friends shared.
                        </p>
                        <button
                            type="button"
                            onClick={(event) => {
                                event.stopPropagation();
                                onCreate();
                            }}
                            className="mt-5 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-[#0B0B10] transition hover:scale-105"
                        >
                            Create Echo
                        </button>
                    </div>
                </div>
            </div>

            <div className="flex h-(--instax-bottom) items-center justify-center px-[4cqw]">
                <p className="text-center font-hand text-[min(6cqw,1.5rem)] font-semibold text-zinc-400" aria-hidden="true">
                    still developing…
                </p>
            </div>
        </div>

        {below}
        </div>
    );
}

export default LockedPrint;
