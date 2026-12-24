import { useState } from "react";
import { Link } from "react-router-dom";
import { FiChevronDown, FiChevronRight, FiInfo, FiMusic } from "react-icons/fi";
import { FaSpotify } from "react-icons/fa";

import { useAuth } from "../../hooks/useAuth";
import { useRecaps } from "../../hooks/useRecaps";
import { formatMood } from "../../utils/moods";
import { getJourneyCovers, getRecapYear } from "../../utils/recap";
import { getVibe } from "../../utils/vibes";
import { getSpotifyTrackUrl } from "../../utils/spotifyLinks";
import RecordDisc from "../recap/RecordDisc";
import ColumnChart from "./ColumnChart";
import MeterList from "./MeterList";
import {
    formatDuration,
    formatHour,
    formatHourRange,
    formatMonth,
    spansSeveralYears
} from "../../utils/stats";

const cardClass = "rounded-3xl border border-white/10 bg-[#15151D] p-6";

function Card({ title, subtitle, children, className = "", aside = null }) {
    return (
        <section className={`${cardClass} ${className}`}>
            <div className="flex items-start justify-between gap-3">
                <h3 className="text-base font-semibold text-white">{title}</h3>
                {aside}
            </div>
            {subtitle && <p className="mt-0.5 text-xs text-zinc-500">{subtitle}</p>}
            <div className="mt-5">{children}</div>
        </section>
    );
}

/**
 * The six totals in one card, number first and the label under it, like
 * the profile's number row: three across on phones (two rows), six on
 * larger screens. The thin lines between cells are the card's border
 * colour showing through a 1px gap.
 */
function StatNumbers({ items }) {
    const [explained, setExplained] = useState(null);
    const explainedItem = items.find((item) => item.label === explained);

    return (
        <section aria-label="Totals" className="flex flex-col gap-px overflow-hidden rounded-3xl border border-white/10 bg-white/10">
            <dl className="grid grid-cols-3 gap-px sm:grid-cols-6">
                {items.map((item) => (
                    <div key={item.label} className="flex flex-col-reverse items-center justify-center bg-[#15151D] px-1 py-4 text-center">
                        <dt className="mt-1 flex items-center gap-1 text-xs leading-tight text-zinc-400">
                            <span aria-hidden={item.fullLabel ? true : undefined}>{item.label}</span>
                            {item.fullLabel && <span className="sr-only">{item.fullLabel}</span>}
                            {item.info && (
                                <button
                                    type="button"
                                    onClick={() => setExplained(explained === item.label ? null : item.label)}
                                    aria-expanded={explained === item.label}
                                    aria-controls="stat-explanation"
                                    aria-label={`What is ${item.fullLabel ?? item.label}?`}
                                    className="-m-1 rounded-full p-1 text-zinc-500 transition hover:text-white focus-visible:outline-2 focus-visible:outline-purple-400"
                                >
                                    <FiInfo aria-hidden="true" className="h-3 w-3" />
                                </button>
                            )}
                        </dt>
                        <dd className="text-2xl font-semibold tabular-nums text-white">
                            {item.value}
                        </dd>
                    </div>
                ))}
            </dl>
            {/* Its own strip under the numbers, with a line above it */}
            {explainedItem && (
                <p id="stat-explanation" className="flex items-start justify-center gap-2 bg-[#15151D] px-4 py-3 text-xs leading-relaxed text-zinc-400">
                    <FiInfo aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-500" />
                    <span>
                        <span className="font-medium text-zinc-200">{explainedItem.label}:</span>{" "}
                        {explainedItem.info}
                    </span>
                </p>
            )}
        </section>
    );
}

function AlbumArt({ url }) {
    if (!url) {
        return (
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/5 text-zinc-500" aria-hidden="true">
                <FiMusic />
            </div>
        );
    }

    return <img src={url} alt="" className="h-10 w-10 shrink-0 rounded-[4px] object-cover" loading="lazy" />;
}

// The same record as the Feed banner. On the link, it turns on hover.
function JourneyRecord({ spinOnHover = false }) {
    return (
        <span className="relative h-12 w-12 shrink-0">
            <RecordDisc className={spinOnHover ? "transition-transform duration-700 group-hover:rotate-180" : ""} />
        </span>
    );
}

