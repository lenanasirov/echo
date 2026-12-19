import { motion, useReducedMotion } from "framer-motion";
import { FiBattery, FiBell, FiMusic, FiPlay, FiPlusCircle } from "react-icons/fi";

import logo from "../../assets/logo/echo-logo.png";

import ProfileVinyl from "../profile/ProfileVinyl";
import UserAvatar from "../friends/UserAvatar";
import { getMood } from "../../utils/moods";
import { PreviewCover, PreviewEchoCard } from "./PreviewEcho";
import { FEED_ECHO, NOTIFICATIONS, PROFILE } from "./previewData";

// What each phone shows, for screen readers: the screens are pictures.
const DESCRIPTIONS = {
    feed: `The Feed: ${FEED_ECHO.user.name}'s Echo, a rainy street, feeling dreamy to ${FEED_ECHO.song.title}, with friends' vibes.`,
    profile: `A profile: ${PROFILE.user.name}'s record, ${PROFILE.stats.map((stat) => `${stat.value.replace("🔥 ", "")} ${stat.label.toLowerCase()}`).join(", ")}, the signature song ${PROFILE.signatureSong.title} by ${PROFILE.signatureSong.artist}, and a grid of Echoes.`,
    notifications: "Notifications: vibes, a comment, a friend request and a friend's new Echo."
};

const CHIP = "rounded-full bg-black/45 px-2 py-0.5 text-[10px] font-medium text-white backdrop-blur-md";

/** The app's top bar: the Echo logo, New Echo and the bell. */
function AppBar() {
    return (
        <div className="flex items-center justify-between px-4 pb-3">
            <img src={logo} alt="" draggable="false" className="h-7 w-auto" />
            <span className="flex items-center gap-3 text-lg text-zinc-300">
                <FiPlusCircle />
                <span className="relative">
                    <FiBell />
                    <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-pink-500 ring-2 ring-black" />
                </span>
            </span>
        </div>
    );
}

function FeedScreen() {
    return (
        <>
            <AppBar />
            <div className="px-2">
                <PreviewEchoCard echo={FEED_ECHO} compact />
            </div>
        </>
    );
}

/** One Echo in the profile grid, like MemoryGrid's tile. */
function ProfileTile({ echo }) {
    return (
        <div className="relative aspect-square overflow-hidden rounded-xl border border-white/10 bg-[#15151D]">
            {echo.photo ? (
                <img src={echo.photo} alt="" draggable="false" className="h-full w-full object-cover" />
            ) : (
                <span className="absolute inset-0 flex items-center justify-center">
                    <span className="absolute inset-0 scale-125 opacity-50 blur-xl" style={{ background: echo.song.cover }} />
                    <PreviewCover song={echo.song} className="relative h-1/2 w-1/2 rounded-md" />
                </span>
            )}

            <span className="absolute inset-x-1.5 top-1.5 flex items-start justify-between">
                <span className={CHIP}>{echo.day}</span>
                <span className={`${CHIP} px-1.5 text-xs`}>{getMood(echo.mood).emoji}</span>
            </span>

            <span className="absolute inset-x-0 bottom-0 flex items-center gap-1.5 bg-linear-to-t from-black/85 via-black/50 to-transparent px-2 pb-2 pt-5">
                <PreviewCover song={echo.song} className="h-6 w-6 shrink-0 rounded" />
                <span className="min-w-0 truncate text-[11px] font-semibold text-white">{echo.song.title}</span>
            </span>
        </div>
    );
}

