import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
    BIO_MAX_LENGTH,
    MAX_FAVORITE_GENRES,
    clampCropOffset,
    countCharacters,
    describeStreak,
    formatJoined,
    isBioTooLong,
    isValidUsername,
    getCropRect,
    getCropView,
    getProfileChanges,
    toGenreLabels,
    toStoredCrop,
    toggleGenre
} from "./profile.js";

const user = {
    name: "Lena",
    username: "lena",
    bio: "Hi",
    profileSong: { id: "4uLU6hMCjMI75M1A2tKUQC", title: "Song", artist: "Artist", albumArtUrl: null },
    favoriteGenres: ["pop"]
};

const unchanged = {
    name: "Lena",
    username: "lena",
    bio: "Hi",
    profileSong: { ...user.profileSong },
    favoriteGenres: ["pop"]
};

describe("getProfileChanges", () => {
    it("sends nothing when nothing changed, ignoring surrounding spaces", () => {
        assert.deepEqual(getProfileChanges(user, { ...unchanged, name: " Lena " }), {});
    });

    it("sends only what changed", () => {
        assert.deepEqual(
            getProfileChanges(user, { ...unchanged, bio: "  New bio ", favoriteGenres: ["pop", "jazz"] }),
            { bio: "New bio", favoriteGenres: ["pop", "jazz"] }
        );
    });

    it("clears the bio and the profile song", () => {
        assert.deepEqual(
            getProfileChanges(user, { ...unchanged, bio: "   ", profileSong: null }),
            { bio: null, profileSong: null }
        );
    });

    it("treats a missing bio like an empty one", () => {
        assert.deepEqual(getProfileChanges({ ...user, bio: null }, { ...unchanged, bio: "" }), {});
    });

    it("sends a new song in the API's shape", () => {
        const song = { id: "1", title: "Other", artist: "B", albumArtUrl: "https://x", extra: true };

        assert.deepEqual(getProfileChanges(user, { ...unchanged, profileSong: song }).profileSong, {
            id: "1",
            title: "Other",
            artist: "B",
            albumArtUrl: "https://x"
        });
    });
});

describe("genres", () => {
    it("toggles genres up to the limit", () => {
        assert.deepEqual(toggleGenre([], "pop"), ["pop"]);
        assert.deepEqual(toggleGenre(["pop", "rock"], "pop"), ["rock"]);

        const full = ["pop", "rock", "jazz"];
        assert.equal(full.length, MAX_FAVORITE_GENRES);
        assert.equal(toggleGenre(full, "folk"), full);
    });

    it("labels known genres and skips unknown ones", () => {
        assert.deepEqual(toGenreLabels(["rnb", "polka"]), [{ id: "rnb", label: "R&B" }]);
        assert.deepEqual(toGenreLabels(), []);
    });
});

describe("profile line", () => {
    it("says when someone joined", () => {
        assert.equal(formatJoined("2026-12-09T12:00:00"), "Joined Dec 2026");
        assert.equal(formatJoined(null), null);
        assert.equal(formatJoined("nope"), null);
    });

    it("spells out the streak", () => {
        assert.equal(describeStreak(1), "1-day streak");
        assert.equal(describeStreak(12), "12-day streak");
        assert.equal(describeStreak(undefined), "0-day streak");
    });
});

describe("isBioTooLong", () => {
    it("allows up to the limit, ignoring outer spaces", () => {
        assert.equal(isBioTooLong("a".repeat(160)), false);
        assert.equal(isBioTooLong(`  ${"a".repeat(160)}  `), false);
        assert.equal(isBioTooLong("a".repeat(161)), true);
        assert.equal(isBioTooLong(null), false);
    });
});

describe("countCharacters", () => {
    it("counts an emoji as one character, like the server", () => {
        assert.equal(countCharacters("🎧🎧"), 2);
        assert.equal(countCharacters("x".repeat(BIO_MAX_LENGTH)), BIO_MAX_LENGTH);
    });
});

describe("photo cropping", () => {
    const image = { width: 2000, height: 1000 };

    it("cuts the centre square at zoom 1", () => {
        assert.deepEqual(getCropRect(image, 200, 1, { x: 0, y: 0 }), { x: 500, y: 0, size: 1000 });
    });

    it("cuts a smaller square when zoomed in", () => {
        assert.deepEqual(getCropRect(image, 200, 2, { x: 0, y: 0 }), { x: 750, y: 250, size: 500 });
    });

    it("moving the image right shows more of its left side", () => {
        assert.equal(getCropRect(image, 200, 1, { x: 100, y: 0 }).x, 0);
    });

    it("keeps the image covering the frame", () => {
        assert.deepEqual(clampCropOffset(image, 200, 1, { x: 500, y: 50 }), { x: 100, y: 0 });
        assert.deepEqual(clampCropOffset(image, 200, 1, { x: -500, y: -50 }), { x: -100, y: 0 });
    });

    it("saves a crop as fractions of the image", () => {
        assert.deepEqual(toStoredCrop(image, { x: 750, y: 250, size: 500 }), { x: 0.375, y: 0.25, size: 0.5 });
        assert.deepEqual(toStoredCrop(image, { x: -0.0001, y: 0, size: 1000 }), { x: 0, y: 0, size: 1 });
    });

    it("shows a saved crop in the frame again", () => {
        for (const [zoom, offset] of [[1, { x: 0, y: 0 }], [2, { x: 40, y: -30 }], [1.5, { x: -100, y: 50 }]]) {
            const view = getCropView(image, 200, toStoredCrop(image, getCropRect(image, 200, zoom, offset)), 3);

            assert.ok(Math.abs(view.zoom - zoom) < 1e-4, `zoom ${view.zoom} for ${zoom}`);
            assert.ok(Math.abs(view.offset.x - offset.x) < 0.01 && Math.abs(view.offset.y - offset.y) < 0.01,
                `offset ${JSON.stringify(view.offset)} for ${JSON.stringify(offset)}`);
        }
    });

    it("keeps a saved crop within the zoom limit and the image", () => {
        const view = getCropView(image, 200, { x: 0.9, y: 0.9, size: 0.1 }, 3);

        assert.equal(view.zoom, 3);
        assert.deepEqual(view.offset, clampCropOffset(image, 200, 3, view.offset));
    });
});

describe("isValidUsername", () => {
    it("accepts letters, numbers, dots and underscores up to 30 characters", () => {
        assert.equal(isValidUsername("queen_lena"), true);
        assert.equal(isValidUsername("dj.max_99"), true);
        assert.equal(isValidUsername("a".repeat(30)), true);
    });

    it("rejects spaces, other symbols, empty and too-long names", () => {
        assert.equal(isValidUsername("Queen Lena"), false);
        assert.equal(isValidUsername("lena!"), false);
        assert.equal(isValidUsername("  "), false);
        assert.equal(isValidUsername("a".repeat(31)), false);
    });

    it("allows an unchanged older username", () => {
        assert.equal(isValidUsername("Old Name", "Old Name"), true);
        assert.equal(isValidUsername("Old Name2", "Old Name"), false);
    });
});
