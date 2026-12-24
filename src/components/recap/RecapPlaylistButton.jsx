import { useEffect, useRef, useState } from "react";
import { FaSpotify } from "react-icons/fa";
import { FiExternalLink } from "react-icons/fi";

import { useAuth } from "../../hooks/useAuth";
import { saveRecapPlaylist } from "../../services/recapService";
import { startSpotifyAuthorization } from "../../services/spotifyAuthService";
import {
    describePlaylistError,
    getRecapPlaylistKey,
    markRecapPlaylistPending,
    readSavedPlaylist
} from "../../utils/recapPlaylist";
import { getFromStorage, saveToStorage } from "../../utils/storage";

const PILL = "inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1ED760]/60";

/**
 * On the Sound Journey's last card: saves the year's songs, in the order
 * they were shared, as a private playlist on the user's Spotify. Once
 * saved it links to the playlist instead, so it isn't made twice.
 * `autoSave` saves straight away (back from giving Echo permission).
 */
function RecapPlaylistButton({ year, autoSave = false }) {
    const { user } = useAuth() ?? {};
    const storageKey = getRecapPlaylistKey(user?.id, year);
    const [saved, setSaved] = useState(() => readSavedPlaylist(getFromStorage(storageKey)));
    const [status, setStatus] = useState("idle");
    const [problem, setProblem] = useState(null);
    const started = useRef(false);

    const save = async () => {
        setStatus("saving");
        setProblem(null);

        try {
            const playlist = await saveRecapPlaylist(year);
            const remembered = readSavedPlaylist(playlist);

            if (remembered) {
                saveToStorage(storageKey, remembered);
            }

            setSaved(remembered);
            setStatus("idle");
        } catch (error) {
            setProblem(describePlaylistError(error));
            setStatus("idle");
        }
    };

    const connect = async () => {
        setStatus("connecting");
        markRecapPlaylistPending(year);

        try {
            // Spotify asks for permission, then sends the user back here.
            await startSpotifyAuthorization(`/recap/${year}`);
        } catch (error) {
            setProblem({ kind: "error", message: error.message || "Couldn't reach Spotify. Please try again." });
            setStatus("idle");
        }
    };

    useEffect(() => {
        if (autoSave && !saved && !started.current) {
            started.current = true;
            save();
        }
        // Only on arrival.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    if (saved) {
        return (
            <div className="flex flex-col items-center gap-2">
                <a
                    href={saved.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`${PILL} bg-[#1ED760] text-black hover:bg-[#3BE477]`}
                >
                    <FaSpotify aria-hidden="true" className="text-lg" />
                    Open your playlist
                    <FiExternalLink aria-hidden="true" />
                </a>
                <p className="text-xs text-zinc-400" role="status">
                    {/* The card's headline already says how many songs */}
                    Saved privately to your Spotify
                </p>
            </div>
        );
    }

    if (problem?.kind === "unavailable") {
        return null;
    }

    const busy = status !== "idle";

    return (
        <div className="mx-auto flex max-w-xs flex-col items-center gap-2">
            {problem?.kind === "connect" ? (
                <button
                    type="button"
                    onClick={connect}
                    disabled={busy}
                    className={`${PILL} bg-[#1ED760] text-black hover:bg-[#3BE477] disabled:cursor-wait disabled:opacity-70`}
                >
                    <FaSpotify aria-hidden="true" className="text-lg" />
                    {status === "connecting" ? "Opening Spotify…" : "Allow on Spotify"}
                </button>
            ) : (
                <button
                    type="button"
                    onClick={save}
                    disabled={busy}
                    className={`${PILL} border border-[#1ED760]/50 bg-[#1ED760]/10 text-white hover:bg-[#1ED760]/20 disabled:cursor-wait disabled:opacity-70`}
                >
                    <FaSpotify aria-hidden="true" className="text-lg text-[#1ED760]" />
                    {status === "saving" ? "Saving your playlist…" : "Save as a Spotify playlist"}
                </button>
            )}
            {problem && (
                <p role={problem.kind === "connect" ? "status" : "alert"} className="text-center text-xs text-zinc-400">
                    {problem.message}
                </p>
            )}
        </div>
    );
}

export default RecapPlaylistButton;
