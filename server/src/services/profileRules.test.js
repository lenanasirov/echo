import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
    BIO_MAX_LENGTH,
    GENRES,
    isValidUsername,
    normalizeBio,
    normalizeFavoriteGenres,
    normalizeProfileSong,
    parseAvatarCrop,
    parseFavoriteGenres,
    toUserUpdates,
    withProfileDetails
} from "./profileRules.js";

const TRACK_ID = "4uLU6hMCjMI75M1A2tKUQC";

describe("toUserUpdates", () => {
    it("turns location sharing on or off, and nothing else", () => {
        assert.deepEqual(toUserUpdates({ shareLocation: true }), { updates: ["share_location = ?"], values: [true] });
        assert.deepEqual(toUserUpdates({ shareLocation: false }).values, [false]);
        for (const value of ["true", 1, null]) {
            assert.throws(() => toUserUpdates({ shareLocation: value }), { status: 400, code: "invalid_share_location" });
        }
    });

    it("turns showing the neighbourhood on or off", () => {
        assert.deepEqual(toUserUpdates({ shareNeighbourhood: true }), { updates: ["share_neighbourhood = ?"], values: [true] });
        assert.throws(() => toUserUpdates({ shareNeighbourhood: "yes" }), { status: 400, code: "invalid_share_neighbourhood" });
    });

    it("keeps profile fields", () => {
        assert.deepEqual(
            toUserUpdates({ name: "Lena", bio: "Hi" }),
            { updates: ["name = ?", "bio = ?"], values: ["Lena", "Hi"] }
        );
    });

    it("trims the name and username and requires them", () => {
        assert.deepEqual(toUserUpdates({ name: " Lena ", username: " lena " }).values, ["Lena", "lena"]);
        assert.throws(() => toUserUpdates({ name: "  " }), { status: 400, code: "invalid_name" });
        assert.throws(() => toUserUpdates({ username: null }), { status: 400, code: "invalid_username" });
    });

    it("ignores streaks, the photo, the old emoji and anything else a client sends", () => {
        assert.deepEqual(
            toUserUpdates({
                avatar: "🎧",
                streak: 99,
                lastStreakCycleId: "cycle-x",
                last_streak_cycle_id: "cycle-x",
                id: 5,
                password_hash: "x",
                avatar_url: "https://evil.example/x.jpg",
                avatar_public_id: "x"
            }),
            { updates: [], values: [] }
        );
    });

    it("saves the profile song as its four columns, or clears them", () => {
        const song = { id: TRACK_ID, title: " Song ", artist: "Artist", albumArtUrl: "https://i.scdn.co/a.jpg" };

        assert.deepEqual(toUserUpdates({ profileSong: song }), {
            updates: [
                "profile_song_spotify_track_id = ?",
                "profile_song_title = ?",
                "profile_song_artist = ?",
                "profile_song_album_art_url = ?"
            ],
            values: [TRACK_ID, "Song", "Artist", "https://i.scdn.co/a.jpg"]
        });

        assert.deepEqual(toUserUpdates({ profileSong: null }).values, [null, null, null, null]);
    });

    it("saves genres as a list of IDs", () => {
        assert.deepEqual(toUserUpdates({ favoriteGenres: ["pop", "jazz"] }), {
            updates: ["favorite_genres = ?"],
            values: ["pop,jazz"]
        });
    });

    it("rejects the whole change when a detail is invalid", () => {
        assert.throws(
            () => toUserUpdates({ name: "Lena", bio: "x".repeat(BIO_MAX_LENGTH + 1) }),
            { status: 400, code: "bio_too_long" }
        );
    });
});

describe("normalizeBio", () => {
    it("trims, and stores an empty bio as null", () => {
        assert.equal(normalizeBio("  Hello  "), "Hello");
        assert.equal(normalizeBio("   "), null);
        assert.equal(normalizeBio(null), null);
    });

    it("allows exactly the limit, counting emoji as one character", () => {
        assert.equal(normalizeBio("x".repeat(BIO_MAX_LENGTH)).length, BIO_MAX_LENGTH);
        assert.ok(normalizeBio("🎧".repeat(BIO_MAX_LENGTH)));
        assert.throws(() => normalizeBio("🎧".repeat(BIO_MAX_LENGTH + 1)), { code: "bio_too_long" });
    });

    it("rejects anything but text", () => {
        assert.throws(() => normalizeBio(42), { status: 400, code: "invalid_bio" });
    });
});

describe("normalizeProfileSong", () => {
    it("accepts a song without a Spotify ID or album art", () => {
        assert.deepEqual(normalizeProfileSong({ title: "Song" }), {
            spotifyTrackId: null,
            title: "Song",
            artist: null,
            albumArtUrl: null
        });
    });

    it("accepts spotifyTrackId in place of id", () => {
        assert.equal(normalizeProfileSong({ spotifyTrackId: TRACK_ID, title: "Song" }).spotifyTrackId, TRACK_ID);
    });

    for (const [label, song] of [
        ["no title", { id: TRACK_ID, title: "  " }],
        ["a bad track ID", { id: "not-a-track", title: "Song" }],
        ["an http album art URL", { title: "Song", albumArtUrl: "http://i.scdn.co/a.jpg" }],
        ["a non-URL album art", { title: "Song", albumArtUrl: "javascript:alert(1)" }],
        ["a too-long title", { title: "x".repeat(256) }],
        ["a list", [TRACK_ID]],
        ["text", "Song"]
    ]) {
        it(`rejects ${label}`, () => {
            assert.throws(() => normalizeProfileSong(song), { status: 400, code: "invalid_profile_song" });
        });
    }
});

