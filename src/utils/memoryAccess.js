import { isMemoryOwner } from "./memoryUtils";

// UI behavior only. Which memories a viewer may see, and whether they are
// locked, is decided by the backend (server/src/services/memoryVisibility.js).

export function isCurrentCycleMemory(memory, currentCycle) {
    return (
        memory?.cycleId &&
        currentCycle?.id &&
        memory.cycleId === currentCycle.id
    );
}

export function canEditMemory(memory, user, currentCycle) {
    return (
        isMemoryOwner(memory, user) &&
        isCurrentCycleMemory(memory, currentCycle) 
    );
}
