import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
    createCycleRecord,
    createEchoCycleService,
    getRandomCycleEndTime,
    isCycleActive
} from "./echoCycleService.js";

const HOUR = 60 * 60 * 1000;

/**
 * In-memory stand-in for echoCycleRepository.js: a named lock that
 * serializes callers, and the unique key on previous_cycle_id.
 */
function createFakeRepository({ cycles = [], onInsert } = {}) {
    const rows = [...cycles];
    let lockQueue = Promise.resolve();
    let inserts = 0;

    const latest = () =>
        rows.reduce(
            (best, cycle) => (!best || cycle.started_at > best.started_at ? cycle : best),
            null
        );

    return {
        rows,
        get inserts() {
            return inserts;
        },
        repository: {
            async findLatestCycle() {
                const cycle = latest();
                return cycle ? { ...cycle } : null;
            },

            async insertCycle(cycle) {
                await onInsert?.(cycle);

                const duplicate = rows.some((row) =>
                    row.id === cycle.id ||
                    (cycle.previous_cycle_id !== null &&
                        row.previous_cycle_id === cycle.previous_cycle_id)
                );

                if (duplicate) {
                    const error = new Error("Duplicate entry");
                    error.code = "ER_DUP_ENTRY";
                    throw error;
                }

                inserts += 1;
                rows.push({ ...cycle });
            },

            async withRotationLock(fn) {
                const run = lockQueue.then(fn);
                lockQueue = run.catch(() => {});
                return run;
            }
        }
    };
}

function cycle(id, startedAt, endsAt, previous = null) {
    return {
        id,
        started_at: new Date(startedAt),
        ends_at: new Date(endsAt),
        previous_cycle_id: previous
    };
}

describe("cycle timing", () => {
    it("ends between 10:00 and 20:00 on the next day", () => {
        const start = new Date(2026, 11, 9, 17, 30);

        for (const value of [0, 0.25, 0.5, 0.999999]) {
            const end = getRandomCycleEndTime(start, () => value);

            assert.equal(end.getDate(), 10);
            assert.ok(end.getHours() >= 10 && end.getHours() < 20, end.toString());
            assert.equal(end.getSeconds(), 0);
        }

        assert.equal(getRandomCycleEndTime(start, () => 0).getHours(), 10);
        assert.equal(getRandomCycleEndTime(start, () => 0.999999).getHours(), 19);
    });

    it("crosses month ends correctly", () => {
        const end = getRandomCycleEndTime(new Date(2026, 11, 31, 22), () => 0);

        assert.equal(end.getFullYear(), 2027);
        assert.equal(end.getMonth(), 0);
        assert.equal(end.getDate(), 1);
    });

    it("builds a record with the server's time and the previous cycle", () => {
        const now = new Date(2026, 11, 9, 12);
        const record = createCycleRecord(now, "cycle-1", () => 0);

        assert.equal(record.id, `cycle-${now.getTime()}`);
        assert.equal(record.started_at.getTime(), now.getTime());
        assert.equal(record.previous_cycle_id, "cycle-1");
        assert.ok(record.ends_at > now);
    });

    it("treats a cycle as active until its end time", () => {
        const current = cycle("c", 0, 10 * HOUR);

        assert.equal(isCycleActive(current, new Date(5 * HOUR)), true);
        assert.equal(isCycleActive(current, new Date(10 * HOUR)), false);
        assert.equal(isCycleActive(null, new Date()), false);
    });
});

describe("getCurrentCycle", () => {
    it("creates the first cycle when none exists", async () => {
        const fake = createFakeRepository();
        const now = new Date(2026, 11, 9, 12);
        const service = createEchoCycleService({ repository: fake.repository, now: () => now });

        const current = await service.getCurrentCycle();

        assert.equal(current.id, `cycle-${now.getTime()}`);
        assert.equal(current.previous_cycle_id, null);
        assert.equal(fake.rows.length, 1);
    });

    it("returns the active cycle without creating one", async () => {
        const existing = cycle("cycle-a", Date.UTC(2026, 11, 9), Date.UTC(2026, 11, 10, 12));
        const fake = createFakeRepository({ cycles: [existing] });
        const service = createEchoCycleService({
            repository: fake.repository,
            now: () => new Date(Date.UTC(2026, 11, 10))
        });

        assert.equal((await service.getCurrentCycle()).id, "cycle-a");
        assert.equal(fake.inserts, 0);
    });

    it("creates exactly one successor after the cycle ends", async () => {
        const ended = cycle("cycle-a", Date.UTC(2026, 11, 8), Date.UTC(2026, 11, 9, 12));
        const fake = createFakeRepository({ cycles: [ended] });
        const now = new Date(Date.UTC(2026, 11, 9, 13));
        const service = createEchoCycleService({ repository: fake.repository, now: () => now });

        const first = await service.getCurrentCycle();
        const second = await service.getCurrentCycle();

        assert.equal(first.previous_cycle_id, "cycle-a");
        assert.equal(first.id, second.id);
        assert.equal(fake.inserts, 1);
    });

    it("lets concurrent requests share one successor", async () => {
        const ended = cycle("cycle-a", Date.UTC(2026, 11, 8), Date.UTC(2026, 11, 9, 12));
        const fake = createFakeRepository({ cycles: [ended] });
        let tick = Date.UTC(2026, 11, 9, 13);

        // Every request sees a slightly later time, as real ones would.
        const service = createEchoCycleService({
            repository: fake.repository,
            now: () => new Date((tick += 1))
        });

        const results = await Promise.all(
            Array.from({ length: 5 }, () => service.getCurrentCycle())
        );

        assert.equal(fake.inserts, 1);
        assert.equal(new Set(results.map((result) => result.id)).size, 1);
        assert.equal(results[0].previous_cycle_id, "cycle-a");
    });

    it("lets concurrent requests share the very first cycle", async () => {
        const fake = createFakeRepository();
        let tick = Date.UTC(2026, 11, 9, 13);
        const service = createEchoCycleService({
            repository: fake.repository,
            now: () => new Date((tick += 1))
        });

        const results = await Promise.all(
            Array.from({ length: 3 }, () => service.getCurrentCycle())
        );

        assert.equal(fake.inserts, 1);
        assert.equal(new Set(results.map((result) => result.id)).size, 1);
    });

    it("returns the saved successor when another server inserted it first", async () => {
        const ended = cycle("cycle-a", Date.UTC(2026, 11, 8), Date.UTC(2026, 11, 9, 12));
        const fake = createFakeRepository({
            cycles: [ended],
            // Another instance, not sharing this lock, saves first.
            onInsert: async () => {
                if (!fake.rows.some((row) => row.id === "cycle-other")) {
                    fake.rows.push(cycle("cycle-other", Date.UTC(2026, 11, 9, 12, 30), Date.UTC(2026, 11, 10, 15), "cycle-a"));
                }
            }
        });
        const service = createEchoCycleService({
            repository: fake.repository,
            now: () => new Date(Date.UTC(2026, 11, 9, 13))
        });

        const current = await service.getCurrentCycle();

        assert.equal(current.id, "cycle-other");
        assert.equal(fake.inserts, 0);
    });

    it("passes on errors other than a duplicate", async () => {
        const fake = createFakeRepository({
            onInsert: async () => {
                throw Object.assign(new Error("connection lost"), { code: "ECONNRESET" });
            }
        });
        const service = createEchoCycleService({ repository: fake.repository });

        await assert.rejects(service.getCurrentCycle(), /connection lost/);
    });
});
