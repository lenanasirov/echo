import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { FiX } from "react-icons/fi";

import RecapViewer from "../components/recap/RecapViewer";
import { getMyRecap } from "../services/recapService";
import { buildRecapCards, getRecapImageUrls } from "../utils/recap";
import { consumeRecapPlaylistPending } from "../utils/recapPlaylist";

function FullScreenMessage({ title, children, onClose }) {
    return (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0B0B10] px-6 text-center text-white">
            <button
                type="button"
                onClick={onClose}
                className="absolute right-4 top-4 rounded-full p-2 text-zinc-300 transition hover:bg-white/10 hover:text-white"
                aria-label="Close Sound Journey"
            >
                <FiX className="h-6 w-6" />
            </button>
            <h1 className="text-2xl font-bold">{title}</h1>
            <div className="mt-3 max-w-sm text-zinc-400">{children}</div>
        </div>
    );
}

/**
 * The yearly Sound Journey at /recap/:year (issue #41). The back button
 * closes it like the close button does; a reload opens it again on the
 * first card.
 */
function SoundJourney() {
    const { year } = useParams();
    const navigate = useNavigate();
    const [result, setResult] = useState(null);
    const [attempt, setAttempt] = useState(0);
    // Back from giving Echo permission on Spotify to save the playlist:
    // open the soundtrack card and save straight away.
    const [savePlaylistOnArrival] = useState(() => consumeRecapPlaylistPending(year));

    useEffect(() => {
        let cancelled = false;

        getMyRecap(year).then(
            (recap) => {
                if (cancelled) {
                    return;
                }

                // Start loading every picture now, so each is ready by the
                // time its card is shown.
                getRecapImageUrls(buildRecapCards(recap)).forEach((url) => {
                    new Image().src = url;
                });

                setResult({ year, attempt, recap });
            },
            (error) => {
                if (!cancelled) {
                    setResult({
                        year,
                        attempt,
                        error: ["invalid_year", "recap_not_ready"].includes(error.response?.data?.code)
                            ? error.response.data.code
                            : error.response?.data?.message || "Couldn't load your Sound Journey."
                    });
                }
            }
        );

        return () => {
            cancelled = true;
        };
    }, [year, attempt]);

    // Go back to where the recap was opened from, like the back button;
    // opened directly (a link or a reload), go to Profile's Stats tab.
    const close = useCallback(() => {
        if (window.history.state?.idx > 0) {
            navigate(-1);
        } else {
            navigate("/profile?tab=stats", { replace: true });
        }
    }, [navigate]);

    const current = result?.year === year && result?.attempt === attempt ? result : null;

    if (!current) {
        return (
            <FullScreenMessage title="Loading your Sound Journey…" onClose={close}>
                <div className="mx-auto mt-4 h-1 w-40 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
                    <div className="h-full w-1/2 animate-pulse rounded-full bg-purple-500" />
                </div>
            </FullScreenMessage>
        );
    }

    if (current.error === "invalid_year") {
        return (
            <FullScreenMessage title="That isn't a year" onClose={close}>
                Sound Journeys are made for calendar years, such as /recap/2026.
            </FullScreenMessage>
        );
    }

    if (current.error === "recap_not_ready") {
        return (
            <FullScreenMessage title={`Your ${year} Sound Journey will be available on December 1, ${year}`} onClose={close}>
                Keep posting: every Echo you share in {year} will be part of it.
            </FullScreenMessage>
        );
    }

    if (current.error) {
        return (
            <FullScreenMessage title="Something went wrong" onClose={close}>
                <p role="alert">{current.error}</p>
                <button
                    type="button"
                    onClick={() => setAttempt((value) => value + 1)}
                    className="mt-6 rounded-full border border-white/15 bg-white/5 px-5 py-2 text-sm text-white transition hover:border-purple-400"
                >
                    Try again
                </button>
            </FullScreenMessage>
        );
    }

    const cards = buildRecapCards(current.recap);

    if (cards.length === 0) {
        return (
            <FullScreenMessage title={`No Echoes in ${current.recap.year}`} onClose={close}>
                Your Sound Journey is made from the Echoes you post during the year.
            </FullScreenMessage>
        );
    }

    const soundtrackIndex = savePlaylistOnArrival ? cards.findIndex(({ id }) => id === "soundtrack") : -1;

    if (soundtrackIndex >= 0) {
        cards[soundtrackIndex] = { ...cards[soundtrackIndex], autoSavePlaylist: true };
    }

    // Keyed by year so another year starts on its first card.
    return (
        <RecapViewer
            key={current.recap.year}
            cards={cards}
            year={current.recap.year}
            onClose={close}
            initialIndex={Math.max(soundtrackIndex, 0)}
        />
    );
}

export default SoundJourney;
