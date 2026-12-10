// Formatting for the Profile statistics (issue #37). The server calculates
// every value; these helpers only turn them into text and chart scales.

const MONTH_NAMES = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
];

/** "2026-12" → "Dec", or "Dec 2026" when the chart spans several years. */
export function formatMonth(month, { withYear = false } = {}) {
    const [year, monthNumber] = String(month).split("-");
    const name = MONTH_NAMES[Number(monthNumber) - 1] ?? month;

    return withYear ? `${name} ${year}` : name;
}

/** Whether a list of "YYYY-MM" months covers more than one year. */
export function spansSeveralYears(months) {
    return new Set(months.map(({ month }) => String(month).slice(0, 4))).size > 1;
}

/** 13 → "13:00" */
export function formatHour(hour) {
    return `${String(hour).padStart(2, "0")}:00`;
}

/** 13 → "13:00–14:00" */
export function formatHourRange(hour) {
    return `${formatHour(hour)}–${formatHour((hour + 1) % 24)}`;
}

/** Minutes as a short duration: "45m", "3h 14m", "2d 4h". Null → "–". */
export function formatDuration(minutes) {
    if (minutes === null || minutes === undefined || !Number.isFinite(minutes)) {
        return "–";
    }

    const total = Math.max(0, Math.round(minutes));

    if (total < 60) {
        return `${total}m`;
    }

    const days = Math.floor(total / 1440);
    const hours = Math.floor((total % 1440) / 60);
    const rest = total % 60;

    if (days > 0) {
        return hours > 0 ? `${days}d ${hours}h` : `${days}d`;
    }

    return rest > 0 ? `${hours}h ${rest}m` : `${hours}h`;
}

/** "1 memory", "3 memories" */
export function pluralize(count, singular, plural = `${singular}s`) {
    return `${count} ${count === 1 ? singular : plural}`;
}

/**
 * The top of a count axis: a clean number at or above the largest value,
 * with ticks at whole numbers. Returns { max, ticks }.
 */
export function getCountScale(values) {
    const largest = Math.max(0, ...values);

    if (largest <= 4) {
        const max = Math.max(largest, 1);
        return { max, ticks: max === 1 ? [0, 1] : [0, Math.ceil(max / 2), max].filter(unique) };
    }

    const step = niceStep(largest / 3);
    const max = Math.ceil(largest / step) * step;
    const ticks = [];

    for (let tick = 0; tick <= max; tick += step) {
        ticks.push(tick);
    }

    return { max, ticks };
}

function unique(value, index, list) {
    return list.indexOf(value) === index;
}

function niceStep(rough) {
    const power = 10 ** Math.floor(Math.log10(rough));
    const fraction = rough / power;
    const nice = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 5 ? 5 : 10;

    return Math.max(1, nice * power);
}
