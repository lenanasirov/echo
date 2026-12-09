// MySQL access for Echo cycles. Dates are passed to mysql2 as Date objects
// so they are stored and read in the same time zone.

const ROTATION_LOCK = "echo_cycle_rotation";
const LOCK_TIMEOUT_SECONDS = 10;

function toCycle(row) {
    return row
        ? {
            id: row.id,
            started_at: row.started_at,
            ends_at: row.ends_at,
            previous_cycle_id: row.previous_cycle_id
        }
        : null;
}

export function createEchoCycleRepository({ query, getConnection }) {
    if (typeof query !== "function" || typeof getConnection !== "function") {
        throw new Error("Database query and connection functions are required.");
    }

    return {
        async findLatestCycle() {
            const [rows] = await query(
                `
                SELECT
                    id,
                    started_at,
                    ends_at,
                    previous_cycle_id
                FROM echo_cycles
                ORDER BY started_at DESC, created_at DESC
                LIMIT 1
                `
            );

            return toCycle(rows[0]);
        },

        async insertCycle(cycle) {
            await query(
                `
                INSERT INTO echo_cycles (
                    id,
                    started_at,
                    ends_at,
                    previous_cycle_id
                )
                VALUES (?, ?, ?, ?)
                `,
                [
                    cycle.id,
                    cycle.started_at,
                    cycle.ends_at,
                    cycle.previous_cycle_id
                ]
            );
        },

        /**
         * Runs fn while holding a MySQL named lock, so only one request
         * at a time creates a cycle, including the very first one.
         */
        async withRotationLock(fn) {
            const connection = await getConnection();

            try {
                const [[{ acquired }]] = await connection.query(
                    "SELECT GET_LOCK(?, ?) AS acquired",
                    [ROTATION_LOCK, LOCK_TIMEOUT_SECONDS]
                );

                if (acquired !== 1) {
                    const error = new Error("Echo is busy starting a new cycle. Please try again.");
                    error.status = 503;
                    error.code = "cycle_rotation_busy";
                    throw error;
                }

                try {
                    return await fn();
                } finally {
                    await connection.query("SELECT RELEASE_LOCK(?)", [ROTATION_LOCK]);
                }
            } finally {
                connection.release();
            }
        }
    };
}
