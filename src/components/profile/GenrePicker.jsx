import { useState } from "react";

import { GENRES, MAX_FAVORITE_GENRES, toggleGenre } from "../../utils/profile";

/**
 * Favourite genres as toggle chips, up to the limit; trying to pick one
 * more explains why nothing changed. `legend` names the group.
 */
function GenrePicker({ value, onChange, legend = "Favourite genres", legendClassName = "text-sm font-medium text-zinc-400" }) {
    const [note, setNote] = useState("");

    const handleClick = (genreId) => {
        const next = toggleGenre(value, genreId);

        setNote(next === value
            ? `You can pick up to ${MAX_FAVORITE_GENRES}. Remove one to choose another.`
            : "");
        onChange(next);
    };

    return (
        <fieldset>
            <legend className={legendClassName}>{legend}</legend>
            <p className="mt-1 text-sm text-zinc-500">
                Pick up to {MAX_FAVORITE_GENRES}. {value.length} chosen.
            </p>

            <div className="mt-4 flex flex-wrap gap-2">
                {GENRES.map((genre) => {
                    const isSelected = value.includes(genre.id);

                    return (
                        <button
                            key={genre.id}
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() => handleClick(genre.id)}
                            className={`rounded-full border px-3.5 py-1.5 text-sm transition ${
                                isSelected
                                    ? "border-purple-500 bg-purple-500/15 text-white"
                                    : "border-white/10 bg-white/5 text-zinc-300 hover:border-white/20"
                            }`}
                        >
                            {genre.label}
                        </button>
                    );
                })}
            </div>

            <p role="status" className="mt-3 min-h-5 text-sm text-amber-300">
                {note}
            </p>
        </fieldset>
    );
}

export default GenrePicker;