function ProfileScreen() {
    return (
        <div className="px-3">
            <div className="relative flex flex-col items-center">
                <div className="relative z-10 -mb-14 h-28 w-28">
                    <ProfileVinyl user={PROFILE.user} />
                </div>
                <div className="w-full rounded-3xl border border-white/10 bg-[#15151D] px-3 pb-3 pt-16 text-center">
                    <p className="text-xl font-bold tracking-tight text-white">{PROFILE.user.name}</p>
                    <p className="text-xs text-zinc-400">@{PROFILE.username}</p>
                    <div className="mt-3 grid grid-cols-3 divide-x divide-white/10">
                        {PROFILE.stats.map((stat) => (
                            <span key={stat.label} className="flex flex-col items-center">
                                <span className={`text-base font-bold ${stat.valueClass ?? "text-white"}`}>{stat.value}</span>
                                <span className="text-[8.5px] uppercase tracking-[0.12em] text-zinc-500">{stat.label}</span>
                            </span>
                        ))}
                    </div>

                    {/* The signature song, like ProfileSong */}
                    <p className="mb-1.5 mt-3 flex items-center justify-center gap-1 text-[9px] font-semibold uppercase tracking-[0.18em] text-pink-300/90">
                        <FiMusic size={9} />
                        Signature song
                    </p>
                    <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-black/30 p-2 text-left">
                        <span className="relative h-10 w-10 shrink-0">
                            <PreviewCover song={PROFILE.signatureSong} className="h-full w-full rounded-lg" />
                            <span className="absolute inset-0 m-auto flex h-6 w-6 items-center justify-center rounded-full bg-linear-to-br from-purple-500 to-pink-500 text-white shadow-lg shadow-black/50">
                                <FiPlay size={11} className="ml-px" />
                            </span>
                        </span>
                        <span className="min-w-0 leading-snug">
                            <span className="block truncate text-sm font-semibold text-white">{PROFILE.signatureSong.title}</span>
                            <span className="block truncate text-xs text-zinc-400">{PROFILE.signatureSong.artist}</span>
                        </span>
                    </div>
                </div>
            </div>

            <div className="mb-2 mt-4 flex items-baseline gap-2">
                <span className="text-sm font-semibold text-white">This week</span>
                <span className="text-xs text-zinc-500">4 Echoes</span>
                <span className="h-px flex-1 self-center bg-white/10" />
            </div>
            <div className="grid grid-cols-2 gap-2">
                {PROFILE.echoes.map((echo) => (
                    <ProfileTile key={echo.day} echo={echo} />
                ))}
            </div>
        </div>
    );
}

function NotificationsScreen() {
    return (
        <div className="px-2">
            <p className="px-2 pb-2 text-xl font-bold text-white">Notifications</p>
            <ul className="space-y-1">
                {NOTIFICATIONS.map((item) => (
                    <li
                        key={item.name}
                        className={`flex items-center gap-2.5 rounded-2xl px-2 py-2.5 ${item.isNew ? "bg-purple-500/10" : ""}`}
                    >
                        <UserAvatar user={item} size="xs" />
                        <span className="min-w-0 flex-1 leading-snug">
                            <span className="block text-[13px] text-zinc-300">
                                <span className="font-semibold text-white">{item.name}</span> {item.action}
                            </span>
                            {item.detail && (
                                <span className="block truncate text-[13px] text-zinc-400">{item.detail}</span>
                            )}
                            <span className="mt-0.5 flex items-center gap-1.5 text-[11px] text-zinc-500">
                                {item.time}
                                {item.isNew && <span className="h-1.5 w-1.5 rounded-full bg-pink-500" />}
                            </span>
                        </span>
                        {item.cover && (
                            <PreviewCover song={item} className="h-9 w-9 shrink-0 rounded-lg" />
                        )}
                        {item.request && (
                            <span className="shrink-0 rounded-full bg-linear-to-r from-purple-500 to-pink-500 px-3 py-1 text-xs font-medium text-white">
                                Accept
                            </span>
                        )}
                    </li>
                ))}
            </ul>
        </div>
    );
}

const SCREENS = {
    feed: FeedScreen,
    profile: ProfileScreen,
    notifications: NotificationsScreen
};

/**
 * A phone showing one of the app's screens, built from sample data. It
 * floats gently, and tilts on hover; neither with reduced motion.
 */
function PhoneMockup({ type, title, delay = 0 }) {
    const reduceMotion = useReducedMotion();
    const Screen = SCREENS[type];

    return (
        <div className="flex shrink-0 snap-center flex-col items-center">

            {/* Screen title */}
            <h3 className="mb-6 text-lg font-semibold">
                {title}
            </h3>

            {/* Phone */}
            <motion.div
                role="img"
                aria-label={DESCRIPTIONS[type]}
                animate={reduceMotion ? undefined : { y: [0, -12, 0] }}
                transition={{ duration: 5, repeat: Infinity, delay }}
                whileHover={reduceMotion ? undefined : { scale: 1.05, rotateY: 8 }}
                className="
                    relative
                    h-140
                    w-72
                    rounded-[40px]
                    border
                    border-white/20
                    bg-linear-to-b
                    from-zinc-800
                    to-black
                    p-3
                    shadow-2xl
                    shadow-purple-500/20
                "
            >
                {/* Screen: the app's background, cut off at the bottom as
                    if it scrolls on */}
                <div aria-hidden="true" className="h-full overflow-hidden rounded-4xl bg-[#0B0B10]">

                    {/* Status bar */}
                    <div className="flex items-center justify-between px-6 pb-3 pt-3 text-xs text-zinc-400">
                        <span className="font-medium">9:41</span>
                        <span className="h-5 w-20 rounded-full bg-black ring-1 ring-white/10" />
                        <FiBattery />
                    </div>

                    <Screen />
                </div>
            </motion.div>
        </div>
    );
}

export default PhoneMockup;
