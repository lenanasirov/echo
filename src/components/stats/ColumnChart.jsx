import { useState } from "react";

import { getCountScale, pluralize } from "../../utils/stats";

const PLOT_HEIGHT = 160;

/**
 * A single-series column chart of memory counts. Each column is focusable
 * and shows its value on hover or focus; the table view shows every value
 * without hovering.
 *
 * columns: [{ key, label, axisLabel, count }]. axisLabel is shown under
 * the column when set; label names it in the tooltip and table.
 */
function ColumnChart({ title, columns, labelHeading, showTable }) {
    const [activeIndex, setActiveIndex] = useState(null);
    const { max, ticks } = getCountScale(columns.map(({ count }) => count));
    const peak = Math.max(0, ...columns.map(({ count }) => count));
    const peakIndex = peak > 0 ? columns.findIndex(({ count }) => count === peak) : -1;

    if (showTable) {
        return (
            <table className="w-full text-sm">
                <caption className="sr-only">{title}</caption>
                <thead>
                    <tr className="border-b border-white/10 text-left text-zinc-400">
                        <th scope="col" className="py-2 font-medium">{labelHeading}</th>
                        <th scope="col" className="py-2 text-right font-medium">Memories</th>
                    </tr>
                </thead>
                <tbody>
                    {columns.map((column) => (
                        <tr key={column.key} className="border-b border-white/5 last:border-0">
                            <th scope="row" className="py-1.5 text-left font-normal text-zinc-300">
                                {column.label}
                            </th>
                            <td className="py-1.5 text-right tabular-nums text-white">
                                {column.count}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        );
    }

    const active = activeIndex === null ? null : columns[activeIndex];
    // Keep the tooltip inside the card at both ends.
    const tooltipShift = activeIndex === null
        ? "-50%"
        : activeIndex < columns.length * 0.2
            ? "-15%"
            : activeIndex > columns.length * 0.8
                ? "-85%"
                : "-50%";

    // pt-5 leaves room for the peak label above the tallest column.
    return (
        <div className="flex gap-2 pt-5">
            {/* Y axis */}
            <div
                className="relative w-6 shrink-0 text-right text-xs tabular-nums text-zinc-500"
                style={{ height: PLOT_HEIGHT }}
                aria-hidden="true"
            >
                {ticks.map((tick) => (
                    <span
                        key={tick}
                        className="absolute right-0 translate-y-1/2 leading-none"
                        style={{ bottom: `${(tick / max) * 100}%` }}
                    >
                        {tick}
                    </span>
                ))}
            </div>

            <div className="min-w-0 flex-1">
                <div className="relative" style={{ height: PLOT_HEIGHT }}>
                    {/* Gridlines */}
                    {ticks.map((tick) => (
                        <div
                            key={tick}
                            className="absolute inset-x-0 border-t border-white/10"
                            style={{ bottom: `${(tick / max) * 100}%` }}
                            aria-hidden="true"
                        />
                    ))}

                    {/* Columns */}
                    <div
                        className="absolute inset-0 flex items-end gap-0.5"
                        role="list"
                        aria-label={title}
                        onPointerLeave={() => setActiveIndex(null)}
                    >
                        {columns.map((column, index) => {
                            const height = (column.count / max) * 100;
                            const isActive = index === activeIndex;

                            return (
                                <div
                                    key={column.key}
                                    role="listitem"
                                    tabIndex={0}
                                    aria-label={`${column.label}: ${pluralize(column.count, "memory", "memories")}`}
                                    className="relative flex h-full min-w-0 flex-1 cursor-default items-end justify-center rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-purple-400/70"
                                    onPointerEnter={() => setActiveIndex(index)}
                                    onFocus={() => setActiveIndex(index)}
                                    onBlur={() => setActiveIndex(null)}
                                >
                                    {index === peakIndex && (
                                        <span
                                            className="absolute left-1/2 -translate-x-1/2 pb-1 text-xs font-medium leading-none tabular-nums text-zinc-300"
                                            style={{ bottom: `${height}%` }}
                                            aria-hidden="true"
                                        >
                                            {column.count}
                                        </span>
                                    )}

                                    {column.count > 0 && (
                                        <div
                                            className={`w-full max-w-6 rounded-t-sm transition-colors ${
                                                isActive ? "bg-purple-400" : "bg-purple-500"
                                            }`}
                                            style={{ height: `${height}%` }}
                                        />
                                    )}
                                </div>
                            );
                        })}
                    </div>

                    {/* Tooltip */}
                    {active && (
                        <div
                            className="pointer-events-none absolute z-10 whitespace-nowrap rounded-xl border border-white/10 bg-[#0B0B10] px-3 py-2 shadow-xl"
                            style={{
                                left: `${((activeIndex + 0.5) / columns.length) * 100}%`,
                                bottom: `calc(${(active.count / max) * 100}% + 8px)`,
                                transform: `translateX(${tooltipShift})`
                            }}
                            aria-hidden="true"
                        >
                            <p className="text-sm font-semibold tabular-nums text-white">
                                {pluralize(active.count, "memory", "memories")}
                            </p>
                            <p className="text-xs text-zinc-400">{active.label}</p>
                        </div>
                    )}
                </div>

                {/* X axis */}
                <div className="mt-2 flex gap-0.5 text-xs text-zinc-500" aria-hidden="true">
                    {columns.map((column) => (
                        <span key={column.key} className="min-w-0 flex-1 overflow-visible whitespace-nowrap text-center">
                            {column.axisLabel ?? " "}
                        </span>
                    ))}
                </div>
            </div>
        </div>
    );
}

export default ColumnChart;
