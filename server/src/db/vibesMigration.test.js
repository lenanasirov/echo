// Runs migration 011 against a real MySQL server, in a throwaway database
// that is created for the test and dropped afterwards. Your own database is
// never touched.
//
// The test needs a MySQL user that can create and drop databases, so it only
// runs when asked:
//
//   npm run test:migrations      (from server/, or test:server:migrations
//                                 from the repo root; test:db runs it too)
//
// It uses the DB_HOST, DB_PORT, DB_USER and DB_PASSWORD settings from .env.

import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import mysql from "mysql2/promise";

import env from "../config/env.js";

const RUN =
    process.env.MIGRATION_TESTS === "1" ||
    process.env.npm_lifecycle_event === "test:migrations" ||
    process.env.npm_lifecycle_event === "test:db";

const SCHEMA_URL = new URL("./schema.sql", import.meta.url);
const MIGRATION_URL = new URL("./migrations/011_vibes.sql", import.meta.url);

const TEST_DATABASE = `echo_migration_test_${process.pid}_${Date.now()}`;

// Points a SQL file at the test database. Fails instead of running anything
// if the file no longer names the echo database the way we expect.
function forTestDatabase(sql, database, { createsDatabase }) {
    const use = sql.match(/^USE echo;$/gm) ?? [];
    assert.equal(use.length, 1, "expected exactly one 'USE echo;' line");

    let result = sql.replace(/^USE echo;$/m, `USE \`${database}\`;`);

    if (createsDatabase) {
        const create = "CREATE DATABASE IF NOT EXISTS echo;";
        assert.equal(result.split(create).length, 2, `expected one '${create}'`);
        result = result.replace(create, "");
    }

    assert.doesNotMatch(result, /\becho\./, "no table may name the echo database");
    return result;
}

// The schema as it was before migration 011.
async function createSchemaBefore011(connection) {
    const schema = forTestDatabase(await readFile(SCHEMA_URL, "utf8"), TEST_DATABASE, {
        createsDatabase: true
    });

    await connection.query(schema);
    await connection.query(`
        DROP TABLE memory_vibes;
        DROP TABLE vibe_selfies;
        ALTER TABLE users DROP COLUMN last_vibe;
    `);
}

async function runMigration(connection) {
    const migration = forTestDatabase(await readFile(MIGRATION_URL, "utf8"), TEST_DATABASE, {
        createsDatabase: false
    });

    await connection.query(migration);
}

