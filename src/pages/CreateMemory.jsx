import { useNavigate } from "react-router-dom";

import { useDispatch, useSelector } from "react-redux";

import { useState } from "react";

import { createMemory } from "../store/slices/memoriesSlice";

import { useAuth } from "../hooks/useAuth";

import MemoryForm from "../components/memory/MemoryForm";

import useSpotifyPlayer from "../components/spotify/useSpotifyPlayer";

import { createClientRequestId } from "../utils/clientRequestId";

function CreateMemory() {
    const dispatch = useDispatch();

    const navigate = useNavigate();

    const [error, setError] = useState("");

    // One request ID per visit to this page, not per click. The server
    // assigns the memory ID; this only lets it recognize a retry. If a save
    // reaches the server but its response is lost, a retry reuses the ID
    // and the server rejects it as a duplicate instead of saving it twice.
    const [clientRequestId] = useState(createClientRequestId);

    const { user, applyStreak } = useAuth();

    const { cycle } = useSelector(
        (state) => state.echoCycle
    );

    const { pause } = useSpotifyPlayer();

    const handleCreate = async ({
        imageFile,
        selectedMood,
        caption,
        selectedSong
    }) => {
        setError("");

        if (!cycle) {
            setError(
                "Couldn't save your Echo. Please check your connection and try again."
            );
            return;
        }

        const newMemory = {
            clientRequestId,
            user: {
                id: user.id,
                name: user.name,
                username: user.username,
                avatarUrl: user.avatarUrl
            },
            imageFile,
            song: selectedSong,
            mood: selectedMood,
            caption,
            location: "Ashdod, Israel",
            createdAt: new Date().toISOString(),
            vibeCount: 0,
            viewerVibe: null,
            vibeCounts: {},
            recentVibers: [],
            comments: []
        };

        try {
            const result = await dispatch(createMemory(newMemory)).unwrap();
            applyStreak(result.streak);
        } catch (createError) {
            console.error("Failed to create memory:", createError);
            setError(
                typeof createError === "string" && createError
                    ? createError
                    : "Couldn't save your Echo. Please try again."
            );
            return;
        }

        try {
            await pause();
        } catch (error) {
            console.error("Failed to pause Spotify playback:", error);
        }
        
        navigate("/feed");
    };

    return (
        <section
            className="
                px-8
                py-12
                md:py-16
            "
        >
            <div
                className="
                    mx-auto
                    max-w-3xl
                "
            >
                <h1
                    className="
                        text-4xl
                        font-bold
                    "
                >
                    Create an Echo
                </h1>

                <p
                    className="
                        mt-2
                        text-zinc-400
                    "
                >
                    Capture a moment and give it a soundtrack.
                </p>

                <div
                    className="
                        mt-10
                        rounded-3xl
                        border
                        border-white/10
                        bg-[#15151D]
                        p-8
                    "
                >
                    <MemoryForm
                        submitLabel="Share Echo"
                        onSubmit={handleCreate}
                        error={error}
                    />
                </div>
            </div>
        </section>
    );
}

export default CreateMemory;