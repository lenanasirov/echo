/**
 * Runs work(query) inside one MySQL transaction on its own connection.
 * Every query made through `query` is committed together when work
 * resolves, or rolled back together when it throws.
 */
export async function runInTransaction(pool, work) {
    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();
        const result = await work((...args) => connection.query(...args));
        await connection.commit();
        return result;
    } catch (error) {
        try {
            await connection.rollback();
        } catch {
            // Keep the original error; the connection is released below.
        }

        throw error;
    } finally {
        connection.release();
    }
}
