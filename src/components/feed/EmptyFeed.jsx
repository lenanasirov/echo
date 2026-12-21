import { Link } from "react-router-dom";
import { FiCamera, FiMusic, FiPlus, FiUserPlus } from "react-icons/fi";

const PAPER = "absolute w-28 rounded-[4px] bg-linear-to-b from-[#FFFFFD] to-[#F1EFEA] p-2 pb-0 shadow-[0_10px_26px_rgba(0,0,0,0.45)] sm:w-32";

/**
 * The Feed before anyone has posted today: two blank prints waiting for
 * today's Echoes, and the way to post yours. With no friends yet, it also
 * points to finding them.
 */
function EmptyFeed({ hasNoFriends }) {
    return (
        <div className="mt-6 flex flex-col items-center overflow-hidden rounded-3xl border border-white/10 bg-[radial-gradient(ellipse_at_top,rgba(168,85,247,0.16),transparent_65%)] px-6 pb-8 pt-8 text-center sm:mt-12">
            {/* Two blank prints, a friend's behind and yours in front */}
            <div aria-hidden="true" className="relative h-48 w-52 sm:h-52">
                <div className={`${PAPER} left-3 top-3 -rotate-8 opacity-40`}>
                    <div className="flex aspect-[3/4] items-center justify-center rounded-[2px] bg-zinc-300/70 text-zinc-500">
                        <FiMusic size={18} />
                    </div>
                    <div className="h-7" />
                </div>
                <div className={`${PAPER} right-3 top-0 rotate-6`}>
                    <div className="flex aspect-[3/4] items-center justify-center rounded-[2px] border-2 border-dashed border-zinc-400/70 bg-zinc-200/60 text-zinc-500">
                        <FiCamera size={20} />
                    </div>
                    <p className="flex h-7 items-center justify-center font-hand text-base font-semibold text-[#26263A]">
                        today
                    </p>
                </div>
            </div>

            <h2 className="mt-5 text-xl font-semibold text-white sm:text-2xl">Nothing here yet today</h2>
            <p className="mt-2 max-w-xs text-sm text-zinc-400 sm:text-[15px]">
                Post your Echo and your friends' Echoes unlock as they share theirs.
            </p>

            <Link
                to="/create"
                className="mt-6 inline-flex items-center gap-2 rounded-full lg:hidden bg-linear-to-r from-purple-500 to-pink-500 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-purple-500/25 transition hover:opacity-90 focus:outline-none focus-visible:ring-4 focus-visible:ring-purple-400/50"
            >
                <FiPlus aria-hidden="true" />
                Create your Echo
            </Link>

            {hasNoFriends && (
                <Link
                    to="/friends?tab=find"
                    className="mt-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-5 py-2.5 text-sm font-medium text-zinc-200 transition hover:border-purple-400/60 hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 lg:mt-6"
                >
                    <FiUserPlus aria-hidden="true" />
                    Find friends to share with
                </Link>
            )}
        </div>
    );
}

export default EmptyFeed;
