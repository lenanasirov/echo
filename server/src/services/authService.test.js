import assert from "node:assert/strict";
import { describe, it, after } from "node:test";

import { registerUser, verifyPassword } from "./authService.js";
import pool from "../db/connection.js";

after(() => pool.end());

// Stands in for MySQL's AUTO_INCREMENT: each insert gets the next ID.
function createFakeUsersTable() {
    const inserts = [];
    let nextId = 1790000000000;

    return {
        inserts,
        async query(sql, params) {
            inserts.push({ sql, params });
            return [{ insertId: nextId++ }];
        }
    };
}

const lena = {
    name: "Lena",
    username: "lena",
    email: "lena@example.com",
    password: "secret123"
};

describe("registerUser", () => {
    it("lets the database assign the ID", async () => {
        const table = createFakeUsersTable();

        const user = await registerUser(lena, { query: table.query });

        assert.equal(user.id, 1790000000000);
        assert.doesNotMatch(table.inserts[0].sql, /\bid\b/);
        assert.equal(table.inserts[0].params.length, 4);
    });

    it("gives two registrations in quick succession different IDs", async () => {
        const table = createFakeUsersTable();

        const [first, second] = await Promise.all([
            registerUser(lena, { query: table.query }),
            registerUser({ ...lena, username: "roni", email: "roni@example.com" }, { query: table.query })
        ]);

        assert.notEqual(first.id, second.id);
    });

    it("stores a password hash, not the password", async () => {
        const table = createFakeUsersTable();

        const user = await registerUser(lena, { query: table.query });
        const passwordHash = table.inserts[0].params[3];

        assert.notEqual(passwordHash, lena.password);
        assert.equal(await verifyPassword(lena.password, passwordHash), true);
        assert.deepEqual(Object.keys(user).sort(), ["email", "id", "name", "username"]);
    });
});
