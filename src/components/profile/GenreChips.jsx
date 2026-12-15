import { toGenreLabels } from "../../utils/profile";

/** A user's favourite genres, as a row of small chips. */
function GenreChips({ genres, className = "" }) {
    const labels = toGenreLabels(genres);

    if (labels.length === 0) {
        return null;
    }

    return (
        <ul aria-label="Favourite genres" className={`flex flex-wrap gap-2 ${className}`}>
            {labels.map((genre) => (
                <li
                    key={genre.id}
                    className="rounded-full border border-purple-500/20 bg-purple-500/10 px-3 py-1 text-xs font-medium text-purple-200"
                >
                    {genre.label}
                </li>
            ))}
        </ul>
    );
}

export default GenreChips;