describe("migration 011: likes become Love it vibes", { skip: !RUN && "set MIGRATION_TESTS=1 to run" }, () => {
    let connection;

    const users = {};
    const memories = {};

    const LIKED_AT = {
        bOnAnna: "2026-03-01 10:00:00.123",
        cOnAnna: "2026-03-02 11:30:00.456",
        annaOnB: "2026-03-03 09:15:00.789",
        cOnB: "2026-03-04 20:45:00.000",
        annaOnOwn: "2026-03-05 08:00:00.000"
    };

    before(async () => {
        connection = await mysql.createConnection({
            host: env.database.host,
            port: env.database.port,
            user: env.database.user,
            password: env.database.password,
            multipleStatements: true,
            dateStrings: true
        });

        assert.notEqual(TEST_DATABASE, env.database.name);

        await connection.query(`CREATE DATABASE \`${TEST_DATABASE}\``);
        await createSchemaBefore011(connection);

        for (const name of ["anna", "ben", "cleo"]) {
            const [result] = await connection.query(
                `INSERT INTO users (name, username, email, password_hash)
                 VALUES (?, ?, ?, 'x')`,
                [name, name, `${name}@example.test`]
            );
            users[name] = result.insertId;
        }

        await connection.query(
            `INSERT INTO echo_cycles (id, started_at, ends_at)
             VALUES ('cycle-1', '2026-03-01 00:00:00', '2026-03-08 00:00:00')`
        );

        const memoryOwners = {
            anna: users.anna,
            ben: users.ben,
            annaUnliked: users.anna
        };

        for (const [key, owner] of Object.entries(memoryOwners)) {
            const [result] = await connection.query(
                `INSERT INTO memories (user_id, cycle_id, mood)
                 VALUES (?, 'cycle-1', 'happy')`,
                [owner]
            );
            memories[key] = result.insertId;
        }

        const likes = [
            [memories.anna, users.ben, LIKED_AT.bOnAnna],
            [memories.anna, users.cleo, LIKED_AT.cOnAnna],
            [memories.anna, users.anna, LIKED_AT.annaOnOwn],
            [memories.ben, users.anna, LIKED_AT.annaOnB],
            [memories.ben, users.cleo, LIKED_AT.cOnB]
        ];

        await connection.query(
            "INSERT INTO memory_likes (memory_id, user_id, created_at) VALUES ?",
            [likes]
        );

        await runMigration(connection);
    });

    after(async () => {
        if (!connection) return;

        await connection.query(`DROP DATABASE IF EXISTS \`${TEST_DATABASE}\``);
        await connection.end();
    });

    async function vibesOf(memoryId) {
        const [rows] = await connection.query(
            `SELECT user_id, vibe, photo_url, photo_public_id, created_at, updated_at
             FROM memory_vibes
             WHERE memory_id = ?
             ORDER BY user_id`,
            [memoryId]
        );
        return rows.map((row) => ({ ...row, user_id: Number(row.user_id) }));
    }

    test("each like from a friend becomes a Love it vibe at the time it was liked", async () => {
        assert.deepEqual(await vibesOf(memories.anna), [
            {
                user_id: users.ben,
                vibe: "love",
                photo_url: null,
                photo_public_id: null,
                created_at: LIKED_AT.bOnAnna,
                updated_at: LIKED_AT.bOnAnna
            },
            {
                user_id: users.cleo,
                vibe: "love",
                photo_url: null,
                photo_public_id: null,
                created_at: LIKED_AT.cOnAnna,
                updated_at: LIKED_AT.cOnAnna
            }
        ]);

        assert.deepEqual(
            (await vibesOf(memories.ben)).map(({ user_id, vibe, created_at }) => ({
                user_id,
                vibe,
                created_at
            })),
            [
                { user_id: users.anna, vibe: "love", created_at: LIKED_AT.annaOnB },
                { user_id: users.cleo, vibe: "love", created_at: LIKED_AT.cOnB }
            ]
        );
    });

    test("counts are unchanged, except likes on your own Echo", async () => {
        const [rows] = await connection.query(`
            SELECT m.id,
                   (SELECT COUNT(*) FROM memory_likes l WHERE l.memory_id = m.id) AS likes,
                   (SELECT COUNT(*) FROM memory_likes l
                     WHERE l.memory_id = m.id AND l.user_id = m.user_id) AS own_likes,
                   (SELECT COUNT(*) FROM memory_vibes v WHERE v.memory_id = m.id) AS vibes
            FROM memories m
            ORDER BY m.id
        `);

        const counts = Object.fromEntries(
            rows.map((row) => [
                Number(row.id),
                {
                    likes: Number(row.likes),
                    ownLikes: Number(row.own_likes),
                    vibes: Number(row.vibes)
                }
            ])
        );

        assert.deepEqual(counts, {
            [memories.anna]: { likes: 3, ownLikes: 1, vibes: 2 },
            [memories.ben]: { likes: 2, ownLikes: 0, vibes: 2 },
            [memories.annaUnliked]: { likes: 0, ownLikes: 0, vibes: 0 }
        });

        for (const { likes, ownLikes, vibes } of Object.values(counts)) {
            assert.equal(vibes, likes - ownLikes);
        }
    });

    test("a like on your own Echo is not copied", async () => {
        const [rows] = await connection.query(
            `SELECT COUNT(*) AS count
             FROM memory_vibes v
             INNER JOIN memories m ON m.id = v.memory_id
             WHERE v.user_id = m.user_id`
        );

        assert.equal(Number(rows[0].count), 0);
    });

    test("likes are kept, and no selfies or last vibes are made up", async () => {
        const [[likes]] = await connection.query(
            "SELECT COUNT(*) AS count FROM memory_likes"
        );
        const [[selfies]] = await connection.query(
            "SELECT COUNT(*) AS count FROM vibe_selfies"
        );
        const [lastVibes] = await connection.query(
            "SELECT last_vibe FROM users ORDER BY id"
        );

        assert.equal(Number(likes.count), 5);
        assert.equal(Number(selfies.count), 0);
        assert.deepEqual(
            lastVibes.map((row) => row.last_vibe),
            [null, null, null]
        );
    });

    test("the migrated tables match schema.sql", async () => {
        const [migrated] = await connection.query(
            `SELECT table_name, column_name, column_type, is_nullable, column_default
             FROM information_schema.columns
             WHERE table_schema = ?
               AND (table_name IN ('memory_vibes', 'vibe_selfies')
                    OR (table_name = 'users' AND column_name = 'last_vibe'))
             ORDER BY table_name, column_name`,
            [TEST_DATABASE]
        );

        const freshDatabase = `${TEST_DATABASE}_fresh`;
        const schema = forTestDatabase(await readFile(SCHEMA_URL, "utf8"), freshDatabase, {
            createsDatabase: true
        });

        try {
            await connection.query(`CREATE DATABASE \`${freshDatabase}\``);
            await connection.query(schema);

            const [fresh] = await connection.query(
                `SELECT table_name, column_name, column_type, is_nullable, column_default
                 FROM information_schema.columns
                 WHERE table_schema = ?
                   AND (table_name IN ('memory_vibes', 'vibe_selfies')
                        OR (table_name = 'users' AND column_name = 'last_vibe'))
                 ORDER BY table_name, column_name`,
                [freshDatabase]
            );

            assert.ok(fresh.length > 0);
            assert.deepEqual(migrated, fresh);
        } finally {
            await connection.query(`DROP DATABASE IF EXISTS \`${freshDatabase}\``);
            await connection.query(`USE \`${TEST_DATABASE}\``);
        }
    });
});