// Opens the yearly Sound Journey (/recap/:year, issue #41) once it is
// released on December 1; before that, says when it unlocks.
function SoundJourneyCard({ recap, covers = [] }) {
    if (!recap.released) {
        return (
            <div className="flex items-center gap-3 rounded-3xl border border-white/10 bg-[#15151D] px-4 py-4 sm:gap-4 sm:px-5">
                <span className="opacity-60"><JourneyRecord /></span>
                <span className="min-w-0 flex-1">
                    <span className="block text-base font-semibold leading-snug text-pretty text-white max-[380px]:text-[15px]">
                        Your {recap.year} Sound Journey
                    </span>
                    <span className="mt-0.5 block text-[13px] leading-snug text-pretty text-zinc-400">
                        Unlocks December 1 · keep posting
                    </span>
                </span>
            </div>
        );
    }

    return (
        <Link
            to={`/recap/${recap.year}`}
            className="group flex items-center gap-3 rounded-3xl border border-purple-500/30 bg-linear-to-r from-purple-500/15 via-pink-500/10 to-transparent px-4 py-4 transition sm:gap-4 sm:px-5 hover:border-purple-400"
        >
            <JourneyRecord spinOnHover />
            <span className="min-w-0 flex-1">
                <span className="block text-base font-semibold leading-snug text-pretty text-white max-[380px]:text-[15px]">
                    Your {recap.year} Sound Journey
                </span>
                <span className="mt-0.5 block text-[13px] leading-snug text-pretty text-zinc-400 md:hidden">
                    {recap.isComplete ? "Your year in songs and moods" : "Your year so far"}
                </span>
                {/* On wider screens there is room to say what's inside */}
                <span className="mt-0.5 hidden max-w-xl text-sm leading-snug text-pretty text-zinc-400 md:block">
                    {recap.isComplete ? "Your year" : "Your year so far"} in songs, moods and moments:
                    your top artist, your song of the year and more, one slide at a time.
                </span>
            </span>
            {/* The year's top songs, whole and side by side (Spotify's display rules) */}
            {covers.length > 0 && (
                <span className="hidden shrink-0 items-center gap-2 lg:flex" aria-hidden="true">
                    {covers.map((song) => (
                        <img
                            key={song.albumArtUrl}
                            src={song.albumArtUrl}
                            alt=""
                            loading="lazy"
                            className="h-12 w-12 rounded-[4px] object-cover shadow-lg shadow-black/40"
                        />
                    ))}
                </span>
            )}
            <FiChevronRight className="h-5 w-5 shrink-0 text-zinc-400 transition group-hover:translate-x-0.5 group-hover:text-white" aria-hidden="true" />
        </Link>
    );
}

function StatsSkeleton() {
    return (
        <div className="animate-pulse space-y-4" aria-hidden="true">
            <div className="h-40 rounded-3xl bg-white/5 sm:h-20" />
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="h-64 rounded-3xl bg-white/5" />
                <div className="h-64 rounded-3xl bg-white/5" />
            </div>
        </div>
    );
}

function ViewSwitch({ showTable, onChange }) {
    const option = (label, value) => (
        <button
            type="button"
            onClick={() => onChange(value)}
            aria-pressed={showTable === value}
            className={`rounded-full px-3 py-1 text-sm transition ${
                showTable === value ? "bg-white/10 text-white" : "text-zinc-400 hover:text-white"
            }`}
        >
            {label}
        </button>
    );

    return (
        <div className="flex rounded-full border border-white/10 bg-white/5 p-0.5" role="group" aria-label="Show stats as">
            {option("Charts", false)}
            {option("Table", true)}
        </div>
    );
}

/**
 * The signed-in user's statistics, shown in Profile's Stats tab (issue
 * #37). Everything is calculated by the server; see useMyStats.
 */
