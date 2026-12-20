import { useSelector, useDispatch } from "react-redux";
import { useParams, useNavigate, Link } from "react-router-dom";
import { useEffect, useState } from "react";

import { updateMemory, fetchMemories, deleteMemory } from "../store/slices/memoriesSlice";
import { canEditMemory } from "../utils/memoryAccess";
import { isMemoryOwner } from "../utils/memoryUtils";
import { useAuth } from "../hooks/useAuth";
import useImage from "../hooks/useImage";
import EditEchoForm from "../components/memory/EditEchoForm";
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
                Loading Echo...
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
                        Echo not found
                    </h1>

                    <p className="mt-3 text-zinc-400">
                        The Echo you're trying to edit doesn't exist.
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
                        You can only edit your own Echoes.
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
                        Echoes from earlier days can no longer be edited.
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
                Loading Echo...
            </div>
        );
    }


    const pauseSong = async () => {
        try {
            await pause();
        } catch (pauseError) {
            console.error("Failed to pause Spotify playback:", pauseError);
        }
    };

    // The photo stays as posted: only the mood, song and caption change.
    const handleSave = async ({ mood, song, caption }) => {
        setError("");

        try {
            await dispatch(
                updateMemory({
                    memoryId: memory.id,
                    memoryData: { ...memory, mood, song, caption }
                })
            ).unwrap();
        } catch (updateError) {
            console.error("Failed to update memory:", updateError);
            setError(
                typeof updateError === "string" && updateError
                    ? updateError
                    : "Couldn't save your changes. Please try again."
            );
            return;
        }

        await pauseSong();
        navigate(-1);
    };

    const handleDelete = async () => {
        setError("");

        try {
            await dispatch(deleteMemory(memory.id)).unwrap();
        } catch (deleteError) {
            console.error("Failed to delete memory:", deleteError);
            setError("Couldn't delete your Echo. Please try again.");
            throw deleteError;
        }

        // Its page is gone too, so not back to it. Leaves first, so this
        // page never shows "not found" for the Echo just deleted.
        navigate("/feed", { replace: true });
        pauseSong();
    };

    const handleCancel = async () => {
        await pauseSong();
        navigate(-1);
    };

    return (
        <section className="px-5 pt-2 pb-10 sm:px-8 sm:py-10">
            <EditEchoForm
                memory={memory}
                imageUrl={imageUrl}
                onSave={handleSave}
                onCancel={handleCancel}
                onDelete={handleDelete}
                error={error}
            />
        </section>
    );
}

export default EditMemory;