import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { createClientRequestId } from "./clientRequestId.js";

// Must match the server's accepted format (memoryVisibility.js).
const SERVER_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;

describe("createClientRequestId", () => {
    it("uses randomUUID when available", () => {
        const id = createClientRequestId();

        assert.match(id, SERVER_PATTERN);
        assert.notEqual(id, createClientRequestId());
    });

    it("falls back to getRandomValues outside a secure context", () => {
        const id = createClientRequestId({
            getRandomValues: (bytes) => globalThis.crypto.getRandomValues(bytes)
        });

        assert.match(id, /^[0-9a-f]{32}$/);
        assert.match(id, SERVER_PATTERN);
    });
});
