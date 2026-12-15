import { BIO_MAX_LENGTH, countCharacters } from "../../utils/profile";

/** The bio box with a character count that turns red over the limit. */
function BioField({ id = "bio", value, onChange, className = "", inputClassName = "" }) {
    const length = countCharacters(value.trim());
    const isTooLong = length > BIO_MAX_LENGTH;

    return (
        <div className={className}>
            <textarea
                id={id}
                value={value}
                onChange={(event) => onChange(event.target.value)}
                rows={3}
                placeholder="A line or two about you and your music"
                aria-describedby={`${id}-count`}
                aria-invalid={isTooLong}
                className={`${inputClassName} resize-none ${isTooLong ? "border-red-400/60" : ""}`}
            />
            <p
                id={`${id}-count`}
                className={`mt-2 text-right text-xs ${isTooLong ? "text-red-400" : "text-zinc-500"}`}
            >
                {isTooLong
                    ? `${length - BIO_MAX_LENGTH} over the ${BIO_MAX_LENGTH}-character limit`
                    : `${length} / ${BIO_MAX_LENGTH}`}
            </p>
        </div>
    );
}

export default BioField;
