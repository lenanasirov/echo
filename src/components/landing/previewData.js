import nightDrive from "../../assets/landing/night-drive.jpg";
import nightRain from "../../assets/landing/night-rain.jpg";
import summerSunset from "../../assets/landing/summer-sunset.jpg";

// Sample Echoes for the home page's previews. They have the shape the
// real cards read (a mood ID, a song, vibes), but the photos are local and
// the album covers are drawn, so nothing loads from outside.

export const SONGS = {
    spaceSong: {
        title: "Space Song",
        artist: "Beach House",
        cover: "linear-gradient(135deg, #312E81 0%, #7C3AED 55%, #F0ABFC 100%)"
    },
    nights: {
        title: "Nights",
        artist: "Frank Ocean",
        cover: "linear-gradient(135deg, #FDA4AF 0%, #F472B6 45%, #FDBA74 100%)"
    },
    goldenHour: {
        title: "Golden Hour",
        artist: "JVKE",
        cover: "linear-gradient(135deg, #F59E0B 0%, #EA580C 60%, #7C2D12 100%)"
    },
    yellow: {
        title: "Yellow",
        artist: "Coldplay",
        cover: "linear-gradient(135deg, #FDE047 0%, #FACC15 50%, #A16207 100%)"
    }
};

export const HERO_ECHO = {
    user: { name: "Maya" },
    place: "Route 2",
    time: "12m",
    photo: nightDrive,
    mood: "nostalgic",
    song: SONGS.spaceSong,
    caption: "Late night drive, windows down.",
    vibers: [
        { name: "Ben", vibe: "love" },
        { name: "Noa", vibe: "obsessed" },
        { name: "Dan", vibe: "aww" }
    ],
    vibeText: ["Ben", "Noa", "10 others"],
    commentCount: 3,
    latestComment: { name: "Noa", text: "this song at night 🖤" }
};

export const FEED_ECHO = {
    user: { name: "Ben" },
    place: "Tel Aviv",
    time: "2h",
    photo: nightRain,
    mood: "dreamy",
    song: SONGS.nights,
    caption: "Rain walk home.",
    vibers: [
        { name: "Maya", vibe: "wow" },
        { name: "Dan", vibe: "love" }
    ],
    vibeText: ["Maya", "Dan"],
    commentCount: 1
};

export const PROFILE = {
    user: { name: "Noa" },
    username: "noa",
    signatureSong: {
        title: "Ribs",
        artist: "Lorde",
        cover: "linear-gradient(135deg, #0EA5E9 0%, #6366F1 50%, #1E1B4B 100%)"
    },
    stats: [
        { value: "24", label: "Echoes" },
        { value: "18", label: "Friends" },
        { value: "🔥 7", label: "Day streak", valueClass: "text-orange-300" }
    ],
    echoes: [
        { day: "Today", mood: "grateful", photo: summerSunset, song: SONGS.goldenHour },
        { day: "Mon", mood: "dreamy", photo: nightRain, song: SONGS.nights },
        { day: "Sun", mood: "nostalgic", photo: nightDrive, song: SONGS.spaceSong },
        { day: "Sat", mood: "happy", song: SONGS.yellow }
    ]
};

export const NOTIFICATIONS = [
    { name: "Maya", action: "vibed 🥰 on your Echo", time: "2m", cover: SONGS.goldenHour.cover, isNew: true },
    { name: "Ben", action: "commented on your Echo", detail: "the sunset + this song 😭", time: "15m", cover: SONGS.goldenHour.cover, isNew: true },
    { name: "Dan", action: "sent you a friend request", time: "1h", request: true },
    { name: "Noa", action: "posted an Echo", detail: "Post yours to see it", time: "3h" },
    { name: "Lior", action: "and 4 others vibed on your Echo", time: "1d", cover: SONGS.nights.cover }
];