describe("favourite genres", () => {
    it("drops duplicates and stores none as null", () => {
        assert.equal(normalizeFavoriteGenres(["pop", "pop", "rock"]), "pop,rock");
        assert.equal(normalizeFavoriteGenres([]), null);
        assert.equal(normalizeFavoriteGenres(null), null);
    });

    it("allows up to three known genres", () => {
        assert.throws(() => normalizeFavoriteGenres(["pop", "rock", "jazz", "folk"]), { status: 400, code: "too_many_genres" });
        assert.throws(() => normalizeFavoriteGenres(["polka"]), { status: 400, code: "invalid_genres" });
        assert.throws(() => normalizeFavoriteGenres("pop"), { status: 400, code: "invalid_genres" });
    });

    it("reads stored genres, skipping any no longer on the list", () => {
        assert.deepEqual(parseFavoriteGenres("pop,polka,jazz"), ["pop", "jazz"]);
        assert.deepEqual(parseFavoriteGenres(null), []);
    });

    it("has unique IDs", () => {
        assert.equal(new Set(GENRES.map((genre) => genre.id)).size, GENRES.length);
    });
});

describe("parseAvatarCrop", () => {
    it("reads a framing from an object or its JSON text", () => {
        assert.deepEqual(parseAvatarCrop({ x: 0, y: 0.25, size: 1 }), { x: 0, y: 0.25, size: 1 });
        assert.deepEqual(parseAvatarCrop('{"x":0.1,"y":0.2,"size":0.5,"extra":1}'), { x: 0.1, y: 0.2, size: 0.5 });
    });

    it("rejects anything that isn't a framing", () => {
        for (const value of [null, undefined, "", "not json", "[]", 5, { x: 0, y: 0 },
            { x: -0.1, y: 0, size: 0.5 }, { x: 0, y: 1.5, size: 0.5 }, { x: 0, y: 0, size: 0 },
            { x: "0", y: 0, size: 0.5 }, { x: 0, y: 0, size: Infinity }]) {
            assert.equal(parseAvatarCrop(value), null, JSON.stringify(value));
        }
    });
});

describe("withProfileDetails", () => {
    it("presents the photo, song and genres, and hides storage columns", () => {
        assert.deepEqual(
            withProfileDetails({
                id: 1,
                name: "Lena",
                avatar_url: "https://res.cloudinary.com/x.jpg",
                avatar_public_id: "echo/avatars/x",
                avatar_original_url: "https://res.cloudinary.com/o.jpg",
                avatar_original_public_id: "echo/avatars/originals/o",
                avatar_crop: '{"x":0.1,"y":0.2,"size":0.5}',
                profile_song_spotify_track_id: TRACK_ID,
                profile_song_title: "Song",
                profile_song_artist: "Artist",
                profile_song_album_art_url: null,
                favorite_genres: "pop,jazz"
            }),
            {
                id: 1,
                name: "Lena",
                avatar_url: "https://res.cloudinary.com/x.jpg",
                avatar_original_url: "https://res.cloudinary.com/o.jpg",
                avatar_crop: { x: 0.1, y: 0.2, size: 0.5 },
                profile_song: { id: TRACK_ID, title: "Song", artist: "Artist", albumArtUrl: null },
                favorite_genres: ["pop", "jazz"]
            }
        );
    });

    it("gives empty details for a user who set none", () => {
        assert.deepEqual(withProfileDetails({ id: 2 }), {
            id: 2,
            avatar_url: null,
            avatar_original_url: null,
            avatar_crop: null,
            profile_song: null,
            favorite_genres: []
        });
    });
});

describe("withProfileDetails and location sharing", () => {
    it("shows the setting on the user's own account only", () => {
        assert.equal(withProfileDetails({ id: 1, share_location: 1 }).share_location, true);
        assert.equal(withProfileDetails({ id: 1, share_location: 0 }).share_location, false);
        assert.equal("share_location" in withProfileDetails({ id: 1 }), false);
        assert.equal(withProfileDetails({ id: 1, share_neighbourhood: 1 }).share_neighbourhood, true);
        assert.equal("share_neighbourhood" in withProfileDetails({ id: 1 }), false);
    });
});

describe("the username rule", () => {
    it("accepts letters, numbers, dots and underscores", () => {
        for (const name of ["lena", "Lena_2", "a.b", "x", "a".repeat(30)]) {
            assert.equal(isValidUsername(name), true, name);
            assert.deepEqual(toUserUpdates({ username: name }).values, [name]);
        }
    });

    it("rejects spaces, @ and other characters, and long names", () => {
        for (const name of ["Queen Lena", "@lena", "lena!", "לנה", "a".repeat(31)]) {
            assert.equal(isValidUsername(name), false, name);
            assert.throws(() => toUserUpdates({ username: name }), { status: 400, code: "invalid_username" }, name);
        }
    });

    it("lets an older username through unchanged", () => {
        assert.deepEqual(toUserUpdates({ username: "Queen Lena" }, { currentUsername: "Queen Lena" }).values, ["Queen Lena"]);
        assert.throws(() => toUserUpdates({ username: "Queen Lena2" }, { currentUsername: "Queen Lena" }), { code: "invalid_username" });
    });
});