function StatsSection({ statsState }) {
    const [showTable, setShowTable] = useState(false);
    const { user } = useAuth();
    const recaps = useRecaps(user?.id);
    const { year, setYear, retry, allTime, stats, isRefreshing, status, error } = statsState;

    let content;

    if (allTime && allTime.totals.memories === 0) {
        content = (
            // Echoes below already offers to create one, so this only explains.
            <div className={`${cardClass} py-10 text-center`}>
                <p className="text-lg font-semibold text-white">No stats yet</p>
                <p className="mx-auto mt-2 max-w-sm text-sm text-zinc-400">
                    Your top songs, moods and streaks will appear here after your first Echo.
                </p>
            </div>
        );
    } else if (status === "error" && !stats) {
        content = (
            <div className={`${cardClass} py-10 text-center`} role="alert">
                <p className="text-sm text-red-400">{error}</p>
                <button
                    type="button"
                    onClick={retry}
                    className="mt-4 rounded-full border border-white/10 bg-white/5 px-5 py-2 text-sm text-zinc-300 transition hover:border-purple-500 hover:text-white"
                >
                    Try again
                </button>
            </div>
        );
    } else if (!stats) {
        content = <StatsSkeleton />;
    } else {
        const severalYears = spansSeveralYears(stats.activity.byMonth);
        const monthColumns = stats.activity.byMonth.map(({ month, count }, index, months) => ({
            key: month,
            label: formatMonth(month, { withYear: true }),
            // Every month fits up to 12; past that, label every third.
            axisLabel: months.length <= 12 || index % 3 === 0
                ? formatMonth(month) + (severalYears && month.endsWith("-01") ? ` '${month.slice(2, 4)}` : "")
                : null,
            count
        }));
        const hourColumns = stats.activity.byHour.map(({ hour, count }) => ({
            key: hour,
            label: formatHourRange(hour),
            axisLabel: hour % 6 === 0 ? formatHour(hour) : null,
            count
        }));
        const period = stats.year === null ? "All time" : String(stats.year);
        const recapYear = getRecapYear(stats.year, stats.availableYears);
        const recap = recaps?.find((entry) => entry.year === recapYear);

        content = (
            <div
                className={`space-y-4 transition-opacity ${isRefreshing ? "opacity-50" : ""}`}
                aria-busy={isRefreshing}
            >
                {status === "error" && (
                    <p className="text-sm text-red-400" role="alert">
                        {error}{" "}
                        <button type="button" onClick={retry} className="underline hover:text-red-300">
                            Try again
                        </button>
                    </p>
                )}

                {recap && <SoundJourneyCard recap={recap} covers={getJourneyCovers(stats, recapYear)} />}

                {/* The current streak is on the profile card above */}
                <StatNumbers
                    items={[
                        { label: "Echoes", value: stats.totals.memories },
                        { label: "Days posted", fullLabel: "Days you posted", value: stats.totals.cyclesPosted },
                        { label: "Vibes", fullLabel: "Vibes received", value: stats.totals.vibesReceived },
                        { label: "Comments", fullLabel: "Comments received", value: stats.totals.commentsReceived },
                        { label: "Best streak", fullLabel: "Longest streak", value: stats.streaks.longest },
                        {
                            label: "Avg. to post",
                            fullLabel: "Average time to post",
                            value: formatDuration(stats.averageMinutesToFirstPost),
                            info: "on average, how long after it's time to Echo you post your first Echo."
                        }
                    ]}
                />

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {/* The Spotify logo once for the list, and each song
                        opens on Spotify, as Spotify's rules ask. */}
                    <Card
                        title="Top songs"
                        subtitle={period}
                        aside={<FaSpotify role="img" aria-label="Songs from Spotify" title="Songs from Spotify" className="h-[21px] w-[21px] shrink-0 text-[#1ED760]" />}
                    >
                        <MeterList
                            title="Top songs"
                            emptyText="No songs yet."
                            items={stats.topSongs.map((song) => ({
                                key: song.spotifyTrackId ?? `${song.title}\n${song.artist}`,
                                name: song.title,
                                detail: song.artist,
                                leading: <AlbumArt url={song.albumArtUrl} />,
                                href: getSpotifyTrackUrl(song.spotifyTrackId),
                                hrefLabel: "Open Spotify",
                                count: song.count
                            }))}
                        />
                    </Card>

                    <Card title="Top artists" subtitle={period}>
                        <MeterList
                            title="Top artists"
                            emptyText="No artists yet."
                            items={stats.topArtists.map((artist) => ({
                                key: artist.artist.toLowerCase(),
                                name: artist.artist,
                                count: artist.count
                            }))}
                        />
                    </Card>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <Card title="Moods" subtitle={period}>
                        <MeterList
                            title="Moods"
                            emptyText="No moods yet."
                            items={stats.moods.map((mood) => ({
                                key: mood.mood,
                                name: formatMood(mood.mood),
                                count: mood.count
                            }))}
                        />
                    </Card>

                    <Card title="Vibes you received" subtitle={period}>
                        <MeterList
                            title="Vibes you received"
                            emptyText="No vibes yet."
                            unit={["vibe", "vibes"]}
                            items={(stats.vibesReceived ?? [])
                                .map(({ vibe: vibeId, count }) => ({ vibe: getVibe(vibeId), count }))
                                .filter(({ vibe }) => vibe)
                                .map(({ vibe, count }) => ({
                                    key: vibe.id,
                                    name: `${vibe.emoji} ${vibe.label}`,
                                    count,
                                    color: vibe.color
                                }))}
                        />
                    </Card>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <Card title="Echoes per month" subtitle={period}>
                        <ColumnChart
                            title="Echoes per month"
                            labelHeading="Month"
                            columns={monthColumns}
                            showTable={showTable}
                        />
                    </Card>

                    <Card title="Echoes by time of day" subtitle={`${period} · server time`}>
                        <ColumnChart
                            title="Echoes by time of day"
                            labelHeading="Hour"
                            columns={hourColumns}
                            showTable={showTable}
                        />
                    </Card>
                </div>
            </div>
        );
    }

    const years = allTime?.availableYears ?? [];
    const hasStats = !(allTime && allTime.totals.memories === 0);

    return (
        <div>
            {hasStats && (
                <div className="mb-4 flex flex-wrap items-center justify-end gap-3">
                    <label className="sr-only" htmlFor="stats-year">Period</label>
                    {/* Our own light arrow: the phone's own is dark on dark */}
                    <span className="relative">
                        <select
                            id="stats-year"
                            value={year === null ? "" : String(year)}
                            onChange={(event) => setYear(event.target.value === "" ? null : Number(event.target.value))}
                            className="appearance-none rounded-full border border-white/10 bg-[#15151D] py-1.5 pl-4 pr-9 text-base text-white outline-none transition [color-scheme:dark] focus:border-purple-500 sm:text-sm"
                        >
                            <option value="">All time</option>
                            {years.map((option) => (
                                <option key={option} value={option}>{option}</option>
                            ))}
                        </select>
                        <FiChevronDown aria-hidden="true" className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                    </span>

                    <ViewSwitch showTable={showTable} onChange={setShowTable} />
                </div>
            )}

            {content}
        </div>
    );
}

export default StatsSection;
