const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * A day as "23 Oct 2026", the same in every browser and language setting
 * (toLocaleDateString gives "10/23/2026" in the US, and Intl's en-GB says
 * "Sept").
 */
export function formatFullDate(value) {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "";
    }

    return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

/** "just now", "5m ago" … "3w ago", then the day ("23 Oct 2026"). */
const formatRelativeTime = (createdAt, now = new Date()) => {
    const date = new Date(createdAt);

    const differenceInSeconds = Math.floor(
        (now - date) / 1000
    );

    if (differenceInSeconds < 60) {
        return "just now";
    }

    const differenceInMinutes = Math.floor(
        differenceInSeconds / 60
    );

    if (differenceInMinutes < 60) {
        return `${differenceInMinutes}m ago`;
    }

    const differenceInHours = Math.floor(
        differenceInMinutes / 60
    );

    if (differenceInHours < 24) {
        return `${differenceInHours}h ago`;
    }

    const differenceInDays = Math.floor(
        differenceInHours / 24
    );

    if (differenceInDays < 7) {
        return `${differenceInDays}d ago`;
    }

    const differenceInWeeks = Math.floor(
        differenceInDays / 7
    );

    if (differenceInWeeks < 4) {
        return `${differenceInWeeks}w ago`;
    }

    return formatFullDate(date);
};

export default formatRelativeTime;