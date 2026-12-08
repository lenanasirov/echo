import { useSelector, useDispatch } from "react-redux";
import { useParams, useNavigate, Link } from "react-router-dom";
import { useEffect, useState } from "react";

import { updateMemory, fetchMemories } from "../store/slices/memoriesSlice";
import { canEditMemory } from "../utils/memoryAccess";
import { isMemoryOwner } from "../utils/memoryUtils";
import { useAuth } from "../hooks/useAuth";
import useImage from "../hooks/useImage";
import MemoryForm from "../components/memory/MemoryForm";
import Button from "../components/common/Button";
import useSpotifyPlayer from "../components/spotify/useSpotifyPlayer";

function EditMemory(){
    const { id } = useParams();
    const { user } = useAuth();

    const dispatch = useDispatch();
    const navigate= useNavigate();
    const [error, setError] = useState("");

    const { memories, status } = useSelector(
        (state) => state.memories
    );

    const { cycle } = useSelector(
        (state) => state.echoCycle
    );

    const { pause } = useSpotifyPlayer();

    useEffect(() => {
        if (status === "idle") {
            dispatch(fetchMemories());
        }
    }, [status, dispatch]);

    const memory = memories.find(
        (memory) => memory.id === Number(id)
    );

    const isOwner = isMemoryOwner(memory, user);
    const canEdit = canEditMemory(memory, user, cycle);

    const { imageUrl, isLoading} = useImage(memory?.image);

    if (status === "loading") {
        return (
            <div className="px-8 py-12 text-center text-zinc-400">
                Loading memory...
            </div>
        );
    }

    if (status === "success" && !memory){
        return(
            <div 
                className="
                flex
                min-h-[70vh]
                items-center
                justify-center
                px-6
                text-center
                "
            >
                <div>
                    <h1 className="text-3xl font-bold">
                        Memory not found
                    </h1>

                    <p className="mt-3 text-zinc-400">
                        The memory you're trying to edit doesn't exist.
                    </p>

                    <Link to="/feed">
                        <Button className="mt-8">
                            Back to Feed
                        </Button>
                    </Link>
                </div>

            </div>
        );
    }

    if (status === "success" && !isOwner) {
        return (
            <div
                className="
                    flex
                    min-h-[70vh]
                    items-center
                    justify-center
                    px-6
                    text-center
                "
            >
                <div>
                    <h1 className="text-3xl font-bold">
                        Access denied
                    </h1>
    
                    <p className="mt-3 text-zinc-400">
                        You can only edit your own memories.
                    </p>
    
                    <Link to="/feed">
                        <Button className="mt-8">
                            Back to Feed
                        </Button>
                    </Link>
                </div>
            </div>
        );
    }
    
    if (!canEdit) {
        return (
            <div
                className="
                    flex
                    min-h-[70vh]
                    items-center
                    justify-center
                    px-6
                    text-center
                "
            >
                <div>
                    <h1 className="text-3xl font-bold">
                        Editing unavailable
                    </h1>
    
                    <p className="mt-3 text-zinc-400">
                        Memories from previous moments can no longer be edited.
                    </p>
    
                    <Link to="/feed">
                        <Button className="mt-8">
                            Back to Feed
                        </Button>
                    </Link>
                </div>
            </div>
        );
    }

    if (isLoading) {
        return (
            <div className="px-8 py-12 text-center text-zinc-400">
                Loading memory...
            </div>
        );
    }


    const handleEdit = async ({
        imageFile, 
        selectedMood, 
        caption, 
        selectedSong, 
        existingImage
    }) => {
        const updatedMemory = {
            ...memory,
            image: existingImage,
            mood: selectedMood,
            caption,
            song: selectedSong,
            ...(imageFile ? {imageFile} : {})
        };

        setError("");

        try{
            await dispatch(
                updateMemory({
                    memoryId: memory.id,
                    memoryData: updatedMemory
                })
            ).unwrap();

            try {
                await pause();
            } catch (pauseError) {
                console.error(
                    "Failed to pause Spotify playback:",
                    pauseError
                );
            }

            navigate(-1);
        } catch (updateError) {
            console.error("Failed to update memory:", updateError);
            setError(
                typeof updateError === "string" && updateError
                    ? updateError
                    : "Couldn't save your changes. Please try again."
            );
        }
    };

    return(
        <section className="px-8 py-12 md:py-16">
            <div className="mx-auto max-w-3xl">

                <h1 className="text-4xl font-bold">
                    Edit Memory
                </h1>

                <p className="mt-2 text-zinc-400">
                    Update your moment and its soundtrack.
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
                        initialMemory={memory}
                        initialImagePreview={imageUrl}
                        submitLabel="Save Changes"
                        onSubmit={handleEdit}
                        error={error}
                    />
                </div>

            </div>
        </section>
    );

}

export default EditMemory;