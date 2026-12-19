import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { describeCameraError, fitWithin, getCameraUnavailableReason, getCenteredCrop, getSquareCrop } from "./camera.js";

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

describe("getCenteredCrop", () => {
    it("takes the centred 3:4 part of a wide frame", () => {
        assert.deepEqual(getCenteredCrop(1280, 720, 3 / 4), { x: 370, y: 0, width: 540, height: 720 });
    });

    it("takes the centred 3:4 part of a tall frame", () => {
        assert.deepEqual(getCenteredCrop(1080, 1920, 3 / 4), { x: 0, y: 240, width: 1080, height: 1440 });
    });

    it("keeps a frame that already has the shape", () => {
        assert.deepEqual(getCenteredCrop(900, 1200, 3 / 4), { x: 0, y: 0, width: 900, height: 1200 });
    });
});

describe("fitWithin", () => {
    it("scales a large crop down to the long side", () => {
        assert.deepEqual(fitWithin(1080, 1440, 1440), { width: 1080, height: 1440 });
        assert.deepEqual(fitWithin(2160, 2880, 1440), { width: 1080, height: 1440 });
    });

    it("never scales up", () => {
        assert.deepEqual(fitWithin(540, 720, 1440), { width: 540, height: 720 });
    });
});
