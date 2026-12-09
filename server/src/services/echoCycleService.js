// Echo cycles are owned by the server. The first request after the current
// cycle ends creates the next one ("lazy rotation"), so no scheduled job is
// needed. Rotation runs under a lock, and the unique key on
// previous_cycle_id guarantees at most one successor per cycle.

const END_HOUR_MIN = 10;
const END_HOUR_MAX = 20;

/**
 * A random time between 10:00 and 20:00 (server time) on the day after
 * startDate, as Echo has always used.
 */
export function getRandomCycleEndTime(startDate, random = Math.random) {
    const endDate = new Date(startDate);

    endDate.setDate(endDate.getDate() + 1);

    const minutesInWindow = (END_HOUR_MAX - END_HOUR_MIN) * 60;
    const offsetMinutes = Math.floor(random() * minutesInWindow);

    endDate.setHours(
        END_HOUR_MIN + Math.floor(offsetMinutes / 60),
        offsetMinutes % 60,
        0,
        0
    );

    return endDate;
}

export function createCycleRecord(now, previousCycleId, random = Math.random) {
    return {
        id: `cycle-${now.getTime()}`,
        started_at: new Date(now),
        ends_at: getRandomCycleEndTime(now, random),
        previous_cycle_id: previousCycleId ?? null
    };
}

export function isCycleActive(cycle, now) {
    return Boolean(cycle) && now < new Date(cycle.ends_at);
}

export function createEchoCycleService({
    repository,
    now = () => new Date(),
    random = Math.random
}) {
    if (!repository) {
        throw new Error("An echo cycle repository is required.");
    }

    async function rotate() {
        return repository.withRotationLock(async () => {
            // Another request may have rotated while we waited.
            const latest = await repository.findLatestCycle();
            const time = now();

            if (isCycleActive(latest, time)) {
                return latest;
            }

            const record = createCycleRecord(time, latest?.id, random);

            try {
                await repository.insertCycle(record);
            } catch (error) {
                // Another server instance saved the successor first.
                if (error?.code !== "ER_DUP_ENTRY") {
                    throw error;
                }
            }

            return repository.findLatestCycle();
        });
    }

    return {
        /**
         * The current cycle, creating the first one or the next one when
         * none is active.
         */
        async getCurrentCycle() {
            const latest = await repository.findLatestCycle();

            if (isCycleActive(latest, now())) {
                return latest;
            }

            return rotate();
        }
    };
}
