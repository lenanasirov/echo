import { pluralize } from "../../utils/stats";

/**
 * A ranked list: a name, a bar and a count on each row, bars on one
 * baseline so the rows compare at a glance. The count is always printed,
 * so nothing depends on reading the bar.
 *
 * items: [{ key, name, detail, leading, count, color }]; `color` paints
 * that row's bar (purple otherwise). `unit` names what is counted, for
 * screen readers: [singular, plural], Echoes by default.
 */
function MeterList({ title, items, emptyText, unit = ["Echo", "Echoes"] }) {
    if (items.length === 0) {
        return <p className="py-6 text-center text-sm text-zinc-500">{emptyText}</p>;
    }

    const max = Math.max(...items.map(({ count }) => count));

    return (
        <ol className="space-y-3" aria-label={title}>
            {items.map((item) => (
                <li
                    key={item.key}
                    className="flex items-center gap-3"
                    aria-label={`${item.name}${item.detail ? `, ${item.detail}` : ""}: ${pluralize(item.count, unit[0], unit[1])}`}
                >
                    {item.leading}

                    <div className="min-w-0 flex-1" aria-hidden="true">
                        <div className="flex items-baseline justify-between gap-3">
                            <p className="truncate text-sm font-medium text-white" title={item.name}>
                                {item.name}
                            </p>
                            <span className="shrink-0 text-sm tabular-nums text-zinc-300">
                                {item.count}
                            </span>
                        </div>

                        {item.detail && (
                            <p className="truncate text-xs text-zinc-500" title={item.detail}>
                                {item.detail}
                            </p>
                        )}

                        <div className="mt-1.5 h-1.5 rounded-full bg-white/5">
                            <div
                                className="h-full rounded-full bg-purple-500"
                                style={{ width: `${(item.count / max) * 100}%`, backgroundColor: item.color }}
                            />
                        </div>
                    </div>
                </li>
            ))}
        </ol>
    );
}

export default MeterList;
