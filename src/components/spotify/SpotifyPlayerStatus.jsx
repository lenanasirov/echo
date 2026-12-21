import { useState } from "react";
import { FiX } from "react-icons/fi";

import useSpotifyPlayer from "./useSpotifyPlayer";

function SpotifyIcon() {
    return (
        <svg viewBox="0 0 24 24" className="mt-0.5 h-5 w-5 shrink-0 text-[#1DB954]" fill="currentColor" aria-hidden="true">
            <path d="M12 0C5.372 0 0 5.372 0 12s5.372 12 12 12 12-5.372 12-12S18.628 0 12 0Zm5.503 17.303a.75.75 0 0 1-1.032.247c-2.827-1.728-6.386-2.118-10.578-1.161a.75.75 0 1 1-.334-1.462c4.586-1.047 8.52-.595 11.697 1.345a.75.75 0 0 1 .247 1.031Zm1.473-3.278a.938.938 0 0 1-1.29.309c-3.236-1.99-8.17-2.566-11.997-1.404a.938.938 0 1 1-.545-1.794c4.374-1.327 9.81-.684 13.523 1.6.442.272.58.85.309 1.29Zm.126-3.414c-3.88-2.304-10.286-2.516-13.998-1.39a1.125 1.125 0 1 1-.653-2.153c4.26-1.293 11.343-1.043 15.816 1.613a1.125 1.125 0 0 1-1.165 1.93Z" />
        </svg>
    );
}

/**
 * A note when Echo's Spotify player stops working, in plain words, with
 * Try again (which checks the connection and restarts the player) and a
 * close button. The technical message stays in the console. Once closed,
 * it stays closed until a different error comes.
 */
function SpotifyPlayerStatus() {
    const { status, error, isAvailable, playsOnSpotifyApp, retry } = useSpotifyPlayer();
    const [dismissed, setDismissed] = useState(null);

    // Nothing to report when Spotify is switched off on the server, or
    // when songs play on the Spotify app, where there's no player here.
    // Connecting, ready and not connected ("disconnected") are quiet: only
    // an error is worth a message.
    if (!isAvailable || playsOnSpotifyApp || status !== "error" || dismissed === error) {
        return null;
    }

    return (
        <div
            role="alert"
            className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] left-4 right-4 z-50 mx-auto flex max-w-lg items-start gap-3 rounded-xl border border-white/10 bg-zinc-900 px-4 py-3 text-sm shadow-lg shadow-black/40 md:bottom-4"
        >
            <SpotifyIcon />

            <div className="min-w-0 flex-1">
                <p className="font-medium text-white">Spotify isn't responding</p>
                <p className="mt-0.5 text-zinc-400">Songs may not play until it reconnects.</p>
                <button
                    type="button"
                    onClick={retry}
                    className="mt-2 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-white/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-400"
                >
                    Try again
                </button>
            </div>

            <button
                type="button"
                onClick={() => setDismissed(error)}
                className="-mr-1 rounded-full p-1 text-zinc-400 transition hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-400"
                aria-label="Dismiss"
            >
                <FiX />
            </button>
        </div>
    );
}

export default SpotifyPlayerStatus;
