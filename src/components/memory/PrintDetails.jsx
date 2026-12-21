/**
 * Where and when, handwritten at the top right of a print: the place in
 * dark ink, then the time a little lighter. A long place shortens itself
 * so the time always shows. Give the name beside it a max width
 * (`max-w-[55%] shrink-0`) so the two share the line.
 */
function PrintDetails({ place, time, className = "text-base" }) {
    if (!place && !time) {
        return null;
    }

    return (
        <p className={`ml-auto flex min-w-0 items-baseline gap-[0.3em] pr-[0.2em] font-hand font-semibold ${className}`}>
            {place && (
                <>
                    <span className="sr-only">Place: </span>
                    <span className="min-w-0 truncate text-[#3A3A4F]">{place}</span>
                </>
            )}
            {place && time && <span aria-hidden="true" className="shrink-0 text-[#9A9AAA]">·</span>}
            {time && <span className="shrink-0 text-[#62627A]">{time}</span>}
        </p>
    );
}

export default PrintDetails;
