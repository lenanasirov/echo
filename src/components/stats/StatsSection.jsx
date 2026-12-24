import { useState } from "react";
import { Link } from "react-router-dom";
import { FiChevronRight, FiMusic } from "react-icons/fi";
import { FaSpotify } from "react-icons/fa";

import { useAuth } from "../../hooks/useAuth";
import { useRecaps } from "../../hooks/useRecaps";
import { formatMood } from "../../utils/moods";
import { getRecapYear } from "../../utils/recap";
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

function StatTile({ label, value, hint }) {
    return (
        <div className="rounded-2xl border border-white/10 bg-[#15151D] p-4">
            <p className="text-xs text-zinc-400">{label}</p>
            <p className="mt-1 text-2xl font-semibold text-white">{value}</p>
            {hint && <p className="mt-0.5 text-xs text-zinc-500">{hint}</p>}
        </div>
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
function SoundJourneyCard({ recap }) {
    if (!recap.released) {
        return (
            <div className="flex items-center gap-4 rounded-3xl border border-white/10 bg-[#15151D] p-5">
                <span className="opacity-60"><JourneyRecord /></span>
                <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-white">
                        Your {recap.year} Sound Journey unlocks on December 1, {recap.year}
                    </span>
                    <span className="block text-sm text-zinc-400">
                        Keep posting: every Echo this year will be part of it
                    </span>
                </span>
            </div>
        );
    }

    return (
        <Link
            to={`/recap/${recap.year}`}
            className="group flex items-center gap-4 rounded-3xl border border-purple-500/30 bg-linear-to-r from-purple-500/15 via-pink-500/10 to-transparent p-5 transition hover:border-purple-400"
        >
            <JourneyRecord spinOnHover />
            <span className="min-w-0 flex-1">
                <span className="block font-semibold text-white">
                    Your {recap.year} Sound Journey{recap.isComplete ? "" : " so far"}
                </span>
                <span className="block text-sm text-zinc-400">
                    Your year in songs, moods and moments
                </span>
            </span>
            <FiChevronRight className="h-5 w-5 shrink-0 text-zinc-400 transition group-hover:translate-x-0.5 group-hover:text-white" aria-hidden="true" />
        </Link>
    );
}

function StatsSkeleton() {
    return (
        <div className="animate-pulse space-y-4" aria-hidden="true">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {Array.from({ length: 6 }, (_, index) => (
                    <div key={index} className="h-24 rounded-2xl bg-white/5" />
                ))}
            </div>
            <div className="grid gap-4 md:grid-cols-2">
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

                {recap && <SoundJourneyCard recap={recap} />}

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    <StatTile label="Echoes" value={stats.totals.memories} />
                    <StatTile label="Days you posted" value={stats.totals.cyclesPosted} />
                    <StatTile label="Vibes received" value={stats.totals.vibesReceived} />
                    <StatTile label="Comments received" value={stats.totals.commentsReceived} />
                    <StatTile
                        label="Longest streak"
                        value={stats.streaks.longest}
                        hint={`Current: ${stats.streaks.current}`}
                    />
                    <StatTile
                        label="Time to first post"
                        value={formatDuration(stats.averageMinutesToFirstPost)}
                        hint="Average, after it's time to Echo"
                    />
                </div>

                <div className="grid gap-4 md:grid-cols-2">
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

                <div className="grid gap-4 md:grid-cols-2">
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

                <div className="grid gap-4 md:grid-cols-2">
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
                    <select
                        id="stats-year"
                        value={year === null ? "" : String(year)}
                        onChange={(event) => setYear(event.target.value === "" ? null : Number(event.target.value))}
                        className="rounded-full border border-white/10 bg-[#15151D] px-4 py-1.5 text-base sm:text-sm text-white outline-none transition focus:border-purple-500"
                    >
                        <option value="">All time</option>
                        {years.map((option) => (
                            <option key={option} value={option}>{option}</option>
                        ))}
                    </select>

                    <ViewSwitch showTable={showTable} onChange={setShowTable} />
                </div>
            )}

            {content}
        </div>
    );
}

export default StatsSection;
