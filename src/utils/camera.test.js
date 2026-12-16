import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { describeCameraError, getCameraUnavailableReason, getSquareCrop } from "./camera.js";

describe("getCameraUnavailableReason", () => {
    const withCamera = { mediaDevices: { getUserMedia() {} } };

    it("is null when the camera can be tried", () => {
        assert.equal(getCameraUnavailableReason({ navigator: withCamera, isSecureContext: true }), null);
    });

    it("needs a secure page", () => {
        assert.match(getCameraUnavailableReason({ navigator: withCamera, isSecureContext: false }), /secure/);
    });

    it("needs a browser that can open a camera", () => {
        assert.match(getCameraUnavailableReason({ navigator: {}, isSecureContext: true }), /can't open a camera/);
        assert.match(getCameraUnavailableReason({ navigator: undefined, isSecureContext: true }), /can't open a camera/);
    });
});

describe("describeCameraError", () => {
    it("explains blocked access, a missing camera and a busy one", () => {
        assert.match(describeCameraError({ name: "NotAllowedError" }), /blocked/);
        assert.match(describeCameraError({ name: "NotFoundError" }), /No camera/);
        assert.match(describeCameraError({ name: "NotReadableError" }), /busy/);
        assert.match(describeCameraError(new Error("?")), /couldn't be opened/);
        assert.match(describeCameraError(undefined), /couldn't be opened/);
    });
});

describe("getSquareCrop", () => {
    it("takes the centred square", () => {
        assert.deepEqual(getSquareCrop(1280, 720), { x: 280, y: 0, size: 720 });
        assert.deepEqual(getSquareCrop(720, 1280), { x: 0, y: 280, size: 720 });
        assert.deepEqual(getSquareCrop(500, 500), { x: 0, y: 0, size: 500 });
    });
});
