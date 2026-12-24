import { FaSpotify } from "react-icons/fa";

import { getSpotifyTrackUrl } from "../../utils/spotifyLinks";

/**
 * The Spotify logo as a link to the song on Spotify, as Spotify's design
 * rules ask next to its songs (the logo at least 21 px). Clicks stay out
 * of the card it sits in. Nothing without a track ID. `inline` fits it in
 * a line of text, such as before the artist's name, with a padded tap area.
 */
function SpotifyLink({ trackId, title, inline = false, className = "" }) {
    const url = getSpotifyTrackUrl(trackId);

    if (!url) {
        return null;
    }

    return (
        <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(event) => event.stopPropagation()}
            aria-label={title ? `Open ${title} on Spotify` : "Open Spotify"}
            title="Open Spotify"
            className={`${inline ? "-m-1 inline-flex p-1 align-middle hover:opacity-80" : "flex h-9 w-9 items-center justify-center hover:bg-white/10"} shrink-0 rounded-full transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1ED760] ${className}`}
        >
            <FaSpotify aria-hidden="true" className="h-[21px] w-[21px] text-[#1ED760]" />
        </a>
    );
}

export default SpotifyLink;
