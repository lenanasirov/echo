import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { getApiBaseUrl, isLoopbackHost } from "./apiBaseUrl.js";

const LOCAL_API = "http://127.0.0.1:5000/api";

describe("getApiBaseUrl", () => {
    it("uses the configured API on this computer", () => {
        assert.equal(getApiBaseUrl("127.0.0.1", LOCAL_API), LOCAL_API);
        assert.equal(getApiBaseUrl("localhost", LOCAL_API), LOCAL_API);
    });

    it("sends a phone on the same Wi-Fi through the dev server", () => {
        assert.equal(getApiBaseUrl("192.168.1.23", LOCAL_API), "/api");
        assert.equal(getApiBaseUrl("192.168.1.23", "http://localhost:5000/api"), "/api");
    });

    it("falls back to localhost:5000 without a configured API", () => {
        assert.equal(getApiBaseUrl("127.0.0.1", ""), "http://localhost:5000/api");
        assert.equal(getApiBaseUrl("10.0.0.5", undefined), "/api");
    });

    it("always uses a deployed API as it is", () => {
        assert.equal(getApiBaseUrl("echo.example.com", "https://api.echo.example.com/api"), "https://api.echo.example.com/api");
        assert.equal(getApiBaseUrl("192.168.1.23", "https://api.echo.example.com/api"), "https://api.echo.example.com/api");
    });

    it("keeps a relative API address, and the configured one without a page", () => {
        assert.equal(getApiBaseUrl("192.168.1.23", "/api"), "/api");
        assert.equal(getApiBaseUrl(undefined, LOCAL_API), LOCAL_API);
    });
});

describe("isLoopbackHost", () => {
    it("knows this computer's own addresses", () => {
        for (const host of ["localhost", "127.0.0.1", "[::1]", "LOCALHOST"]) {
            assert.equal(isLoopbackHost(host), true, host);
        }

        for (const host of ["192.168.1.23", "echo.example.com", "", null]) {
            assert.equal(isLoopbackHost(host), false, String(host));
        }
    });
});
