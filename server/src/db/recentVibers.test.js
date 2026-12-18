// Runs the vibes preview query (the newest people to give each Echo a vibe)
// against a real MySQL server, in a throwaway database that is created for
// the test and dropped afterwards. Your own database is never touched.
//
// The limit and the order are done by MySQL, so only a real server can
// check them. The test needs a MySQL user that can create and drop
// databases, so it only runs when asked:
//
//   npm run test:db      (from server/, or test:server:db from the repo root)
//
// It uses the DB_HOST, DB_PORT, DB_USER and DB_PASSWORD settings from .env.

import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import mysql from "mysql2/promise";

import env from "../config/env.js";
import { getRecentVibers } from "../services/memoryService.js";
import { VIBERS_PREVIEW_SIZE } from "../services/vibeRules.js";

const RUN =
    process.env.DB_TESTS === "1" ||
    process.env.npm_lifecycle_event === "test:db";

const SCHEMA_URL = new URL("./schema.sql", import.meta.url);

const TEST_DATABASE = `echo_vibers_test_${process.pid}_${Date.now()}`;

// The schema, pointed at the test database. Fails instead of running
// anything if the file no longer names the echo database as expected.
async function schemaForTestDatabase() {
    const sql = await readFile(SCHEMA_URL, "utf8");
    const create = "CREATE DATABASE IF NOT EXISTS echo;";

    assert.equal((sql.match(/^USE echo;$/gm) ?? []).length, 1, "expected exactly one 'USE echo;' line");
    assert.equal(sql.split(create).length, 2, `expected one '${create}'`);

    const result = sql
        .replace(create, "")
        .replace(/^USE echo;$/m, `USE \`${TEST_DATABASE}\`;`);

    assert.doesNotMatch(result, /\becho\./, "no table may name the echo database");
    return result;
}

describe("the vibes preview: the newest people to give a vibe", { skip: !RUN && "set DB_TESTS=1 to run" }, () => {
    let admin;
    let db;

    const users = [];
    const memories = {};

    // Seconds after 10:00 on 1 March, so the order is easy to read.
    const at = (second) => `2026-03-01 10:00:${String(second).padStart(2, "0")}.000`;

    const setVibe = (memoryId, userId, vibe, second) => db.query(
        `INSERT INTO memory_vibes (memory_id, user_id, vibe, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE vibe = VALUES(vibe), updated_at = VALUES(updated_at)`,
        [memoryId, userId, vibe, at(second), at(second)]
    );

    const previewOf = async (memoryId) =>
        (await getRecentVibers([memoryId], db)).get(String(memoryId)) ?? [];

    before(async () => {
        const connection = {
            host: env.database.host,
            port: env.database.port,
            user: env.database.user,
            password: env.database.password,
            multipleStatements: true,
            dateStrings: true
        };

        assert.notEqual(TEST_DATABASE, env.database.name);

        admin = await mysql.createConnection(connection);
        await admin.query(`CREATE DATABASE \`${TEST_DATABASE}\``);
        await admin.query(await schemaForTestDatabase());

        db = await mysql.createConnection({ ...connection, database: TEST_DATABASE });

        for (let index = 1; index <= 8; index++) {
            const [result] = await db.query(
                `INSERT INTO users (name, username, email, password_hash)
                 VALUES (?, ?, ?, 'x')`,
                [`Person ${index}`, `person${index}`, `person${index}@example.test`]
            );
            users.push(result.insertId);
        }

        await db.query(
            `INSERT INTO echo_cycles (id, started_at, ends_at)
             VALUES ('cycle-1', '2026-03-01 00:00:00', '2026-03-02 00:00:00')`
        );

        for (const key of ["popular", "quiet", "none"]) {
            const [result] = await db.query(
                "INSERT INTO memories (user_id, cycle_id, mood) VALUES (?, 'cycle-1', 'happy')",
                [users[7]]
            );
            memories[key] = result.insertId;
        }

        // Seven people on the popular Echo, one second apart; person 1 first.
        for (let index = 0; index < 7; index++) {
            await setVibe(memories.popular, users[index], index % 2 ? "wow" : "love", index + 1);
        }

        // Two on the quiet one, at the same moment.
        await setVibe(memories.quiet, users[0], "hyped", 30);
        await setVibe(memories.quiet, users[1], "hyped", 30);

        // Person 7 has a selfie for Love it.
        await db.query(
            `INSERT INTO vibe_selfies (user_id, vibe, photo_url, photo_public_id)
             VALUES (?, 'love', 'https://example.test/selfie.jpg', 'selfie')`,
            [users[6]]
        );
    });

    after(async () => {
        await db?.end();

        if (admin) {
            await admin.query(`DROP DATABASE IF EXISTS \`${TEST_DATABASE}\``);
            await admin.end();
        }
    });

    test(`keeps at most ${VIBERS_PREVIEW_SIZE} people per Echo, newest first`, async () => {
        const preview = await previewOf(memories.popular);

        assert.deepEqual(
            preview.map((viber) => viber.username),
            ["person7", "person6", "person5", "person4", "person3"].slice(0, VIBERS_PREVIEW_SIZE)
        );
    });

    test("shows each person's name, vibe and face", async () => {
        const [newest] = await previewOf(memories.popular);

        assert.equal(newest.id, users[6]);
        assert.equal(newest.name, "Person 7");
        assert.equal(newest.vibe, "love");
        assert.equal(newest.face_url, "https://example.test/selfie.jpg");
        assert.equal(newest.in_the_moment, false);
        assert.ok(!("email" in newest));
    });

    test("answers for several Echoes at once, and leaves out Echoes without vibes", async () => {
        const recent = await getRecentVibers([memories.popular, memories.quiet, memories.none], db);

        assert.equal(recent.get(String(memories.popular)).length, VIBERS_PREVIEW_SIZE);
        assert.equal(recent.has(String(memories.none)), false);
    });

    test("breaks a tie by the newer account first", async () => {
        const preview = await previewOf(memories.quiet);

        assert.deepEqual(preview.map((viber) => viber.username), ["person2", "person1"]);
    });

    test("moves someone to the front when they change their vibe", async () => {
        await setVibe(memories.popular, users[0], "dying", 40);

        const preview = await previewOf(memories.popular);

        assert.equal(preview[0].username, "person1");
        assert.equal(preview[0].vibe, "dying");
        assert.equal(preview.length, VIBERS_PREVIEW_SIZE);
    });

    test("drops someone who removes their vibe, and the next newest moves in", async () => {
        await db.query("DELETE FROM memory_vibes WHERE memory_id = ? AND user_id = ?", [memories.popular, users[0]]);

        const preview = await previewOf(memories.popular);

        assert.ok(!preview.some((viber) => viber.username === "person1"));
        assert.deepEqual(
            preview.map((viber) => viber.username),
            ["person7", "person6", "person5", "person4", "person3"].slice(0, VIBERS_PREVIEW_SIZE)
        );
    });
});
