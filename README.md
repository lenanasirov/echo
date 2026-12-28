# Echo 🎧

![Echo: every moment has a soundtrack](docs/linkedin-thumbnail.png)

A music-focused social diary where users capture the soundtrack of their moments.

[See the screenshots](#-screenshots)

> **Status:** finished in December 2026. No new features are planned.

Echo allows users to share authentic experiences through:

🎵 A song — searchable and playable through Spotify

😊 A mood

📸 A photo

💭 A personal thought

Instead of creating a curated online identity, Echo focuses on capturing real moments and the emotions connected to them.

## A note on wording: Echo and today

On screen, a shared moment is an **Echo**, and the current posting period is **today** ("Today's Echo", "Share an Echo to unlock your friend's"). Inside the app, an Echo is never called a memory and "cycle" is never shown; the landing page uses "memories" only in its everyday sense.

The code, database and API keep their original names:

* An Echo is a row in the `memories` table, served by `/api/memories` and kept in the `memoriesSlice` Redux slice.
* "Today" is the current row in `echo_cycles`; each memory has a `cycle_id`.

So this README says "memory" and "cycle" when it describes code, tables and endpoints, and "Echo" and "today" when it describes what users see.

---

# 💡 The Idea

In today's social platforms, people often share carefully selected highlights of their lives.

Echo explores a different approach: preserving the small, authentic moments that define our everyday experiences.

Because music is deeply connected to memory, every moment can be represented by a song that captures how we felt at that exact time.

---

# ✨ Vision

## Every moment has a soundtrack.

Echo aims to become a personal timeline of emotions, memories, and experiences — allowing users to revisit their lives through the songs, feelings, and moments that shaped them.

By connecting music, visuals, and personal stories, Echo creates a unique way to remember and share life's moments.

---

# 🎨 Design Philosophy

Echo focuses on creating an emotional and immersive experience.

The design direction:

🌙 **Dark-first aesthetic**

🎧 **Music-centered interactions**

📸 **Authentic moments over curated content**

✨ **Smooth animations and transitions**

🎨 **Visual identity influenced by album artwork and emotions**

---

# 🛠 Tech Stack

## Frontend

* React
* Vite
* Redux Toolkit
* React Router
* Tailwind CSS
* Framer Motion
* React Icons
* Axios

## Backend

* Node.js
* Express.js
* MySQL
* JWT
* bcryptjs

## Browser Storage

* **localStorage** — Frontend-only Echo cycle notification and reminder state, whether each year's Sound Journey banner was seen or hidden, plus non-secret cross-tab change signals.
* **sessionStorage** — The page to return to after Spotify authorization, a song waiting to play, and whether the opening animation has played in this tab.

## External Services

* **Cloudinary** — Integrated cloud storage for memory images, including uploads, replacements, and deletion cleanup.
* **Spotify Web API** — Song search, account connection (OAuth 2.0 with PKCE), and playback control.
* **Spotify Web Playback SDK** — Plays songs directly in the browser as the "Echo Web Player" device.
* **OpenStreetMap Nominatim** — Names the place a new Echo is posted from ("Ashdod, Israel"), from a rounded position (see [Places](#places)).

## Testing

* Node.js built-in test runner (`node:test`)


---

# 🚀 Getting Started

## Prerequisites

* Node.js 22 or newer
* MySQL 8
* A Cloudinary account
* A Spotify Developer app — optional; playback in the browser also requires a **Spotify Premium** account

## 1. Install dependencies

```bash
npm install
npm install --prefix server
```

## 2. Create the database

For a new database, run the full schema:

```bash
mysql -u root -p < server/src/db/schema.sql
```

For an existing database, run the migrations it doesn't have yet, in order, instead of recreating the schema:

```bash
# Databases created before the Spotify integration
mysql -u root -p < server/src/db/migrations/001_spotify_user_connections.sql

# Databases created before server-generated memory IDs
mysql -u root -p < server/src/db/migrations/002_server_memory_ids.sql

# Databases created before friendships
mysql -u root -p < server/src/db/migrations/003_friendships.sql

# Databases created before server-owned cycles
mysql -u root -p < server/src/db/migrations/004_server_owned_cycles.sql

# Databases created before server-generated user IDs
mysql -u root -p < server/src/db/migrations/005_server_user_ids.sql

# Databases with cycles created before server-owned cycles
mysql -u root -p < server/src/db/migrations/006_fix_shifted_cycle_times.sql

# Databases created before notifications
mysql -u root -p < server/src/db/migrations/007_notifications.sql

# Databases created before profile photos and details
mysql -u root -p < server/src/db/migrations/008_profile_details.sql

# Databases created before profile photo originals (run after 008)
mysql -u root -p < server/src/db/migrations/009_profile_photo_originals.sql

# Databases with Echoes saved before mood IDs
mysql -u root -p < server/src/db/migrations/010_mood_ids.sql

# Databases created before vibes
mysql -u root -p < server/src/db/migrations/011_vibes.sql

# Databases created before Echo selfies
mysql -u root -p < server/src/db/migrations/012_echo_selfies.sql

# Databases created before places on Echoes
mysql -u root -p < server/src/db/migrations/013_location_sharing.sql

# Databases created before neighborhood places (run after 013)
mysql -u root -p < server/src/db/migrations/014_location_neighbourhood.sql

# Databases created before comment replies and @mentions (run after 014)
mysql -u root -p < server/src/db/migrations/015_comment_replies.sql
```

Migrations `002` to `005`, `007` to `009`, and `011` to `015` are required:

* Without `002`, creating a memory fails because the `client_request_id` column is missing.
* Without `003`, every memory read fails because the `friendships` table is missing.
* Without `004`, two requests starting the next cycle at the same moment could split it in two. The migration file includes a query to check existing data first.
* Without `005`, registration fails with "Field 'id' doesn't have a default value", because the server no longer sends a user ID.
* Without `007`, vibes, comments and friend requests fail, because each one also saves a notification in the missing `notifications` table. New memories are still saved, but friends aren't told about them.
* Without `008` or `009`, signing in and loading the signed-in user fail, because those queries read the profile photo and detail columns these migrations add.
* Without `011`, signing in and every memory read fail, because they read `users.last_vibe` and the `memory_vibes` table. Run it once: it copies existing likes as 🥰 Love it vibes (except likes on your own Echo, since vibes can't go there) and leaves `memory_likes` in place, unused.
* Without `012`, every memory read and new Echo fail, because they use the `selfie_url` column for the selfie taken with each Echo's photo. Existing Echoes simply have no selfie.
* Without `013` or `014`, signing in and loading users fail, because those queries read the `share_location` and `share_neighbourhood` settings these migrations add. Both start off for every existing user.
* Without `015`, comments fail to load or post, because they read the `parent_id` and `reply_to_id` columns it adds for replies, and reply and mention notifications can't be saved. Existing comments become top comments; nothing else changes.

Migration `010` converts moods saved as text (such as "😊 Happy") to mood IDs (`happy`). It's safe to run more than once, and the app shows and counts old moods correctly even before it runs.

Migration `006` corrects data and is safe to run more than once. Cycles created before server-owned cycles were saved with start times that are 2 or 3 hours early (the UTC offset); it restores each start time from the cycle's ID. The migration file includes a query to preview the cycles it changes. A database created from `schema.sql` after that change has nothing to fix.

## 3. Configure environment variables

Copy the example files and fill in the values:

```bash
cp .env.example .env
cp server/.env.example server/.env
```

Generate the Spotify token encryption key and add it to `server/.env`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

See [Environment Configuration](#environment-configuration) for every variable.

## 4. Configure the Spotify app (optional)

Echo runs without Spotify. If any Spotify variable is missing, the server logs a warning naming it and starts with Spotify features disabled: users type a song title and artist instead of searching, and playback is hidden. See [Running Without Spotify](#running-without-spotify).

To enable Spotify, in the [Spotify Developer Dashboard](https://developer.spotify.com/dashboard):

1. Create an app and enable the **Web API** and **Web Playback SDK**.
2. Add `http://127.0.0.1:5173/spotify/callback` as a Redirect URI. It must match `SPOTIFY_REDIRECT_URI` exactly. To connect Spotify from a phone too, also add the phone's `https` address (see [Over https with Tailscale](#over-https-with-tailscale-camera-on-the-phone)).
3. While the app is in Development Mode, add each Spotify account that will connect to Echo under **User Management**.

## 5. Run the app

```bash
npm run dev --prefix server   # API on http://127.0.0.1:5000
npm run dev                   # Frontend on http://127.0.0.1:5173
```

Open the app at **`http://127.0.0.1:5173`**, not `localhost`. Spotify only accepts loopback IP redirect URIs, and the session cookie is tied to the API's host, so the frontend, the API and the redirect URI must all use `127.0.0.1`.

`vite.config.js` already serves the app on `127.0.0.1:5173`. If port 5173 is busy, Vite stops with an error instead of switching ports, because the Spotify redirect URI only works on 5173.

## 6. Open Echo on your phone (optional)

To try Echo on a phone on the same Wi-Fi, start the frontend with `dev:phone` instead of `dev` (the API stays the same):

```bash
npm run dev --prefix server   # API on http://127.0.0.1:5000
npm run dev:phone             # Frontend on 127.0.0.1:5173 and on your network
```

Vite lists a **Network** address such as `http://192.168.1.23:5173`; open it in the phone's browser. On your computer, keep using `http://127.0.0.1:5173`. If the phone can't load the page, allow Node.js through the computer's firewall for private networks.

* **How it reaches the API.** The phone can't reach `127.0.0.1` on your computer, so a page opened from another address sends its API requests to `/api` on that address, and the Vite dev server passes them on to the API (`src/utils/apiBaseUrl.js` and `server.proxy` in `vite.config.js`). Sign-in works there as usual. A deployed API address is always used as it is.
* **Songs on the phone.** Spotify's in-browser player only runs in desktop browsers on secure pages, so on a phone (or any page that isn't secure) Play starts the song on your **Spotify app** instead, through Spotify Connect: open the Spotify app first if Echo asks you to. Pause, resume and the progress bar control the app too, and leaving the page pauses the song Echo started. This needs Spotify Premium and the `user-read-playback-state` and `user-modify-playback-state` scopes (in `SPOTIFY_USER_SCOPES`). See [Playing on the Spotify app](#playing-on-the-spotify-app).
* **What doesn't work over plain `http`.** Browsers only allow the camera on secure pages (`https`, or the computer itself). Over the Wi-Fi address the camera can't be used: snapped reactions and taking a vibe selfie say why, while choosing a vibe selfie from your photos still works. Connecting Spotify can't happen there either, since Spotify only sends you back to `https` or `127.0.0.1` addresses: Echo says so. For both, use `https` (below), or connect Spotify on the computer.
* **On the home screen.** Echo has a web app manifest (`public/manifest.webmanifest`) and the Echo icon for the browser tab (`favicon-32.png`, `favicon.png`) and phones (`apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, and `icon-maskable-512.png` for Android's shaped icons), made from two pictures in `src/assets/logo/`: the browser tab shows the glossy "E" alone (`echo-icon-e.png`), as the whole word is too small to read at tab size, and the phone icons show the whole glossy "Echo" (`echo-icon-word.png`), both on a dark rounded square. The tab and install icons keep its rounded corners (transparent outside them); the iPhone icon is a full square, as iOS rounds it itself. A phone that added Echo before keeps the old icon until it's removed from the Home Screen and added again. **Add to Home Screen** (Safari's Share menu on iPhone, Chrome's menu on Android) gives Echo its own icon and opens it full-screen. Once Echo is served over `https`, Android can also install it as an app.

### Over `https` with Tailscale (camera on the phone)

For the camera on the phone, the page must be `https`. If the computer and the phone are both on [Tailscale](https://tailscale.com), Tailscale can give the dev server a trusted `https` address that only your own devices can open, on your Wi-Fi or not:

1. In the Tailscale admin console, under **DNS**, turn on **MagicDNS** and **HTTPS Certificates** (once).
2. Start the API and the frontend as usual (`npm run dev` is enough; `dev:phone` isn't needed).
3. On the computer, run:

   ```bash
   tailscale serve --bg --https=8443 http://127.0.0.1:5173
   ```

4. Open the address it prints, such as `https://my-pc.my-tailnet.ts.net:8443`, on the phone. Your computer can keep using `http://127.0.0.1:5173` at the same time.

Vite accepts `*.ts.net` addresses (`server.allowedHosts` in `vite.config.js`), and API requests go through `/api` as above. Snapped reactions and taking a vibe selfie work there.

To connect Spotify from the phone too, add the address's callback as a second Redirect URI in the Spotify Developer Dashboard, and put both in `SPOTIFY_REDIRECT_URI`, separated by a space:

```env
SPOTIFY_REDIRECT_URI=http://127.0.0.1:5173/spotify/callback https://my-pc.my-tailnet.ts.net:8443/spotify/callback
```

Restart the API after changing `.env`. Echo sends each address back to its own redirect URI: the computer to `127.0.0.1`, the phone to its `https` address. `--bg` keeps it running after restarts; `tailscale serve --https=8443 off` stops it. Port 8443 leaves the address's default port free for anything else you serve. Songs play on your Spotify app, as above.

---

# 🧪 Testing

Echo uses Node's built-in test runner. No extra test framework is required.

| Command               | Runs                                    |
| --------------------- | --------------------------------------- |
| `npm test`            | Frontend tests in `src/**/*.test.js`    |
| `npm run test:server` | Backend tests in `server/src/**/*.test.js` |
| `npm run test:all`    | Both suites                             |
| `npm run test:server:migrations` | Migration `011` on a real MySQL server (see below) |
| `npm run test:server:db` | Every test that needs a real MySQL server: the migration test and the vibes preview query |
| `npm run lint`        | ESLint                                  |

The migration test creates a throwaway database, loads the schema as it was before migration `011`, adds sample users, Echoes and likes, runs the migration and checks that every like from a friend became a 🥰 Love it vibe at the time it was liked, with counts unchanged except likes on your own Echo. It then drops the database. Your own database is not touched, but the `DB_USER` in `server/.env` must be allowed to create and drop databases, so this test is not part of `test:all`.

`test:server:db` also runs the vibes preview query the same way, in its own throwaway database: each Echo keeps at most its 5 newest vibers, newest first (a tie goes to the newer account), several Echoes are answered at once, someone who changes their vibe moves to the front, and someone who removes it drops out for the next newest.

Tests focus on the logic where mistakes are most costly:

* Spotify OAuth state, PKCE, and token encryption
* Refresh-token rotation and safe handling of concurrent requests
* Spotify session isolation between Echo accounts and across tabs
* Player recovery after a stale Spotify device ID
* Pause verification so only Echo's own player is paused
* Song search: result normalization, app-token caching, and error, timeout, and rate-limit handling
* Spotify routes: login required on every endpoint, and the `spotify_not_configured` mode
* Memory visibility: own, friends', non-friends', past-cycle, locked, and unlocked memories, locked previews, and vibe/comment access
* Memory routes: login required on every endpoint
* Echo cycles: end-time window, lazy rotation, one successor under concurrent requests, past-cycle edits rejected, and login required on the cycle endpoint
* Streaks: consecutive cycles, a second post in the same cycle, restarting after a missed cycle, the effective streak, and that clients can't set streak fields
* Friendships: requests, crossed and concurrent requests, who may accept, decline, or cancel, removal, search, and profiles
* Friend and user routes: login required, error codes, and no email addresses in responses
* Statistics: matching songs and artists, moods, totals, longest streak, monthly and hourly activity, time to first post, year filtering in any time zone, and that only the signed-in user's memories count
* Sound Journey recap: first and last memory, each month's mood, parts of the day, the Echo with the biggest aura and the vibe given most, whether the year has ended, a required `year`, the December 1 release and the Feed window, and which cards and Feed banner to show
* Registration: the database assigns the user ID, concurrent registrations get different IDs, and only the password hash is stored
* Notifications: who is told about friend requests, acceptances, vibes, comments and friends' posts (never about their own actions), one post notification per friend per cycle, grouping vibes on the same memory, removal when an action is undone or fails, paging, unread counts, marking as read, the 90-day cleanup, and login required on every endpoint
* Profiles: bio, signature song and genre validation (including clearing each one), profile responses without email addresses or storage IDs, photo framing, and replacing or removing a photo and its original, including cleanup when an upload or save fails
* Vibes: the 8 regular and 16 extra vibes and their match between server and app, which vibes a reaction accepts (extra vibes only with an in-the-moment photo, regular vibes never with one), no vibes on your own Echo, the paging cursor, page size and order, the vibe filter, the 5-person preview and counts per vibe, nothing on locked memories, the summary line ("Mostly", a single vibe, ties) and its names, and login required on the vibe endpoints
* Vibe selfies and faces: saving, replacing and removing a selfie for each regular vibe (never an extra one), deleting replaced photos and new photos whose save failed, which face a person shows (in-the-moment selfie, else vibe selfie, else profile photo), your faces updating after a selfie changes, and the camera's messages when it can't be opened
* Notification text and links: naming one person, two ("Dana and Eli"), or two and the rest ("Dana, Eli and 2 others"), where each notification leads, comment anchors, and the unread badge

---

# 🏗 Application Architecture

Echo follows a client-server architecture where the backend and MySQL database are the source of truth for persistent application data.

Authentication is handled by the backend using JWTs stored in an HttpOnly cookie.

```text
                         ┌──────────────┐
                         │    MySQL     │
                         │   Database   │
                         └──────▲───────┘
                                │
                            Services
                                │
                           Controllers
                                │
                              Routes
                                │
                         ┌──────▼───────┐
                         │ Express API  │
                         └──────▲───────┘
                                │
                         JWT + HttpOnly
                              Cookie
                                │
                              Axios
                                │
                         ┌──────▼───────┐
                         │    Redux     │
                         │    Toolkit   │
                         └──────▲───────┘
                                │
                         ┌──────▼───────┐
                         │    React     │
                         │      UI      │
                         └──────────────┘
```

## Opening Animation

When Echo opens in a tab, "Echo" is written by hand as one continuous line in about 1.1 seconds, a small glowing pen tip leading it: from the swash on the left, up the E and round its loops, through the c, up and round the h, into the o and out along the swash on the right. Each letter appears only as the pen passes. The logo then springs (a slight overshoot) while two soft copies ripple out behind it like an echo, and the screen fades away, about 2.4 seconds in all. It plays once per tab, not on moving between pages or reloading. A click, Escape, Enter or Space skips it. With reduced motion, the logo shows at once and fades within a second. If the logo hasn't loaded after 2.5 seconds, the animation is skipped.

* **How it works.** The logo is a raster image, so it can't be drawn letter by letter itself. Instead, a pen line runs along the centre of its letters (`ECHO_PEN` in `src/utils/splash.js`), and when the splash starts, every pixel of the logo is given the moment the pen reaches it: the time of the nearest point of the line, measured through the letters themselves, so the ink follows each letter's real shape and never jumps across a gap (`revealTimes`). Each frame, the pixels the pen has reached are drawn from the real logo onto a canvas, with a soft edge where the ink is still flowing, so it keeps its gloss and colours and no part of a letter can be missed. The pen is **lifted** moving on to the c and the o (`ECHO_LIFTS`), so those letters start from the right place. The component is `src/components/splash/EchoSplash.jsx` (props: `onDone`, `durationMs`, `showMaskGuide`, `backdrop`).
* **In development,** a small "Replay splash" button (bottom left) plays it again, and `?splash=guide` opens it with the pen's line and the lifts (dashed) drawn over a faint logo, to line them up with the letters.

## Navigation

* **Desktop:** the Feed, Create Echo and Friends tabs sit in the middle. The notification bell and the account menu (the user's photo) sit apart on the right. The account menu has Profile, Edit profile and Log out, and works with the keyboard and Escape.
* **Phones:** a top bar with Friends, the logo and the bell, and a tab bar at the bottom with Feed, a raised Create button, and Profile. See [Notifications](#notifications) for the bell on each size.
* The welcome steps use a layout without navigation (`FocusLayout`), which still provides the Spotify player.

## Profiles

Every user can add, change or remove:

* **A profile photo.** A chosen photo is framed in a circle (drag or arrow keys to move, a slider to zoom) and saved straight away. The 512 × 512 crop is shown everywhere a user appears. The original is stored too (at most 2048 px) with its framing, so **Edit photo** reopens it where it was left and can zoom out as well as in. **Remove photo** deletes both; without a photo, the first letter of the name is shown.
* **A bio** of up to 160 characters, with a counter.
* **A signature song**, picked with the song search and playable on the profile.
* **Up to 3 favourite genres** from a fixed list.

The profile shows the photo on a vinyl record (the photo itself stays still) that spins while the signature song plays, and one row of numbers (Echoes, Friends, day streak and top mood) that everyone can see. A streak of 0 shows a faded, grey 🔥. Edit Profile (`/profile/edit`) and the welcome steps use the same fields and the same endpoints.

* **Your Echoes, as a Polaroid album.** Your profile's Echoes tab groups your Echoes by month, under handwritten month headings. Each is a small Polaroid: the photo in the Instax Mini's 46 × 62 window (or, without one, the album art whole and sharp on a plain dark tile), the caption handwritten on the deep bottom edge (or the day, when the caption is long or missing), "♪ Song · Artist" under it, and the mood emoji as a sticker on the corner. Each Polaroid leans 1 to 2.5° (half that on phones), always the same for the same Echo (`getEchoTilt` in `src/utils/echoGrid.js`). On hover it straightens and lifts, and its vibes and comments show on a paper label; with reduced motion nothing moves.
* **A friend's profile** has a Friends ▾ button whose menu holds **Remove friend** (which asks first). Their Echo from today shows under the card as the same print as in the Feed, so you can vibe and comment from there; it's locked until you've shared yours. When they haven't shared one, a quiet line says so.

## Welcome Steps

After registering, new users land on `/welcome` instead of the Feed:

1. **Add a profile photo**
2. **Tell friends about you**: bio and favourite genres
3. **Pick your signature song**

* A progress bar shows the step; its segments together form one purple-to-pink gradient, and screen readers hear "Step N of 3".
* Every step has **Skip**. Finishing or skipping the last step opens the Feed, and **Set up later** leaves at any point.
* Each step saves through the same endpoints as Edit Profile.
* The step is kept in the address (`/welcome?step=song`), so a reload, or coming back from Spotify sign-in, returns to it. Focus moves to each step's title.

## The Feed Card and the Echo Page

An Echo is shown the same way on the Feed and on its own page (issue #61), built around its **mood and song record**: the mood and the song it was shared with, as one piece.

* **The record.** The album cover sits on a vinyl record whose label is the mood's emoji, on the mood's colour; the record spins while the song plays and stays still with reduced motion. Beside it: "Feeling excited" in the mood's colour (just "Excited" on phones under 400 px), the song title (up to 2 lines) and the artist, then a round play button in the mood's colour. The strip is tinted with the mood's colour. Each of the 36 moods has its colour in `src/utils/moods.js`, all readable on the dark background. Without a song the record shows only the mood ("Feeling" over "Excited"), and without a mood the label is dark. The record is `MoodSongStrip`, with its play logic in the `useSongPlayback` hook.
* **A vintage Polaroid look.** Echo photos and selfies look like scanned vintage instant prints wherever they show (the Feed, the Echo page, the profile album, On This Day, Today, notifications and the Sound Journey): warm, slightly faded colour with a soft cream undertone, gently lifted blacks, soft highlights, slightly muted colour with natural skin, a touch of soft focus, organic film grain, faint uneven film density, very subtle warm light leaks on an edge or two (different on each photo, the same each time) and a light vignette. The browser makes the copy (`src/utils/instax`: the effect in `grade.js`, run in a Web Worker), from a smaller copy Cloudinary makes of the photo, so the uploaded photo is never changed. Copies are kept for the visit. A photo fades in once its copy is ready (at once with reduced motion), and if a copy can't be made the original shows. Album covers and profile photos never get it.
  * **The frame.** Every print of a photo (the Feed and the Echo page, a locked Echo, the profile album, On This Day, Today, notifications and the Sound Journey) has the proportions of an Instax Mini picture (46 × 62 mm) in a 54 mm wide frame with a 4 mm top and sides and a 12 mm bottom (so 54 × 78 mm), the same for every Echo, scaled as one piece; the photo fills the picture window, cropped from the centre (new Echoes are taken at 3:4, so they lose almost nothing; older square or wide photos lose their sides): a thin top and sides (7.4% of the width each), a deep bottom edge (22.2%) that holds only the handwritten caption (one line, or two smaller lines when it is longer), or, without a caption, the date written small in grey pencil ("24 Dec", with the year for another year's Echo), and only slightly rounded corners. Nothing else is printed on it: who, where and when sit just above the print, and the record, a long caption, the vibes and the comments under it, on the dark background. The paper is a neutral light grey-white (#EDEDEF) with a fine embossed, cold-press texture, a faint uneven sheen and a fine grey edge with a soft shade inside it, like thick card (`.instax-paper`), and the photo sits just below it with a soft inner shadow (`.instax-window`). The measurements live in `src/utils/instax/frame.js` and, as CSS variables, in `src/index.css`; a test keeps them the same.
* **The Feed card.** Who posted it, with the place and time ("Ashdod, Israel · 2h ago"); the photo; the record; the caption led by the person's name; then the vibes row, the latest comment and the comment box (see [Vibes](#vibes)). Echoes are spaced well apart (56 px on phones, 72 px on computers), so each reads as its own group. With a photo, who, where and when sit just above the print, which holds the photo and a short caption handwritten; under it, as wide as the print, come the record, a caption too long to handwrite (up to 3 lines, then "…"), the vibes row, the latest comment and the comment box. A locked card is an undeveloped print, "Echo to unlock" in place of the photo and "still developing…" on its bottom edge, with the mood's record under it; it hides the caption, vibes and comments; an Echo without a photo goes straight from the header to the record.
* **The Echo page** (`/memory/:id`). The Echo as a print, as in the Feed: who, where and when just above it, the photo and the caption handwritten when it's short. Under it: the record, a longer caption (up to 3 lines, with "more" to open the rest), and the vibes row and comment count.
  * **On a computer,** the print stays in view on the left, short enough to fit a screen from about 800 px tall, with Back, Edit (while the cycle is open) and Delete in a column beside it. On the right, a panel lists who sent which vibe, then the comments and the comment box.
  * **On a phone,** Back, Edit and Delete sit above the print, which shrinks towards the top as you scroll. The panel becomes a sheet under it, with a tab each for Comments and Vibes.
  * **Without vibes,** the panel shows "Your friends' vibes will show up here." on your own Echo (the print already says it's waiting), and dashed circles with "Be the first to send a vibe" on a friend's.
  * **Delete** asks first, in the same centred dialog as the rest of the app.
* **The page glow.** The Echo page's background glows softly in the Echo's vibe colours, the most chosen at the top, and brighter with more vibes; without vibes it glows faintly in the mood's colour. It fades in below the navigation. The colours come from `getAuraBackdrop` in `src/utils/vibes.js`.
* **Comments on the Echo page.** A thread: each comment shows the person's photo, name and time, then the text, and your own have edit and delete (on hover or keyboard focus on a computer). The "Comments" heading shows the count once there are any. The comment box below holds your photo, the text and a round send button, which lights up once there's text; Enter sends too. With no comments yet, the box says "Be the first to comment…".
* **Replies.** Each comment has a **Reply** button. It puts "Replying to Dana ✕" above the comment box and starts the text with "@dana " (left out when you reply to yourself). Replies show indented under the comment, one level deep: replying to a reply adds to the same thread, with a grey "↪ quote" of the reply it answers above the text (tap it to jump to that reply). The quote goes away if that reply is deleted. Deleting a comment deletes its replies too.
* **@mentions.** Typing `@` in a comment box, or in a comment you're editing, lists people you can mention: ↑ ↓ to move, Enter or Tab to pick, Esc to close. Only people who can see the whole Echo are listed: its owner, and their friends who posted in the same cycle, among the owner, the people who commented and your own friends. A mention shows as a link to that person's profile.
* **No sideways scrolling** down to 320 px wide: long titles wrap to 2 lines, and names, places and artists are cut with "…".

## Vibes

Friends react to an Echo with a **vibe** instead of a like (issue #55). Each person gives an Echo at most one vibe, and nobody can give one to their own Echo.

Every vibe is a facial expression, so a vibe selfie is you pulling that face.

| Vibe | | The face | Vibe | | The face |
| --- | --- | --- | --- | --- | --- |
| 🥰 Love it | `love` | warm smile | 🥹 Aww | `aww` | touched, holding back tears |
| 😂 Dying | `dying` | laughing hard | 😭 Crying | `crying` | sobbing |
| 😮 Wow | `wow` | mouth open | 🤩 Hyped | `hyped` | starstruck |
| 😍 Obsessed | `obsessed` | heart eyes | 😏 Spill it | `spill-it` | smirk, eyebrow up |

The 16 extra vibes, only for snapped reactions, are faces too: 🤯 Mind blown, 😱 Screaming, 😳 Flushed, 🫣 Cringe, 🤭 OMG, 😬 Yikes, 🙄 Eye roll, 🤔 Hmm, 😎 Cool, 🥳 Party, 🤤 Craving, 🫡 Respect, 😌 Chill, 🤪 Unhinged, 😒 Jealous and 🥺 Miss you.

The lists, with each vibe's colour, live in `server/src/services/vibeRules.js`; the app keeps a copy in `src/utils/vibes.js`, and a test checks they match.

* **Emoji first.** Vibes are shown as their emoji, without words: in the tray, the snap picker, Vibe selfies, the summary line, the full list and notifications. Each vibe's name is still its accessible name for screen readers, and its tooltip on hover.
* **The vibe button.** One tap gives your last-used regular vibe (🥰 Love it the first time). Holding the button on a phone, resting the mouse on it on a computer, or the arrow beside it opens the tray of 8 vibes, each showing your vibe selfie when you have one; picking another changes your vibe. Once you've given one, the button shows it, and tapping it (or picking it again in the tray) removes it. A tray opened by hovering closes when the mouse leaves it, unless you click inside it; one opened by a click stays until you pick or close it. The tray works with the arrow keys, Enter and Escape.
* **Under an Echo.** On the Feed and the Echo page, one light row: on the left your vibe emoji (grey until you react, with an arrow for the tray) and the vibes line, and on the right a comment bubble with the count, which opens or scrolls to the comments. On your own Echo there's nothing to react with, so the row starts with the vibes line, which shows "Waiting for vibes" with dashed circles until someone reacts. On the Feed, the latest comment follows ("**Ana** so good"), with "View all N comments" when there are more; both open the Echo at its comments. Last comes an "Add a comment…" box with your photo: type and press Enter (or Post, which shows once there's text) to comment without leaving the Feed.
* **Vibe selfies.** Each of the 8 regular vibes can have one saved selfie: you making that face, taken with the camera or chosen and framed from your photos. It's shown whenever you react with that vibe, on every Echo, and changing it updates them all. Set them from the tray (the **My selfies** circle switches it to selfie mode, where tapping an emoji opens its selfie instead of reacting, so it works on phones) or from **Vibe selfies** in Edit Profile, where you can also replace or remove them. Without one, your profile photo shows.
* **Snap a reaction.** The tray's camera circle (dashed, next to the vibes) takes a selfie of your reaction right now (the front camera on phones, the webcam on a computer; no gallery) and sends it with one of the 16 extra vibes. The photo belongs to that one reaction (an "in-the-moment" reaction in the API). When the camera can't be used (no camera, access blocked, or a page that isn't secure), the dialog says why. Extra vibes never become your one-tap vibe.
* **Faces.** The summary line and the full list show each person's snapped selfie, else their selfie for that vibe, else their profile photo. The list marks snapped reactions with a camera.
* **The summary line.** Under every Echo with vibes: the newest 3 people's faces, overlapping, each ringed in its vibe's colour with its emoji on the photo, then the people, such as "Ana, Ben and 3 others" ("you" for you). Screen readers hear the words: "Mostly Dying" for a clear favourite, the vibe's name for a single kind ("Love it"), or "Mixed vibes" for a tie at the top. It's hidden without vibes and on locked Echoes.
* **The full list.** Selecting the line opens everyone who gave a vibe, newest first, 30 at a time with **Load more**, with a tab per vibe ("All 12 · 😂 5 · 😮 4"): a panel from the right on desktop and a sheet from the bottom on phones. Each person shows their face with their vibe's emoji on it (and a camera for a snapped reaction), and links to their profile. Escape closes it and returns focus.
* **The aura.** Every Echo with vibes glows: on the Feed from the bottom of the card, where its vibes are, and on the Echo page from behind the photo, while the whole page glows faintly in the same colours (see [The Echo page](#the-feed-card-and-the-echo-page)). The glow shows everyone's vibe colours side by side, each as wide as its share of the vibes (the top 5 colours), and fades as it rises. More vibes glow stronger and higher, up to 10, so a popular Echo stands out. The colours drift slowly sideways while the Echo is on screen and stay still with reduced motion. It sits behind the card, so it never covers the photo, buttons or text, and it's only decoration: the vibes line says the same in words. Glowing cards don't also get the purple hover border. Locked Echoes and Echoes without vibes have none.
* Setting or removing a vibe returns the Echo's new vibe details, so the button and line update as soon as it's saved. A new vibe notifies the Echo's owner; changing it sends nothing new.
* **Photos.** Vibe selfies and snapped selfies are cropped square around the face (512 × 512) and stored in Cloudinary (`echo/vibe-selfies` and `echo/vibe-moments`). A photo is deleted when it's replaced or removed, when a snapped reaction is changed or removed, and when its Echo is deleted.

## Friends

The Friends page (`/friends`) has three tabs. Each list is one card with its rows split by thin lines; a row shows the photo, the name, and "@username · detail" on one line.

* **Friends** — the user's friends, with when you became friends ("since Dec 2026"). The ⋯ button opens a one-line **Remove friend**, which asks for confirmation.
* **Requests** — received requests first, each with **Accept** and a round ✕ to decline, then sent requests with **Cancel**, all on one line beside the person. Without requests, a short note and a **Find friends** button.
* **Find** — before you type, **People you may know** (most mutual friends first), each with **Add**. Then search by name or username: searches start 300 ms after typing stops, and an older response can never replace a newer one. The search box takes focus only with a mouse or trackpad, so a phone's keyboard doesn't cover the suggestions.

Public profiles live at `/u/:username` and show the friend action that matches the friendship status. Names on Feed cards, on the Echo page and on comments link to profiles.

Friend data lives in the `friends` Redux slice (`src/store/slices/friendsSlice.js`):

* Lists and statuses change only after the backend confirms an action.
* Only one action per user can run at a time, so repeated clicks are ignored.
* After each action, friends and requests are reloaded. Memories are reloaded when a friendship starts or ends, so the Feed matches the backend.
* If an action fails because the friendship changed elsewhere (`404` or `409`), the lists are reloaded and an error is shown.
* The navigation shows the number of received requests and refreshes it when the tab becomes visible again.

## Notifications

A bell in the navigation shows how many notifications are unread (up to "9+"). Its accessible name includes the count, such as "Notifications, 3 unread".

* **Desktop:** the bell sits on the right of the navigation, next to the account menu, apart from the Feed, Create Echo and Friends tabs. It opens a panel that closes with Escape (focus returns to the bell), with a click outside it, or when a notification is opened.
* **Phones:** the top bar has Friends (with the request badge) in the left corner, the logo in the centre, and the bell in the right corner, which opens the `/notifications` page. A tab bar at the bottom has **Feed**, a raised **Create** button, and **Profile** with the user's picture; Log out is on the Profile page.
* **Polling:** the unread count is fetched when the app opens, every 60 seconds while the tab is visible, and when the user returns to the tab or window. There is no real-time connection.
* **Marking read:** opening the list loads the newest 30 and marks everything up to the newest one as read, so notifications that arrive later stay unread. The ones that were unread stay highlighted until the list closes. **Load more** fetches older ones.
* **Days.** The list is split into Today, Yesterday and Earlier.
* **Each row** shows the person's avatar with a small badge for the kind of notification (the vibe's emoji, 💬, 👋, 🤝, 📷), and their name in bold, which opens their profile. The rest of the row opens the notification. On the right, a vibe or comment shows your Echo's photo as a tiny print (or the album art without one). A vibe, and a comment without text, show the song on a second line (♪ title · artist). Unread rows are tinted, with a glowing dot.
* **Grouped notifications** name up to two people, each in bold and linking to their profile: "Dana vibed 😂 on your Echo", "Dana and Eli vibed on your Echo", or "Dana, Eli and 2 others vibed on your Echo". A single vibe names the vibe the person gives now, so changing it updates the notification without sending a new one.

| Type              | Text                                             | Opens                                     |
| ----------------- | ------------------------------------------------ | ----------------------------------------- |
| `friend_request`  | Dana sent you a friend request                   | Friends, on the Requests tab              |
| `friend_accepted` | Dana accepted your friend request                | Dana's profile                            |
| `memory_like`     | Dana vibed 😂 on your Echo / Dana, Eli and 2 others vibed on your Echo | The memory |
| `memory_comment`  | Dana commented: “so good”                        | The memory, scrolled to that comment      |
| `comment_reply`   | Dana replied: “same!”                            | The memory, scrolled to the reply         |
| `comment_mention` | Dana mentioned you: “@lena look”                 | The memory, scrolled to that comment      |
| `friends_posted`  | Dana posted an Echo / Dana and Eli posted Echoes | The Feed                                  |

A friend request notification has an **Accept** button, so the request can be accepted without leaving the list. It uses the same action as the Friends page, so friends, requests and the Feed reload. Afterwards the row shows **Friends**; if the request was cancelled in the meantime, it says the request is no longer available.

Each person is told about a comment once, by the first that applies: a reply to their comment, then a mention, then a comment on their Echo. You're never told about your own comment, and only people who can see the whole Echo are told. A reply or mention can be about someone else's Echo, so it doesn't show that Echo's photo or song. Editing a comment tells people who are newly mentioned in it, and deleting it removes its notifications.

A comment's words follow the action in one sentence, in quotes (Dana replied: “same!”), up to two lines. A comment with no text to show uses the full wording instead: "commented on your Echo", "replied to your comment" or "mentioned you in a comment".

A comment notification links to `/memory/:id#comment-:commentId`. The memory page scrolls to that comment, focuses it, and tints it for a few seconds.

The unread count lives in the `notifications` Redux slice (`src/store/slices/notificationsSlice.js`); the list is loaded fresh each time it opens. A count requested before the list was marked read is ignored, so the badge can't show the old number again.

## Today

The Feed shows how today is going:

* **On a computer,** a panel beside the Feed: your Echo today as a small print marked "today" with ✓ Posted (or **Create your Echo** and "Not posted yet"), your streak in amber with the last 7 days as dots, **Friends today** ("3 of 6 posted": up to 8 friends, those who posted first, ringed, with their mood and "Posted", the rest with "Not yet"), and, with fewer than 5 friends, **People you may know** with **Add**.
* **On a phone,** a strip at the top of the Feed: you and your friends as round photos, those who posted first, ringed and wearing their mood; tapping one scrolls to their Echo. It ends with **Add friends**, and shows your streak.

## On This Day

A small card can bring back one of your own Echoes: on a phone or tablet above the Feed's Echoes, on a computer in the Today panel, between your Echo today and **Friends today**.

* **Which Echo.** One from today's date in an earlier year ("1 year ago today"), the longest ago first. Until there is one, one from today's day of the month in an earlier month ("2 months ago today"). Within a day, the first one posted. An Echo from February 29 comes back on February 28 in other years. Dates are calendar days in your own time zone, which the browser sends with today's date. Only your own Echoes, never a friend's.
* **The card.** The Echo as a small tilted Polaroid (or its album art, whole, without a photo) with its caption handwritten on the bottom edge, or the day without one. Beside it "1 year ago today" in handwriting, the full date (only with a caption, so the date shows once), the mood, the song, and the Spotify logo before the artist, linking to the song. Tapping the card opens the Echo; **✕** hides it until tomorrow (`echo.onThisDay.hidden.<userId>` in localStorage holds the day it was hidden). Without a match, or if loading fails, nothing shows.
* **The code.** `findOnThisDay` in `server/src/services/onThisDayRules.js` picks the Echo; `useOnThisDay` in `src/hooks/` loads it once for both places, and `src/components/feed/OnThisDay.jsx` shows it.
* **Trying it on another day.** On the dev server only, `/feed?onThisDay=2026-12-15` shows the card as if today were that date (✕ then hides it for that date). The built app ignores it.

## Creating an Echo

1. **The photos.** One tap of the shutter takes two photos: the back camera, then, after a 3-second countdown in the middle of the frame, a selfie (tap again to take it sooner). **Flip** swaps the order, and **Photos** picks one from the library instead. For the first 3 pairs, a line under the shutter says how it works. The photos are then shown as a Polaroid with a deep bottom edge, the selfie small in the corner (tap it to swap them), with **Retake** and **Use photos** under it.
2. **The mood**, then **the song**, then **the caption**, with the place under it (see [Places](#places)).

Editing an Echo (while the cycle is open) uses a page with the print beside the fields on wider screens, a header and a bottom **Save changes** button that work only once something changed, and a "Discard changes?" check when leaving with unsaved edits. The caption counter shows only near the 40-character limit.

## Places

An Echo can say where it was posted from, such as "Ashdod, Israel" or, more exactly, "Rova Gimel, Ashdod".

* **The setting.** **Place on new Echoes** in the settings menu on your Profile page (a sheet from the bottom on phones): **Off**, **City** or **Neighborhood**. It's off until you turn it on, and turning it on first asks the browser for your location. It's saved as `share_location` and `share_neighbourhood`.
* **Each Echo.** Create starts from the setting, and the place shows as one quiet line under the caption, with **Change** to pick the neighborhood, the city or no place for that Echo.
* **Privacy.** The server rounds the position before looking it up, to about a kilometre for a city or about 100 metres for a neighborhood, so the exact spot never reaches OpenStreetMap, and only the place's name is saved with the Echo (`memories.location`), never coordinates. Lookups go through `GET /api/location/place`, which keeps answers and asks OpenStreetMap at most once a second.

## Data Flow

Persistent memory and application data follow a backend-as-source-of-truth architecture.

All memory operations use the Redux async thunk → API service → Express API architecture.

### Create

```text
React
  ↓
Redux async thunk
  ↓
API Service
  ↓
Express API
  ↓
Controller
  ↓
Service
  ↓
MySQL
  ↓
Redux
  ↓
React UI
```

### Read

```text
React
  ↓
Redux async thunk
  ↓
API Service
  ↓
Express API
  ↓
Controller
  ↓
Service
  ↓
MySQL
  ↓
Redux
  ↓
React UI
```

### Update

```text
React
  ↓
Redux async thunk
  ↓
API Service
  ↓
Express API
  ↓
Controller
  ↓
Service
  ↓
MySQL
  ↓
Redux
  ↓
React UI
```

### Delete

```text
React
  ↓
Redux async thunk
  ↓
API Service
  ↓
Express API
  ↓
Controller
  ↓
Service
  ↓
MySQL
  ↓
Redux
  ↓
React UI
```

Redux represents the current frontend application state, while MySQL remains the persistent source of truth.

The frontend uses a centralized API/service layer rather than communicating with the backend directly from UI components.

Authentication follows a separate request flow:

```text
React
  ↓
Axios
  ↓
Express API
  ↓
HttpOnly JWT Cookie
  ↓
Authentication Middleware
  ↓
Controller
  ↓
Service
  ↓
MySQL
```

The browser automatically sends the authentication cookie with API requests. The frontend does not directly access or store the JWT.

---

# 💾 Persistence Architecture

Echo uses different storage mechanisms for different types of data.

## Backend / MySQL

Persistent application data is stored in MySQL:

* Users
* User profile information
* Password hashes
* Echo streak data
* Echo cycles
* Memories
* Memory metadata
* Vibes and vibe selfies
* Comments
* Friendships and friend requests
* Notifications
* Spotify connections (encrypted refresh tokens)
* Pending Spotify OAuth state

Statistics and the Sound Journey are not stored: they are calculated from memories when requested.

The backend is the source of truth for this data.

All persistent memory operations use Redux async thunks and the backend API:

```text
Create:
React → Redux thunk → API → MySQL → Redux → React

Read:
React → Redux thunk → API → MySQL → Redux → React

Update:
React → Redux thunk → API → MySQL → Redux → React

Delete:
React → Redux thunk → API → MySQL → Redux → React
```

Frontend Redux state is updated only after successful backend operations.

Failed backend mutations do not modify the corresponding Redux memory state.

---

## Authentication Session

Authentication sessions are maintained using a JWT stored in an **HttpOnly `token` cookie**.

The JWT contains the authenticated user's ID and is signed using the server's `JWT_SECRET`.

The browser automatically sends the cookie with requests to the API, while frontend JavaScript cannot directly access the JWT.

This avoids storing authentication tokens in localStorage.

The authentication cookie is configured with:

* `HttpOnly`
* `SameSite=Lax`
* `Secure` in production
* A 7-day cookie lifetime

The JWT expiration itself is configured through `JWT_EXPIRES_IN`.

---

## localStorage

localStorage is used only for frontend-specific state and non-secret signals.

### `echo-cycle-ui`

Stores frontend-only Echo cycle state such as:

* Notification state
* Reminder state
* Reminder timing
* Notification/reminder status

The actual Echo cycle itself is created by the server and stored in MySQL.

### `echo-sound-journey:<userId>:<year>`

The Feed's Sound Journey banner state, per user and year (see [In the Feed](#in-the-feed)):

* `revealSeen` — the banner's record-and-notes reveal has played. For now it is cleared at every sign-in, so the reveal plays again.
* `dismissed` — the banner was hidden with ✕, and whether it read "so far" or covered the complete year, so it can come back once on January 1.

It holds no recap data; the recap itself is calculated by the server each time it is opened.

### `echo:auth-session-changed` and `echo:spotify-connection-changed`

Change markers that keep open tabs in sync. Each holds only a random value; writing it fires a `storage` event in the user's other tabs:

* `echo:auth-session-changed` — Written on login, registration, and logout. Other tabs reload so they never keep playing music for a previous account.
* `echo:spotify-connection-changed` — Written when Spotify is connected or disconnected. Other tabs check the connection again.

No tokens or user details are stored in these keys.

```text
localStorage
├── echo-cycle-ui
│   └── frontend notification/reminder state
├── echo-sound-journey:<userId>:<year>
│   └── Sound Journey banner seen/hidden state
├── echo:auth-session-changed
│   └── cross-tab session change marker
└── echo:spotify-connection-changed
    └── cross-tab Spotify connection marker
```

## sessionStorage

Used only during the Spotify connection redirect:

* `spotify_return_to` — The Echo page to return to after authorization.
* `spotify_pending_playback` — The song the user tried to play before connecting, so it can start once they return.

## Spotify Access Tokens

Short-lived Spotify access tokens are kept **only in memory**: in the server's per-user cache and in the browser tab's JavaScript memory. They are never written to localStorage, sessionStorage, or MySQL.

The previous persistent keys `echo-user`, `echo-users`, `echo-memories`, and `echo-cycle` are no longer used as the source of application persistence.

User authentication is now handled by the backend JWT authentication system rather than a locally stored mock user.

---

## Cloudinary Image Storage

Echo uses Cloudinary to store uploaded memory images outside the browser.

Images are uploaded through the existing memory creation and update endpoints using `multipart/form-data`. The backend validates uploaded files and uploads them to Cloudinary using server-side credentials.

MySQL stores the image's secure URL and Cloudinary public ID, while the actual image file is stored in Cloudinary.

```text
Memory image upload
        ↓
React Memory Form
        ↓
FormData + Axios
        ↓
Express API
        ↓
Multer validation
        ↓
Cloudinary Service
        ↓
Cloudinary image storage
        ↓
image_url + image_public_id
        ↓
MySQL
```

The `image_url` is used to display the image in the frontend. The `image_public_id` identifies the Cloudinary asset for replacement and deletion.

### Image Lifecycle

* **Create:** Upload the image to Cloudinary and store its URL and public ID in MySQL.
* **Read:** Retrieve the image URL from the backend and display the cloud-hosted image.
* **Update:** Upload a replacement image, update the database reference, and then remove the previous Cloudinary image.
* **Delete:** Delete the memory from MySQL and then attempt to remove its associated Cloudinary image.

If a database operation fails after a new image is uploaded, the backend attempts to clean up the new upload. When an image replacement fails, the previous image is preserved.

Cloudinary cleanup failures after a successful database deletion are handled separately and may leave an orphaned cloud image.

Uploaded images are no longer dependent on browser-local IndexedDB storage, allowing them to be accessed across browsers and devices wherever the application and image URL are accessible.

---

# 🔐 Authentication

Echo uses **JWT-based authentication** with an HttpOnly cookie.

The authentication system provides:

* User registration
* User login
* Session restoration
* Protected API routes
* Logout
* Password hashing
* Duplicate account protection
* Invalid and expired token handling

## Authentication Architecture

The authentication flow is handled by dedicated backend routes, controllers, services, and middleware.

```text
Auth Route
    ↓
Auth Controller
    ↓
Auth Service
    ↓
MySQL
```

Protected routes additionally use:

```text
Request
  ↓
authMiddleware
  ↓
JWT verification
  ↓
req.user
  ↓
Controller
```

### JWT

After successful registration or login, the backend generates a JWT containing the user's ID:

```json
{
  "userId": 123
}
```

The token is signed using:

```env
JWT_SECRET=your-development-secret
```

and its expiration is controlled by:

```env
JWT_EXPIRES_IN=7d
```

The JWT is stored in an HttpOnly cookie named:

```text
token
```

Because the cookie is HttpOnly, client-side JavaScript cannot read the JWT directly.

---

## Registration Flow

Registration follows these steps:

```text
User submits registration form
          ↓
POST /api/auth/register
          ↓
Validate required fields
          ↓
Hash password with bcrypt
          ↓
Create user in MySQL
          ↓
Generate JWT
          ↓
Set HttpOnly authentication cookie
          ↓
Return user data
```

Passwords are never stored in plain text.

The backend hashes passwords using `bcryptjs` with 12 salt rounds before storing them in the `password_hash` column.

A successful registration automatically authenticates the new user.

---

## Login Flow

Login follows these steps:

```text
User submits email + password
          ↓
POST /api/auth/login
          ↓
Find user by email
          ↓
Compare password with password_hash
          ↓
Generate JWT
          ↓
Set HttpOnly authentication cookie
          ↓
Return safe user data
```

The `password_hash` is never returned to the frontend.

Invalid email/password combinations return:

```text
401 Unauthorized
```

without revealing whether the email or password was incorrect.

---

## Session Restoration

When the application starts, the frontend checks whether an authenticated session already exists.

```text
Application starts
       ↓
GET /api/auth/me
       ↓
JWT authentication middleware
       ↓
Verify token
       ↓
Retrieve user from MySQL
       ↓
Restore authenticated frontend state
```

This allows users to remain authenticated across page refreshes without storing the JWT in browser-accessible storage.

---

## Protected Routes

The `authenticate` middleware protects routes that require an authenticated user.

Every route except registration, login and logout is protected:

```text
GET   /api/auth/me
PATCH /api/users/me
GET   /api/users/me/stats
GET   /api/users/me/recaps
GET   /api/users/me/recap
GET   /api/users/me/on-this-day
GET    /api/users/me/vibe-selfies
PUT    /api/users/me/vibe-selfies/:vibe
DELETE /api/users/me/vibe-selfies/:vibe
GET   /api/users/search
GET   /api/users/:username

GET    /api/friends
GET    /api/friends/requests
POST   /api/friends/requests
POST   /api/friends/requests/:userId/accept
DELETE /api/friends/requests/:userId
DELETE /api/friends/:userId

GET    /api/memories
GET    /api/memories/:memoryId
POST   /api/memories
PATCH  /api/memories/:memoryId
DELETE /api/memories/:memoryId

PUT    /api/memories/:memoryId/vibe
DELETE /api/memories/:memoryId/vibe
GET    /api/memories/:memoryId/vibes

GET    /api/memories/:memoryId/comments
GET    /api/memories/:memoryId/mention-candidates
POST   /api/memories/:memoryId/comments
PATCH  /api/memories/:memoryId/comments/:commentId
DELETE /api/memories/:memoryId/comments/:commentId

GET    /api/notifications
GET    /api/notifications/unread-count
POST   /api/notifications/read

GET    /api/echo-cycles/current

GET    /api/spotify/search
POST   /api/spotify/connect
POST   /api/spotify/callback
GET    /api/spotify/status
GET    /api/spotify/access-token
DELETE /api/spotify/connection
POST   /api/spotify/playlists/recap
```

The middleware:

1. Reads the `token` cookie.
2. Rejects the request if no token exists.
3. Verifies the JWT using `JWT_SECRET`.
4. Extracts the user's ID.
5. Attaches the authenticated user ID to `req.user`.
6. Allows the request to continue.

Missing authentication returns:

```text
401 Unauthorized
```

Invalid or expired tokens also return:

```text
401 Unauthorized
```

---

## Logout Flow

Logout clears the authentication cookie:

```text
POST /api/auth/logout
        ↓
Clear token cookie
        ↓
Return successful logout response
```

No authentication token is stored in localStorage or managed by the frontend.

On the frontend, logout also:

* Destroys the tab's Spotify player and in-memory access token
* Notifies other open tabs, which reload
* Keeps the user's saved Spotify connection, so Spotify does not need to be authorized again on the next login

If the logout request fails, the user stays signed in and sees an error message. If the server reports that the session has already ended (`401`), logout completes normally.

---

## Authentication Environment Variables

The backend requires the following authentication-related environment variables:

```env
JWT_SECRET=your-development-secret
JWT_EXPIRES_IN=7d
```

### `JWT_SECRET`

Secret key used to sign and verify JWTs.

For production, this must be replaced with a strong, private secret and must not be committed to version control.

### `JWT_EXPIRES_IN`

Controls the lifetime of generated JWTs.

Example:

```env
JWT_EXPIRES_IN=7d
```

The authentication cookie is currently configured with a 7-day lifetime.

---

## Removal of Mock Authentication

Earlier versions of Echo used localStorage-based mock authentication.

That implementation has been removed.

Authentication is now handled by:

```text
React
  ↓
Axios
  ↓
Express
  ↓
JWT + HttpOnly Cookie
  ↓
Authentication Middleware
  ↓
MySQL
```

This provides a real backend authentication foundation rather than relying on browser-local mock session data.

---

# 🎵 Spotify Integration

Echo uses Spotify for four things:

* **Search** — Finding a song when creating or editing a memory
* **Connection** — Linking a user's own Spotify account to their Echo account
* **Playback** — Playing a memory's song in the browser
* **Playlists** — Saving a Sound Journey as a private playlist (see [Saving it as a playlist](#saving-it-as-a-playlist))

## Song Search

Search uses Echo's own app-level Spotify credentials (Client Credentials flow), so users do not need to connect Spotify to choose a song.

```text
SongSelector
      ↓
GET /api/spotify/search?q=...
      ↓
spotifyService.js (cached app token)
      ↓
Spotify Web API
```

Search requires an Echo login so that anonymous requests cannot use up the app's Spotify rate limit.

## Connecting Spotify

Users connect their account once. The connection is stored per Echo user and restored automatically on every later login.

The connection uses OAuth 2.0 Authorization Code with **PKCE**, run entirely by the backend:

```text
"Connect to Spotify"
      ↓
POST /api/spotify/connect
      ↓
Backend creates a one-time state + PKCE verifier (stored in MySQL, expires in 10 minutes)
      ↓
Browser redirects to Spotify
      ↓
User approves
      ↓
Spotify redirects to /spotify/callback?code=...&state=...
      ↓
POST /api/spotify/callback
      ↓
Backend verifies the state belongs to this Echo user, exchanges the code,
and stores the encrypted refresh token
      ↓
Return to the original Echo page
```

If the user tried to play a song before connecting, that song starts automatically once they return.

## Playback

Playback uses the Spotify Web Playback SDK, which registers the browser tab as a Spotify device called **Echo Web Player**.

```text
Play
  ↓
Unlock browser audio (inside the click)
  ↓
GET /api/spotify/access-token
  ↓
Transfer playback to the Echo Web Player device
  ↓
Play the memory's track
```

Supported controls: play, pause, resume, seek, and switching tracks.

Playback details:

* Navigating to another page pauses Echo's player.
* Pause only ever affects Echo's own player. If music is playing on another device, such as a phone or desktop app, it is left alone.
* If Spotify no longer recognizes Echo's device, Echo rebuilds the player once and retries the song.

## Restoring the Connection

After login, Echo checks the saved connection and gets a fresh access token before starting the player.

* Temporary failures (network, `5xx`, `429`) are retried after 2, 5, and 15 seconds, and again when the browser comes back online.
* If Spotify has revoked the authorization, or the stored token can no longer be decrypted, the user is shown as disconnected and can connect again.

## Running Without Spotify

Spotify is optional. If any of the five Spotify variables is missing, the server:

* Starts normally and logs one warning naming the missing variables
* Returns `503` with `code: "spotify_not_configured"` from every `/api/spotify` endpoint

The frontend then:

* Replaces song search with a simple song title and artist form
* Hides Play buttons and the Spotify player status
* Shows "Spotify isn't set up on this Echo server" on Profile

### Playing on the Spotify app

Spotify's in-browser player (the Web Playback SDK) only runs in desktop browsers, on secure pages. On a phone or tablet, or a page that isn't secure such as Echo opened from a phone on the same Wi-Fi (see [Open Echo on your phone](#6-open-echo-on-your-phone-optional)), Echo doesn't load it. Play starts the song on the person's Spotify app through the Web API instead (`src/services/spotifyRemotePlayback.js`, chosen in `src/utils/spotifyPlaybackMode.js`):

* **Which device.** The Spotify app on a phone first (the active one, then any), then the active device, then any other; never Echo's own in-browser player or a device Spotify marks as restricted. With none, Play says "Open the Spotify app, then press Play again."
* **What's playing.** Echo asks Spotify every 5 seconds while it's on screen, and again just after Play, Pause and Resume, so the play buttons, the spinning records and the progress bar follow the app.
* **Leaving a page** pauses the song only if it's still the one Echo started, not music put on in the app.
* **Premium.** Without Spotify Premium, Play says that Premium is needed.
* There's no player status toast, since there's no player in the page.

Everything else — memories, vibes, comments, cycles, and streaks — works as usual. Memories that already have a Spotify song keep displaying their title, artist, and artwork.

A `SPOTIFY_TOKEN_ENCRYPTION_KEY` that is present but invalid is still a configuration error, and the server refuses to start.

## Logout vs. Disconnect

| Action                          | Saved connection in MySQL | Player in this tab | Other tabs              |
| ------------------------------- | ------------------------- | ------------------ | ----------------------- |
| Echo logout                     | Kept                      | Destroyed          | Reload                  |
| Profile → Disconnect Spotify    | Deleted                   | Destroyed          | Stop and re-check       |

## Security

* **Refresh tokens never reach the browser.** They are stored in MySQL encrypted with AES-256-GCM using `SPOTIFY_TOKEN_ENCRYPTION_KEY`.
* **Access tokens are short-lived** and kept only in memory, never in browser storage.
* **Per-user isolation.** Every Spotify endpoint uses only the authenticated `req.user.id`, never a user ID from the request.
* **One-time OAuth state.** Each state can be used once, by the Echo user who created it, within 10 minutes.
* **Safe token refresh.** When Spotify issues a new refresh token, Echo saves it only if the stored token has not changed in the meantime, so concurrent requests cannot overwrite a newer connection. A connection is removed only when Spotify reports `invalid_grant`, never because of a network error.
* **Account switches.** Logging in, logging out, or switching accounts destroys the tab's Spotify player and token, so one Echo user can never control another user's Spotify session.
* **Authorization codes** are removed from the browser address bar and history before they are sent to the backend.

---

# 🏗 Backend Architecture

The Echo backend is located in the `server/` directory and is built with Node.js and Express.js.

## Project Structure

```text
server/
├── src/
│   ├── config/
│   │   ├── env.js
│   │   └── spotifyConfig.js            # optional Spotify settings
│   │
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── userController.js
│   │   ├── userStatsController.js      # the signed-in user's stats and recap
│   │   ├── friendController.js         # friends, user search, profiles
│   │   ├── notificationController.js   # the signed-in user's notifications
│   │   ├── memoryController.js
│   │   ├── echoCycleController.js
│   │   ├── spotifyController.js
│   │   ├── spotifyOAuthController.js
│   │   └── spotifySessionController.js
│   │
│   ├── db/
│   │   ├── connection.js
│   │   ├── transaction.js              # runInTransaction(pool, work)
│   │   ├── schema.sql
│   │   └── migrations/
│   │       ├── 001_spotify_user_connections.sql
│   │       ├── 002_server_memory_ids.sql
│   │       ├── 003_friendships.sql
│   │       ├── 004_server_owned_cycles.sql
│   │       ├── 005_server_user_ids.sql
│   │       ├── 006_fix_shifted_cycle_times.sql
│   │       └── 007_notifications.sql
│   │
│   ├── middleware/
│   │   ├── authMiddleware.js
│   │   ├── errorHandler.js
│   │   └── uploadMiddleware.js
│   │
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── userRoutes.js
│   │   ├── friendRoutes.js
│   │   ├── notificationRoutes.js
│   │   ├── memoryRoutes.js
│   │   ├── echoCycleRoutes.js
│   │   └── spotifyRoutes.js
│   │
│   ├── services/
│   │   ├── authService.js
│   │   ├── userService.js
│   │   ├── userStatsRules.js             # how each statistic is calculated
│   │   ├── recapRules.js                 # the yearly Sound Journey recap
│   │   ├── userStatsService.js           # stats and recap, year handling
│   │   ├── userStatsRepository.js        # MySQL queries for statistics
│   │   ├── userStats.js                  # the app's statistics service
│   │   ├── memoryService.js
│   │   ├── memoryVisibility.js           # who may see which memory
│   │   ├── friendshipService.js          # friendship rules
│   │   ├── friendshipRepository.js       # MySQL queries for friendships
│   │   ├── friendships.js                # the app's friendship service
│   │   ├── notificationRules.js          # types, paging, retention, presenting
│   │   ├── notificationEvents.js         # what each action does to notifications
│   │   ├── notificationRepository.js     # MySQL queries, vibe groups, post counts
│   │   ├── notificationService.js        # list, unread count, mark as read
│   │   ├── notifications.js              # the app's notification service
│   │   ├── echoCycleService.js           # cycle rotation rules
│   │   ├── echoCycleRepository.js        # MySQL queries and rotation lock
│   │   ├── echoCycles.js                 # the app's cycle service
│   │   ├── cloudinaryService.js
│   │   ├── spotifyService.js             # song search
│   │   ├── spotifyOAuthService.js        # connect + PKCE
│   │   ├── spotifySessionService.js      # status, access tokens, disconnect
│   │   ├── spotifyPlaylistService.js     # saving a Sound Journey as a playlist
│   │   ├── spotifyConnectionService.js   # MySQL storage for connections
│   │   └── spotifyTokenCrypto.js         # refresh-token encryption
│   │
│   └── app.js
│
├── .env
├── .env.example
├── .gitignore
├── package.json
└── package-lock.json
```

## Layers

* **`config/`** — Handles application configuration and environment variables.
* **`routes/`** — Defines API endpoints and connects them to controllers.
* **`controllers/`** — Handles HTTP requests, responses, and error forwarding.
* **`services/`** — Contains application logic and database operations.
* **`db/`** — Handles the MySQL connection, database schema, and migrations for existing databases.
* **`middleware/`** — Contains shared Express middleware, including authentication and centralized error handling.
* **`app.js`** — Initializes Express, registers middleware and API routes, and starts the server.

Tests (`*.test.js`) live next to the services they cover.

### Request Flow

API requests follow a layered architecture:

**Client → Route → Controller → Service → Database**

For example, creating a memory:

```text
POST /api/memories
        ↓
memoryRoutes.js
        ↓
memoryController.js
        ↓
memoryService.js
        ↓
MySQL
```

Reading memories:

```text
GET /api/memories
        ↓
memoryRoutes.js (authenticate)
        ↓
memoryController.js
        ↓
memoryService.js
        ↓
MySQL
        ↓
memoryVisibility.js (drop hidden memories, reduce locked ones to previews)
```

Updating a memory:

```text
PATCH /api/memories/:memoryId
        ↓
memoryRoutes.js
        ↓
authMiddleware.js
        ↓
memoryController.js
        ↓
memoryService.js
        ↓
MySQL
```

Deleting a memory:

```text
DELETE /api/memories/:memoryId
        ↓
memoryRoutes.js
        ↓
authMiddleware.js
        ↓
memoryController.js
        ↓
memoryService.js
        ↓
MySQL
```

For protected requests:

```text
Request
  ↓
authMiddleware.js
  ↓
JWT verification
  ↓
req.user
  ↓
Controller
  ↓
Service
  ↓
MySQL
```

The service layer keeps database operations separate from HTTP request handling, making the backend easier to maintain and extend.

Memory ownership is enforced in the backend service layer. Frontend ownership checks are used for UI behavior, but they are not treated as the security boundary.

### Environment Configuration

Environment-specific values such as database credentials and authentication configuration are stored in environment variables.

The `.env` file is excluded from version control, while `.env.example` documents the required environment variables without containing sensitive values.

Example:

```env
PORT=5000

DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=echo

JWT_SECRET=your-development-secret
JWT_EXPIRES_IN=7d

CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=your-api-key
CLOUDINARY_API_SECRET=your-api-secret

SPOTIFY_CLIENT_ID=your-spotify-client-id
SPOTIFY_CLIENT_SECRET=your-spotify-client-secret
SPOTIFY_REDIRECT_URI=http://127.0.0.1:5173/spotify/callback
SPOTIFY_USER_SCOPES=streaming user-read-email user-read-private user-read-playback-state user-modify-playback-state playlist-modify-private
SPOTIFY_TOKEN_ENCRYPTION_KEY=your-64-character-hex-key
```

The frontend `.env` needs only the API URL:

```env
VITE_API_URL=http://127.0.0.1:5000/api
```

### Spotify Variables

| Variable                       | Purpose                                                                                     |
| ------------------------------ | ------------------------------------------------------------------------------------------- |
| `SPOTIFY_CLIENT_ID`            | The Spotify app's client ID. Used for search, OAuth, and token refresh.                      |
| `SPOTIFY_CLIENT_SECRET`        | Used **only** for app-level song search. User connections use PKCE and need no secret.      |
| `SPOTIFY_REDIRECT_URI`         | Must exactly match a Redirect URI in the Spotify dashboard. HTTP is allowed only on loopback addresses. Several can be given, separated by spaces, one for each address Echo is opened from (such as a phone's `https` address); Echo uses the one on the same address as the page, and the first when it can't tell. |
| `SPOTIFY_USER_SCOPES`          | Permissions requested when a user connects. The scopes above are required for playback. `playlist-modify-private` (saving a Sound Journey as a playlist) is always added, even when left out here. |
| `SPOTIFY_TOKEN_ENCRYPTION_KEY` | 64 hex characters (32 bytes) used to encrypt stored refresh tokens. An invalid value stops the server. |

All five variables are needed to enable Spotify. If any is missing, Echo runs with Spotify features disabled (see [Running Without Spotify](#running-without-spotify)).

> ⚠️ **Keep `SPOTIFY_TOKEN_ENCRYPTION_KEY` safe and stable.** If it is lost or changed, saved Spotify connections can no longer be decrypted and every user has to connect Spotify again. Saved connections are not deleted, so restoring the original key brings them back.

### Place Lookup Variable

| Variable              | Purpose |
| --------------------- | ------- |
| `LOCATION_USER_AGENT` | Optional. How Echo names itself to OpenStreetMap's place lookup, whose rules ask every app to identify itself. Defaults to `Echo/1.0 (photo and song sharing app)`. |

---

# 🗄 Database Structure

Echo uses MySQL for persistent application data.

The database schema is defined in `server/src/db/schema.sql`.

## Tables

### `users`

Stores user account, profile, authentication, and Echo streak data.

| Column                          | Description                                               |
| ------------------------------- | --------------------------------------------------------- |
| `id`                            | Unique user identifier, assigned by the database          |
| `name`                          | User's display name                                       |
| `username`                      | Unique username                                           |
| `email`                         | Unique email address                                      |
| `password_hash`                 | Bcrypt password hash                                      |
| `avatar`                        | Unused; the old emoji avatar, kept in place               |
| `avatar_url`                    | Profile photo URL in Cloudinary: the 512 × 512 crop       |
| `avatar_public_id`              | Cloudinary public ID of the profile photo                 |
| `avatar_original_url`           | URL of the photo the crop was made from, at most 2048 px  |
| `avatar_original_public_id`     | Cloudinary public ID of that original                     |
| `avatar_crop`                   | The crop's framing in the original, as JSON               |
| `bio`                           | Optional bio, up to 160 characters                        |
| `profile_song_spotify_track_id` | Signature song: Spotify track ID                          |
| `profile_song_title`            | Signature song: title                                     |
| `profile_song_artist`           | Signature song: artist                                    |
| `profile_song_album_art_url`    | Signature song: album art URL                             |
| `favorite_genres`               | Up to 3 genre IDs, comma-separated                        |
| `share_location`                | Whether new Echoes start with a place; off by default     |
| `share_neighbourhood`           | Whether that place names the neighborhood; off by default |
| `streak`                        | Consecutive Echo cycle streak, as of the user's last post |
| `last_streak_cycle_id`          | ID of the most recent cycle counted in the user's streak  |
| `created_at`                    | User creation timestamp                                   |

Usernames and email addresses are unique and indexed for efficient lookups.

`streak` and `last_streak_cycle_id` are written only by the server, when a memory is created; see [Streaks](#streaks).

`avatar_crop` is `{"x", "y", "size"}`: the crop's top-left corner as fractions of the original's width and height, and its side as a fraction of the original's shorter side. Fractions still fit if the stored original is resized. Storage IDs are never returned by the API.

Plain-text passwords are never stored in the database.

User IDs are assigned by MySQL (`AUTO_INCREMENT`). Accounts created before migration `005` keep their original IDs, and new IDs continue after the largest one.

---

### `echo_cycles`

Represents the recurring Echo cycles during which users can create memories.

| Column              | Description                          |
| ------------------- | ------------------------------------ |
| `id`                | Unique cycle identifier              |
| `started_at`        | Cycle start timestamp                |
| `ends_at`           | Cycle end timestamp                  |
| `previous_cycle_id` | Reference to the previous Echo cycle |
| `created_at`        | Cycle creation timestamp             |

Each cycle can reference its previous cycle through `previous_cycle_id`, allowing the application to maintain cycle continuity and calculate streaks. `previous_cycle_id` is unique, so a cycle has at most one successor.

Cycles are created only by the server; see [Echo Cycles](#-echo-cycles).

A cycle's ID is `cycle-<milliseconds of its start>`, so `started_at` always matches it. Cycles created before server-owned cycles were saved with shifted times; migration `006` corrects their `started_at` and keeps their `ends_at`, which is when the app actually ended them.

---

### `memories`

Stores the Echoes created by users.

| Column              | Description                                                                       |
| ------------------- | --------------------------------------------------------------------------------- |
| `id`                | Unique memory identifier, assigned by MySQL (`AUTO_INCREMENT`)                    |
| `user_id`           | User who created the memory                                                       |
| `client_request_id` | ID the client sends once per Create Memory visit, so a repeated save is rejected  |
| `cycle_id`          | Echo cycle associated with the memory                                             |
| `spotify_track_id`  | Optional Spotify track ID, used for playback                                      |
| `song_title`        | Song title                                                                        |
| `song_artist`       | Song artist                                                                       |
| `song_album_art_url`| Album artwork URL                                                                 |
| `mood`              | Mood associated with the memory                                                   |
| `caption`           | Optional personal thought                                                         |
| `location`          | Optional place name, such as "Ashdod, Israel"; never coordinates                  |
| `image_url`         | Secure URL of the Cloudinary-hosted image                                         |
| `image_public_id`   | Cloudinary public ID used to identify the image for replacement and deletion      |
| `created_at`        | Memory creation timestamp                                                         |

Each memory belongs to one user and one Echo cycle.

`(user_id, client_request_id)` is unique, so the same form saved twice creates only one memory. Memories created before migration `002` have `NULL` here.

Memory creation, retrieval, update, and deletion are all handled through the backend API.

---

### `memory_vibes`

One vibe per person per memory (issue #55).

| Column            | Description                                                      |
| ----------------- | ---------------------------------------------------------------- |
| `memory_id`       | The memory                                                       |
| `user_id`         | The person who gave the vibe                                     |
| `vibe`            | The vibe's ID, such as `dying`                                   |
| `photo_url`       | The selfie of an in-the-moment reaction; `NULL` for regular vibes |
| `photo_public_id` | That selfie's Cloudinary ID                                      |
| `created_at`      | When the person first gave a vibe                                |
| `updated_at`      | When the vibe was last set or changed: the list's order          |

The combination of `memory_id` and `user_id` forms the primary key, so each person has at most one vibe per memory.

### `vibe_selfies`

Each person's saved selfie for a regular vibe: `user_id`, `vibe`, `photo_url`, `photo_public_id` (its Cloudinary ID), `created_at` and `updated_at`, with (`user_id`, `vibe`) as the primary key. Deleting a user deletes their selfies' rows (`ON DELETE CASCADE`).

`users.last_vibe` holds the vibe a person's next one-tap reaction gives.

### `memory_likes`

Stored likes from before vibes. Migration `011` copied them into `memory_vibes`; the table is kept but no longer used.

| Column       | Description               |
| ------------ | ------------------------- |
| `memory_id`  | Memory being liked        |
| `user_id`    | User who liked the memory |
| `created_at` | Like creation timestamp   |

The combination of `memory_id` and `user_id` forms the primary key, preventing the same user from liking the same memory more than once.

---

### `memory_comments`

Stores comments made on memories.

| Column       | Description                  |
| ------------ | ---------------------------- |
| `id`         | Unique comment identifier    |
| `memory_id`  | Memory being commented on    |
| `user_id`    | User who created the comment |
| `parent_id`  | Top comment a reply belongs to, or `NULL`; replies are deleted with it |
| `reply_to_id` | The reply a reply answers, quoted on the page, or `NULL` |
| `content`    | Comment text                 |
| `created_at` | Comment creation timestamp   |

Comments are associated with both the memory and the authenticated user who created them.

---

### `user_spotify_connections`

Stores each Echo user's saved Spotify connection. One row per user.

| Column                    | Description                                                    |
| ------------------------- | -------------------------------------------------------------- |
| `user_id`                 | Echo user who owns the connection (primary key)                |
| `refresh_token_encrypted` | Spotify refresh token, encrypted with AES-256-GCM              |
| `spotify_user_id`         | Connected Spotify account ID, if available                     |
| `scope`                   | Permissions Spotify actually granted                           |
| `created_at`              | When Spotify was first connected                               |
| `updated_at`              | When the connection or token last changed                      |

Refresh tokens are never stored in plain text and are never returned by the API.

---

### `user_spotify_oauth_states`

Stores the pending OAuth state while a user is connecting Spotify. One row per user; starting a new connection replaces the previous one.

| Column          | Description                                     |
| --------------- | ----------------------------------------------- |
| `user_id`       | Echo user who started the connection            |
| `state`         | Unique, random OAuth state value                |
| `code_verifier` | PKCE verifier for this connection attempt        |
| `expires_at`    | Expiry time (10 minutes after creation)         |
| `consumed_at`   | Set once the state is used; prevents reuse      |
| `created_at`    | Creation timestamp                              |

### `friendships`

Stores friend requests and friendships. Each pair of users has at most one row, whichever user sent the request.

| Column         | Description                                         |
| -------------- | --------------------------------------------------- |
| `user_low_id`  | The smaller of the two user IDs                     |
| `user_high_id` | The larger of the two user IDs                      |
| `requester_id` | The user who sent the request                       |
| `status`       | `pending` or `accepted`                             |
| `created_at`   | When the request was sent                           |
| `accepted_at`  | When the request was accepted; `NULL` while pending |

* The primary key `(user_low_id, user_high_id)` allows one row per pair, so duplicate and crossed requests can't create a second row.
* `user_low_id < user_high_id` is enforced by `friendshipService.js`, the only code that writes the table. MySQL doesn't allow a `CHECK` constraint on columns that have `ON DELETE CASCADE`. The ordering also rules out befriending yourself.
* Declining or cancelling a request deletes the row, so a new request can be sent later. Removing a friend deletes the row as well.

### `notifications`

Stores what each user is told about. Added by migration `007`.

| Column       | Description                                                                 |
| ------------ | --------------------------------------------------------------------------- |
| `id`         | Notification ID; newer notifications have larger IDs                        |
| `user_id`    | The user who is told                                                        |
| `actor_id`   | The user who did it; for a group, the newest one                            |
| `type`       | `friend_request`, `friend_accepted`, `memory_like`, `memory_comment`, `friends_posted`, `comment_reply` or `comment_mention` |
| `memory_id`  | The memory that got a vibe or a comment (for a reply or mention, it may be someone else's) |
| `comment_id` | The comment, for `memory_comment`, `comment_reply` and `comment_mention`    |
| `cycle_id`   | The cycle, for `friends_posted`                                             |
| `created_at` | When it was created                                                         |
| `read_at`    | When the recipient read it; `NULL` while unread                             |

When notifications are created and removed:

* **Friend request:** created when a request is sent. Removed when it is accepted, declined or cancelled.
* **Accepted request:** created for the requester when the request is accepted. Removed when either user removes the other.
* **Vibe** (stored as `memory_like`, the type likes had): created for the memory's owner, one row per person. Removed when the vibe is removed; changing a vibe sends nothing new.
* **Comment:** created for the memory's owner. Editing the comment changes nothing; deleting it removes the notification.
* **Friends posted:** when a user posts a memory, each of their friends has one notification for the cycle. Any earlier one for that cycle is replaced by a new, unread one naming the latest poster, so it moves to the top. Removed when the two users stop being friends.
* Nobody is told about their own actions. Vibe, comment and friendship notifications are saved in the same transaction as the action, so a failed action creates nothing. Friends' posts are saved right after the memory, in a transaction of their own, so that two friends posting at the same moment can never make a post fail.
* Read notifications older than 90 days are deleted when the list is loaded. Unread ones are kept.

Grouping happens when notifications are read, so undoing one action only removes its own row:

* Vibes on the same memory that are unread, or that were marked read together, are shown as one notification: the newest vibe, with `othersCount` for the rest and `secondActor` for the next newest. They count once in the unread count.
* For `friends_posted`, `othersCount` is how many of the recipient's other friends have posted in that cycle, and `secondActor` is the latest of them to post.
* Comments are not grouped: each one has its own text and opens its own comment.

---

## Relationships

The database uses foreign keys to maintain relationships between users, memories, Echo cycles, vibes, vibe selfies, and comments.

```text
users
  │
  ├───< memories
  │       └── user_id → users.id
  │
  ├───< memory_vibes
  │       └── user_id → users.id
  │
  ├───< vibe_selfies
  │       └── user_id → users.id
  │
  ├───< memory_comments
  │       └── user_id → users.id
  │
  ├──── user_spotify_connections
  │       └── user_id → users.id
  │
  ├──── user_spotify_oauth_states
  │       └── user_id → users.id
  │
  ├───< friendships
  │       ├── user_low_id → users.id
  │       ├── user_high_id → users.id
  │       └── requester_id → users.id
  │
  ├───< notifications
  │       ├── user_id → users.id
  │       └── actor_id → users.id
  │
  └── last_streak_cycle_id → echo_cycles.id


echo_cycles
  │
  ├───< memories
  │       └── cycle_id → echo_cycles.id
  │
  └── previous_cycle_id → echo_cycles.id


memories
  │
  ├───< memory_vibes
  │       └── memory_id → memories.id
  │
  └───< memory_comments
          └── memory_id → memories.id
```

### Foreign Key Behavior

The schema uses cascading deletes where appropriate:

* Deleting a user removes their memories, vibes, vibe selfies, comments, friendships and friend requests, Spotify connection, and pending Spotify OAuth state.
* Deleting a memory removes its associated vibes, comments and notifications.
* Deleting a comment removes its notification.
* Deleting an Echo cycle removes its associated memories and `friends_posted` notifications.
* Deleting a user removes the notifications they received and the ones they caused.
* Deleting a referenced previous cycle sets `previous_cycle_id` to `NULL`.
* Deleting a cycle referenced by `last_streak_cycle_id` sets that value to `NULL`.

### Indexes

Indexes are defined on fields used for lookups, filtering, relationships, and sorting, including:

* Usernames and email addresses
* Echo cycle start and end times
* Memory user and cycle relationships
* Memory creation timestamps
* Combined `user_id` and `cycle_id` lookups
* Unique `user_id` and `client_request_id` pairs for duplicate-save protection
* Vibe and comment relationships
* Unique Spotify OAuth state values and their expiry times
* Friendship pairs, and each user's friendships by status
* Each user's notifications by ID and by read state, and notifications by actor and type

These indexes help improve query performance as the application grows.

---

# 🔌 API Endpoints

The Echo backend exposes a REST API under the `/api` prefix.

## Base URL

```text
http://localhost:5000/api
```

## API Response Format

The API uses a consistent response structure.

### Successful Response

```json
{
  "success": true,
  "data": {}
}
```

For endpoints returning multiple resources:

```json
{
  "success": true,
  "data": []
}
```

### Error Response

Errors follow the API's error response structure:

```json
{
  "success": false,
  "message": "Error message"
}
```

Some errors also include a machine-readable `code`, such as `memory_locked`, `memory_already_saved`, or `spotify_not_configured`, so the frontend can react without parsing the message.

---

# 🔐 Authentication Endpoints

### `POST /api/auth/register`

Creates a new user account and automatically authenticates the new user.

**Authentication:** Public

**Required fields:**

```json
{
  "name": "Lena",
  "username": "lena",
  "email": "lena@example.com",
  "password": "password"
}
```

On success, the backend creates the user, hashes the password, generates a JWT, and sets the authentication cookie.

**Response — `201 Created`**

```json
{
  "success": true,
  "data": {
    "id": 123,
    "name": "Lena",
    "username": "lena",
    "email": "lena@example.com"
  }
}
```

**Possible errors:**

* `400 Bad Request` — Required fields are missing, or the username breaks the rule (code `invalid_username`).
* `409 Conflict` — Email or username already exists.

Usernames can use letters, numbers, `.` and `_`, up to 30 characters, so they can be @mentioned. Uniqueness ignores case. The same rule applies when a username is changed in Edit Profile; an existing username from before the rule can be kept, but not changed to another that breaks it. Both forms show the rule under the field.

---

### `POST /api/auth/login`

Authenticates an existing user.

**Authentication:** Public

**Request:**

```json
{
  "email": "lena@example.com",
  "password": "password"
}
```

On successful authentication, the backend generates a JWT and sets the HttpOnly authentication cookie.

**Response — `200 OK`**

```json
{
  "success": true,
  "data": {
    "id": 123,
    "name": "Lena",
    "username": "lena",
    "email": "lena@example.com"
  }
}
```

The response does not expose `password_hash`.

**Possible errors:**

* `400 Bad Request` — Required fields are missing.
* `401 Unauthorized` — Invalid email or password.

---

### `GET /api/auth/me`

Returns the currently authenticated user.

**Authentication:** Required

The JWT is read automatically from the `token` HttpOnly cookie.

The returned `streak` is the user's current streak: `0` once they have missed a cycle, even before they post again. `POST /api/auth/login` returns it the same way.

**Response — `200 OK`**

```json
{
  "success": true,
  "data": {}
}
```

**Possible errors:**

* `401 Unauthorized` — Missing, invalid, or expired authentication token.
* `404 Not Found` — Authenticated user no longer exists.

---

### `POST /api/auth/logout`

Logs out the current browser session by clearing the authentication cookie.

**Authentication:** Not required

**Response — `200 OK`**

```json
{
  "success": true,
  "message": "Logged out successfully."
}
```

---

# 👤 Users

### `PATCH /api/users/me`

Updates the currently authenticated user's profile and supported user fields.

**Authentication:** Required

The authenticated user's ID is obtained from the JWT rather than from a user ID supplied by the client.

The endpoint is intended for profile updates. Account registration is handled exclusively through `POST /api/auth/register`, which includes password hashing and authentication.

Accepted fields, each optional:

| Field            | Rules                                                                                         |
| ---------------- | --------------------------------------------------------------------------------------------- |
| `name`           | Trimmed; can't be empty                                                                       |
| `username`       | Trimmed; can't be empty; must be unused                                                       |
| `email`          | Saved as sent                                                                                 |
| `bio`            | Text up to 160 characters, or `null` to clear                                                 |
| `profileSong`    | `{ "id", "title", "artist", "albumArtUrl" }` from the song search, or `null` to clear         |
| `shareLocation`  | `true` or `false`: whether new Echoes start with a place                                      |
| `shareNeighbourhood` | `true` or `false`: whether that place names the neighborhood                              |
| `favoriteGenres` | Up to 3 genre IDs, or `[]` to clear: `pop`, `hip-hop`, `rnb`, `rock`, `indie`, `alternative`, `electronic`, `dance`, `jazz`, `classical`, `country`, `latin`, `k-pop`, `metal`, `folk`, `soul`, `reggae`, `lo-fi` |

Any other field, including `streak`, `lastStreakCycleId` and the photo columns, is ignored. Invalid details are a `400` and nothing is saved.

The response is the user, in the same shape as `GET /api/auth/me`, including `avatar_url`, `avatar_original_url`, `avatar_crop`, `bio`, `profile_song`, `favorite_genres`, `share_location` and `share_neighbourhood`. The original, its framing and the place settings are only ever returned for the signed-in user's own account.

**Possible errors:**

* `400 Bad Request` — `invalid_name`, `invalid_username`, `invalid_bio`, `invalid_profile_song`, `invalid_genres`, `invalid_share_location` or `invalid_share_neighbourhood`.
* `401 Unauthorized` — Authentication is missing or invalid.
* `409 Conflict` — `username_taken`.
* `500 Internal Server Error` — An unexpected server or database error occurs.

### `PUT /api/users/me/avatar`

Sets the signed-in user's profile photo. The request is `multipart/form-data`:

| Field          | Required | Description                                                                        |
| -------------- | -------- | ---------------------------------------------------------------------------------- |
| `image`        | Yes      | The square crop (JPEG, PNG or WebP, up to 5 MB), stored at 512 × 512               |
| `original`     | No       | The photo it was cropped from, stored at most 2048 px for later reframing          |
| `crop`         | No       | The framing as JSON: `{"x", "y", "size"}`, each a fraction from 0 to 1             |
| `keepOriginal` | No       | `"true"` to reframe: keep the stored original and change only the crop and framing |

Without `original` or `keepOriginal`, the photo is saved without an original. New images are stored first; the ones they replace are deleted from Cloudinary only after the user is saved, and if saving fails, the new uploads are deleted. Returns the user.

**Possible errors:** `400` with `photo_required`, `invalid_image_type`, `image_too_large`, `invalid_upload` or `invalid_crop`.

### `DELETE /api/users/me/avatar`

Removes the photo and its original, and deletes both from Cloudinary. The app shows the first letter of the name instead. Returns the user.

### `GET /api/users/me/vibe-selfies`

The signed-in user's vibe selfies, one per regular vibe they have saved one for:

```json
{
  "success": true,
  "data": [
    { "vibe": "dying", "photo_url": "https://res.cloudinary.com/.../echo/vibe-selfies/abc.jpg", "updated_at": "2026-12-16T09:00:00.000Z" }
  ]
}
```

### `PUT /api/users/me/vibe-selfies/:vibe`

Saves the selfie for one of the 8 regular vibes, replacing any saved one. The request is `multipart/form-data` with the square photo as `image` (JPEG, PNG or WebP, up to 5 MB); it's stored at 512 × 512, cropped around the face. The new photo is stored first; the one it replaces is deleted from Cloudinary only after the save works, and if saving fails, the new upload is deleted. Returns the saved selfie, as in the list.

**Possible errors:** `400` with `invalid_vibe` (an extra or unknown vibe, checked before anything is stored), `photo_required`, `invalid_image_type`, `image_too_large` or `invalid_upload`.

### `DELETE /api/users/me/vibe-selfies/:vibe`

Removes the selfie for a vibe and deletes it from Cloudinary; reactions with that vibe show the profile photo again. Without one: `404 Not Found` with `vibe_selfie_not_found`.

### `GET /api/users/me/stats`

Returns the signed-in user's own statistics. Stats are private: there is no endpoint for another user's stats, and any user ID in the request is ignored.

**Authentication:** Required

**Query parameters:**

* `year` (optional) — a four-digit year. Every statistic then covers only memories created in that year. Without it, stats cover all time.

```json
{
  "success": true,
  "data": {
    "year": null,
    "availableYears": [2026],
    "totals": {
      "memories": 13,
      "vibesReceived": 4,
      "commentsReceived": 2,
      "cyclesPosted": 7
    },
    "streaks": { "current": 1, "longest": 6 },
    "topSongs": [
      {
        "title": "Karma Police",
        "artist": "Radiohead",
        "albumArtUrl": "https://i.scdn.co/image/...",
        "spotifyTrackId": "63OQupATfueTdZMWTxW03A",
        "count": 3
      }
    ],
    "topArtists": [{ "artist": "Radiohead", "count": 3 }],
    "moods": [{ "mood": "happy", "count": 6 }],
    "vibesReceived": [{ "vibe": "love", "count": 2 }, { "vibe": "hyped", "count": 1 }, { "vibe": "omg", "count": 1 }],
    "activity": {
      "byMonth": [{ "month": "2026-12", "count": 7 }],
      "byHour": [{ "hour": 0, "count": 0 }]
    },
    "averageMinutesToFirstPost": 194
  }
}
```

`byHour` always has 24 entries (hours 0–23). See [Statistics](#-statistics) for how each value is calculated.

**Possible errors:**

* `400 Bad Request` with `"code": "invalid_year"` — `year` is not a four-digit year.
* `401 Unauthorized` — Authentication is missing or invalid.

### `GET /api/users/me/recap?year=:year`

Returns the signed-in user's Sound Journey for one calendar year: the highlights of their year in Echo. Like stats, it is private and built from the same rules (see [Statistics](#-statistics)).

**Authentication:** Required

**Query parameters:**

* `year` (required) — a four-digit year.

```json
{
  "success": true,
  "data": {
    "year": 2026,
    "isComplete": false,
    "totals": { "memories": 14, "vibesReceived": 4, "commentsReceived": 2, "cyclesPosted": 8 },
    "longestStreak": 6,
    "topSong": { "title": "Great Expectation", "artist": "SIENNA SPIRO", "albumArtUrl": "https://...", "spotifyTrackId": "7ujApz6iFP3PmKIDGcaGbe", "count": 3 },
    "topArtist": { "artist": "SIENNA SPIRO", "count": 3 },
    "firstMemory": { "id": 1, "createdAt": "2026-10-23T10:41:41.242Z", "title": "...", "artist": "...", "albumArtUrl": "...", "spotifyTrackId": "...", "mood": "nostalgic", "imageUrl": "...", "vibes": 0, "vibeCounts": {} },
    "lastMemory": { "id": 2, "createdAt": "2026-12-10T12:18:10.785Z", "...": "same fields as firstMemory" },
    "moodByMonth": [{ "month": "2026-01", "mood": null, "count": 0 }],
    "partsOfDay": [{ "part": "morning", "count": 0 }],
    "topPartOfDay": { "part": "evening", "count": 9 },
    "biggestAuraMemory": { "id": 2, "vibes": 2, "vibeCounts": { "love": 1, "hyped": 1 }, "...": "same fields as firstMemory" },
    "topVibe": { "vibe": "love", "count": 2, "total": 4 }
  }
}
```

* `isComplete` is `false` until the year has ended, so the current year reads as "so far".
* `firstMemory` and `lastMemory` are the year's first and last memories, with or without a song.
* `moodByMonth` has all 12 months; each month's most common mood, ties going to the mood used most recently, or `null`.
* `partsOfDay` counts memories by part of the day in the server's time zone: morning 05–12, afternoon 12–17, evening 17–22, night 22–05. `topPartOfDay` has the most, ties going to the part of the most recent memory.
* `biggestAuraMemory` has the most vibes, ties going to the most recent; `vibeCounts` gives each of its vibes, most given first, for its aura. It is `null` when no memory that year has a vibe.
* `topVibe` is the vibe friends gave most that year (ties in tray order), with `total`, all the vibes the year's memories got. It is `null` without vibes.
* `topSong`, `topArtist`, `firstMemory`, `lastMemory` and `topPartOfDay` are `null` for a year without memories.

**Possible errors:**

* `400 Bad Request` with `"code": "invalid_year"` — `year` is missing or not a four-digit year.
* `401 Unauthorized` — Authentication is missing or invalid.
* `403 Forbidden` with `"code": "recap_not_ready"` — the year's Sound Journey is not released yet (see [When it is available](#when-it-is-available)).

### `GET /api/users/me/recaps`

Lists the years the signed-in user has memories in, newest first, and when each year's Sound Journey is available. The Stats tab and the Feed use it to decide what to show.

**Authentication:** Required

```json
{
  "success": true,
  "data": [
    { "year": 2026, "releasesAt": "2026-11-30T22:00:00.000Z", "released": true, "isComplete": false, "inFeed": true }
  ]
}
```

* `releasesAt` is December 1 of that year, midnight server time.
* `released` is `true` from then on; `isComplete` is `true` once the year has ended.
* `inFeed` is `true` from December 1 to January 31, while the Feed shows the banner.

**Possible errors:**

* `401 Unauthorized` — Authentication is missing or invalid.

### `GET /api/users/me/on-this-day?date=:date&timeZone=:timeZone`

The signed-in user's own Echo to bring back today (see [On This Day](#on-this-day)), or `null`.

**Authentication:** Required

* `date` is required: the user's today, as `YYYY-MM-DD`.
* `timeZone` is optional: an IANA name such as `Asia/Jerusalem`, UTC by default. Each Echo's day is read in it.

```json
{
  "success": true,
  "data": {
    "memory": { "id": 41, "createdAt": "2026-11-15T13:02:12.394Z", "title": "Blinding Lights", "artist": "The Weeknd", "albumArtUrl": "https://i.scdn.co/image/…", "spotifyTrackId": "0VjIjW4GlUZAMYd2vXMi3b", "mood": "calm", "caption": null, "imageUrl": "https://…", "vibes": 2, "vibeCounts": { "love": 2 } },
    "yearsAgo": null,
    "monthsAgo": 1
  }
}
```

One of `yearsAgo` and `monthsAgo` is set: an earlier year wins over an earlier month (1 to 11 months back).

**Possible errors:**

* `400 Bad Request` with `"code": "invalid_date"` — `date` is missing or not a real calendar date.
* `400 Bad Request` with `"code": "invalid_time_zone"` — `timeZone` isn't a known IANA time zone.
* `401 Unauthorized` — Authentication is missing or invalid.

### `GET /api/users/search?q=:query`

Searches other users by username or name.

**Authentication:** Required

* The query is trimmed and must be 2–50 characters. Otherwise the endpoint returns `400` with `query_too_short` or `query_too_long`.
* Matches anywhere in the username or name, case-insensitively. `%` and `_` are matched literally.
* Excludes the current user and returns at most 20 results, exact username matches first.
* Email addresses are never searched or returned.

```json
{
  "success": true,
  "data": [
    {
      "id": 202,
      "name": "Bob Brown",
      "username": "bob",
      "avatar": null,
      "friendshipStatus": "none"
    }
  ]
}
```

`friendshipStatus` is one of `none`, `pending_outgoing`, `pending_incoming`, or `friends`.

### `GET /api/users/:username`

Returns a user's public profile.

**Authentication:** Required

```json
{
  "success": true,
  "data": {
    "id": 202,
    "name": "Bob Brown",
    "username": "bob",
    "avatarUrl": "https://res.cloudinary.com/.../echo/avatars/abc.jpg",
    "bio": "Night owl, vinyl collector",
    "joinedAt": "2026-05-01T09:00:00.000Z",
    "topMood": "Nostalgic",
    "echoCount": 42,
    "streak": 3,
    "profileSong": { "id": "4uLU6hMCjMI75M1A2tKUQC", "title": "Song", "artist": "Artist", "albumArtUrl": null },
    "favoriteGenres": ["indie", "jazz"],
    "friendCount": 3,
    "friendshipStatus": "friends"
  }
}
```

* `streak` is the current streak (`0` once a day is missed). The Echo count, streak and top mood are shown to everyone; the Echoes themselves stay with friends.
* The profile never includes email, the photo's original, storage IDs, or memories. Memories are read through `GET /api/memories`, which applies the visibility rules.
* `friendshipStatus` is `self` when viewing your own profile.
* An unknown username returns `404` with `user_not_found`.

---

# 🤝 Friends

All friend endpoints require authentication and act as the signed-in user (`req.user.id`). The user ID in the path or body only says which other user is meant.

### `GET /api/friends`

Lists the current user's friends: `id`, `name`, `username`, `avatar`, and `friendsSince`.

### `GET /api/friends/requests`

Lists pending requests the current user received or sent:

```json
{
  "success": true,
  "data": {
    "incoming": [
      { "user": { "id": 303, "name": "Carol", "username": "carol", "avatar": null }, "createdAt": "2026-12-08T10:00:00.000Z" }
    ],
    "outgoing": []
  }
}
```

### `POST /api/friends/requests`

Sends a friend request. Body: `{ "userId": 202 }`.

* Returns `201` with `{ "status": "pending_outgoing" }`.
* If the other user had already sent a request, both requests become a friendship and the response is `{ "status": "friends" }`. This also holds when both users send at the same moment.

### `POST /api/friends/requests/:userId/accept`

Accepts the request that `:userId` sent to the current user. Returns `{ "status": "friends" }`. Only the addressee can accept.

### `DELETE /api/friends/requests/:userId`

Declines a request from `:userId`, or cancels one sent to `:userId`. Returns `{ "status": "none" }`.

### `DELETE /api/friends/:userId`

Removes a friend. Their memories are hidden from both users immediately; existing vibes and comments stay stored. Returns `{ "status": "none" }`.

### Friend Errors

| Status | Code                   | When                                                       |
| ------ | ---------------------- | ---------------------------------------------------------- |
| `400`  | `invalid_user_id`      | The user ID is not a positive whole number                 |
| `400`  | `cannot_friend_self`   | The user ID is the current user's                          |
| `401`  | —                      | Not signed in                                              |
| `404`  | `user_not_found`       | The user doesn't exist                                     |
| `404`  | `request_not_found`    | No pending request the current user may accept, decline, or cancel |
| `404`  | `friendship_not_found` | The users aren't friends                                   |
| `409`  | `already_friends`      | A request to someone who is already a friend               |
| `409`  | `request_already_sent` | The current user already sent this request                 |
| `409`  | `friendship_changed`   | The friendship kept changing while saving; try again       |

---

# 🔔 Notifications

All notification endpoints require authentication and only ever return or change the signed-in user's notifications. Notifications are created by the actions themselves (see the [`notifications` table](#notifications-1)); there is no endpoint to create one.

### `GET /api/notifications?before=:id`

The newest 30 notifications, newest first. Pass the previous response's `nextBefore` as `before` for the next page; `nextBefore` is `null` when there are no more. Each vibe group appears once.

```json
{
  "success": true,
  "data": {
    "notifications": [
      {
        "id": 42,
        "type": "memory_like",
        "createdAt": "2026-12-12T10:00:00.000Z",
        "read": false,
        "actor": { "id": 202, "name": "Dana", "username": "dana", "avatar": "🎧" },
        "memory": { "id": 1796730640047, "songTitle": "Lovesong", "songArtist": "Adele", "albumArtUrl": "https://…" },
        "comment": null,
        "cycleId": null,
        "vibe": "dying",
        "othersCount": 2,
        "secondActor": { "id": 303, "name": "Eli", "username": "eli", "avatar": null }
      }
    ],
    "nextBefore": null
  }
}
```

* `actor` never includes an email address.
* `memory` is always the recipient's own memory, so nothing locked is revealed. It is `null` for friendship notifications and `friends_posted`.
* `comment` is `{ "id", "excerpt" }` for `memory_comment`: the comment shortened to 120 characters.
* `cycleId` is set for `friends_posted`.
* `vibe` is the vibe the newest person gives the memory now, for `memory_like` (vibes kept the type likes had); otherwise `null`.
* `othersCount` is how many other people are in a vibe group, or how many other friends posted in the cycle; otherwise `0`.
* `secondActor` is the most recent of those others (the next newest like, or the latest other friend to post), so two people can be named; `null` when there are none. Like `actor`, it never includes an email address.

### `GET /api/notifications/unread-count`

Returns `{ "unreadCount": 3 }`. A vibe group counts once.

### `POST /api/notifications/read`

Marks the user's notifications as read up to and including `upTo`. Body: `{ "upTo": 42 }`; without `upTo`, all of them are marked. Notifications created after the list was loaded have larger IDs, so they stay unread. Returns the new `{ "unreadCount": 0 }`.

### Notification Errors

| Status | Code                      | When                                                  |
| ------ | ------------------------- | ----------------------------------------------------- |
| `400`  | `invalid_notification_id` | `before` or `upTo` is not a positive whole number     |
| `401`  | —                         | Not signed in                                         |

---

# 📍 Location

### `GET /api/location/place?lat=:lat&lon=:lon&detail=:detail&lang=:lang`

Names the place at the signed-in user's position, for a new Echo.

**Authentication:** Required

* `lat` and `lon` — the position. The server rounds it before looking it up: to 2 decimals (about a kilometre) for `detail=city`, or 3 (about 100 metres) for `detail=neighborhood`.
* `detail` — `city` (the default) or `neighborhood`.
* `lang` — the language for the name, such as `he` or `en-US`; anything else means `en`.

Returns `{ "place", "city" }`: the place at the detail asked for ("Rova Gimel, Ashdod") and at the city's level ("Ashdod, Israel"). Either can be `null`, such as at sea. Answers are kept, so the same rounded position, language and detail aren't looked up twice, and lookups wait their turn so OpenStreetMap is asked at most once a second.

**Possible errors:**

* `400 Bad Request` — `invalid_coordinates` or `invalid_detail`.
* `401 Unauthorized` — Authentication is missing or invalid.
* `502 Bad Gateway` — `location_lookup_failed`: the lookup didn't answer in time or failed.

---

# 🎧 Memories

Memory CRUD operations are fully backend-backed. MySQL is the persistent source of truth, while Redux contains the current frontend representation of the data.

### `GET /api/memories`

Retrieves the memories the current user may see.

**Authentication:** Required

The backend decides visibility; see [Memory Visibility](#memory-visibility). The response contains:

* The viewer's own memories from every cycle
* Accepted friends' memories from the current cycle only

Friends' current-cycle memories are **locked** until the viewer has posted in the current cycle. A locked memory is returned as a minimal preview:

```json
{
  "id": 123,
  "user_id": 456,
  "cycle_id": "cycle-1796656332903",
  "mood": "calm",
  "created_at": "2026-12-08T10:00:00.000Z",
  "user_name": "Lena",
  "user_username": "lena",
  "user_avatar_url": null,
  "locked": true
}
```

Locked previews never include the image, caption, song, location, or counts.

Unlocked memories include `"locked": false` and:

* Associated user's basic information
* `vibe_count`: how many people gave it a vibe
* Comment count
* `viewer_vibe`: the viewer's own vibe, or `null`
* `vibe_counts`: how many chose each vibe
* `latest_comment`: the newest comment, in the same shape as the comments list, or `null`; previewed under the Echo on the Feed
* `recent_vibers`: the newest 5 people and their vibes, newest first, for the summary line, each with `face_url` and `in_the_moment` (see [the vibes list](#get-apimemoriesmemoryidvibesvibevibebeforecursor))

```json
{
  "vibe_count": 12,
  "comment_count": 4,
  "viewer_vibe": "dying",
  "vibe_counts": { "dying": 5, "wow": 4, "aww": 3 },
  "recent_vibers": [
    { "id": 7, "name": "Ana", "username": "ana", "avatar_url": null, "vibe": "dying", "face_url": null, "in_the_moment": false, "vibed_at": "2026-12-15T10:02:11.120Z" }
  ],
  "locked": false
}
```

Memories are returned in descending order by `created_at`.

### `GET /api/memories/:memoryId`

Retrieves one memory with the same rules and response shape as `GET /api/memories`.

**Authentication:** Required

A memory the viewer may not see returns `404 Not Found`, the same as a memory that doesn't exist, so the response doesn't reveal that it exists.

---

### `POST /api/memories`

Creates a new memory.

**Authentication:** Required

The authenticated user's ID is used as the memory owner, and MySQL assigns the memory ID. The client does not choose either.

The endpoint accepts `multipart/form-data`, including the memory metadata and an image file in the `image` field. Uploaded images are validated by the backend and stored in Cloudinary. The resulting image URL and public ID are saved in MySQL.

After creation, the API retrieves the newly created memory together with its associated user information and interaction data.

The memory and the user's streak are saved in one transaction, and the response includes the updated streak:

```json
{
  "success": true,
  "data": { "id": 123, "cycle_id": "cycle-1796833830357", "locked": false },
  "streak": { "streak": 6, "last_streak_cycle_id": "cycle-1796833830357" }
}
```

The form also sends `clientRequestId`, a random ID generated once per visit to Create Memory (8–64 letters, digits, `-` or `_`). If the same form is saved twice, for example after a double click or a retry whose first response was lost, the second request returns:

```text
409 Conflict
```

```json
{
  "success": false,
  "code": "memory_already_saved",
  "message": "This memory was already saved. Check your feed."
}
```

---

### `PATCH /api/memories/:memoryId`

Updates an existing memory.

**Authentication:** Required

The authenticated user must own the memory, and it must belong to the current cycle. Editing a past-cycle memory returns `403` with `"code": "memory_cycle_closed"`.

Memory updates accept `multipart/form-data`, allowing memory metadata and an optional image file to be submitted together.

Supported editable fields include:

* `songId` — Optional song identifier.
* `songTitle` — Song title.
* `songArtist` — Song artist.
* `mood` — Mood associated with the memory.
* `caption` — Optional personal thought.
* `image` — Optional JPEG, PNG, or WebP image file, up to 5 MB.

If a new image is provided, the backend uploads it to Cloudinary and stores the resulting image URL and public ID in MySQL. If no new image is provided, the existing image is preserved.

The backend:

1. Verifies that the memory exists.
2. Verifies that the authenticated user owns the memory.
3. Validates and uploads a replacement image to Cloudinary if one is provided.
4. Updates the supported memory fields in MySQL.
5. Deletes the previous Cloudinary image after a successful database update, when applicable.
6. Returns the updated memory.

If the database update fails after a new image has been uploaded, the backend attempts to delete the new upload and preserves the previous image.

The backend does not rely on frontend ownership checks for authorization.

**Response — `200 OK`**

```json
{
  "success": true,
  "data": {}
}
```

**Possible errors:**

* `400 Bad Request` — Invalid request data or unsupported image type.
* `401 Unauthorized` — Authentication is missing or invalid.
* `403 Forbidden` — The authenticated user does not own the memory.
* `404 Not Found` — The memory does not exist.
* `500 Internal Server Error` — An unexpected server or database error occurs.

If an update fails, the existing Redux memory remains unchanged and the frontend does not navigate away from the edit page.

---

### `DELETE /api/memories/:memoryId`

Deletes an existing memory.

**Authentication:** Required

The authenticated user must own the memory.

The backend:

1. Verifies that the memory exists.
2. Verifies that the authenticated user owns the memory.
3. Retrieves the Cloudinary public ID associated with the memory, if one exists.
4. Deletes the memory from MySQL.
5. Attempts to delete the associated Cloudinary image using its public ID.
6. Returns a successful response.

Associated vibes and comments are automatically removed through the database's cascading foreign key relationships.

Cloudinary cleanup occurs after successful database deletion. If cloud image deletion fails, the database deletion remains successful, although the image may remain in Cloudinary.

**Response — `200 OK`**

```json
{
  "success": true,
  "message": "Memory deleted successfully."
}
```

**Possible errors:**

* `401 Unauthorized` — Authentication is missing or invalid.
* `403 Forbidden` — The authenticated user does not own the memory.
* `404 Not Found` — The memory does not exist.
* `500 Internal Server Error` — An unexpected database or server error occurs.

The frontend removes the memory from Redux only after the backend confirms successful deletion.

If the database deletion fails, the memory remains in MySQL and Redux, and the Cloudinary image is not deleted.

If the database deletion succeeds but Cloudinary cleanup fails, the memory remains deleted, but the cloud image may remain until it is cleaned up separately.

---

## Memory Persistence Architecture

All memory operations use the same frontend and backend architecture:

```text
Create / Read / Update / Delete

React
  ↓
Redux async thunk
  ↓
API Service
  ↓
Express
  ↓
Controller
  ↓
Service
  ↓
MySQL
  ↓
Redux
  ↓
React
```

This prevents frontend-only memory mutations from becoming inconsistent with the persistent database.

---

# 🥰 Memory Vibes

Vibes replace likes: each person gives an Echo at most one vibe. Setting, removing and listing vibes follow the [memory visibility rules](#memory-visibility): a memory the viewer may not see returns `404 Not Found` with `memory_not_found`, and a locked memory returns `403 Forbidden` with `"code": "memory_locked"`.

### `PUT /api/memories/:memoryId/vibe`

Sets or changes the authenticated user's vibe on a friend's memory. A regular vibe is remembered as their next one-tap vibe (`users.last_vibe`).

**Authentication:** Required

**Body:** JSON for one of the 8 regular vibes:

```json
{ "vibe": "dying" }
```

Or, for an in-the-moment reaction, `multipart/form-data` with `vibe` (one of the 16 extra vibes) and `image`, the selfie taken now (JPEG, PNG or WebP, up to 5 MB). The vibe and access are checked before the photo is stored; it's cropped to 512 × 512 around the face and deleted again if saving fails. Changing or removing an in-the-moment reaction deletes its photo.

**Response — `200 OK`**

The memory's new vibe details, so the button and summary line can update straight away, and `last_vibe`:

```json
{
  "success": true,
  "data": {
    "vibe_count": 13,
    "viewer_vibe": "dying",
    "vibe_counts": { "dying": 6, "wow": 4, "aww": 3 },
    "recent_vibers": [
      { "id": 101, "name": "Lena", "username": "lena", "avatar_url": null, "vibe": "dying", "face_url": "https://res.cloudinary.com/.../echo/vibe-selfies/abc.jpg", "in_the_moment": false, "vibed_at": "2026-12-15T10:05:00.000Z" }
    ],
    "last_vibe": "dying"
  }
}
```

* Only a new vibe notifies the memory's owner; changing it sends nothing new, and moves the person to the top of the list.
* Your own memory: `403 Forbidden` with `own_memory`.
* A vibe that isn't one of the 24: `400 Bad Request` with `invalid_vibe`.
* One of the 16 extra vibes without a photo: `400 Bad Request` with `vibe_photo_required`.
* A photo with one of the 8 regular vibes: `400 Bad Request` with `vibe_photo_not_allowed`, since those use the person's vibe selfie.
* `last_vibe` stays the person's last regular vibe after an in-the-moment reaction.

### `DELETE /api/memories/:memoryId/vibe`

Removes the authenticated user's vibe from a memory, and its notification. Returns the same details as setting one, without `last_vibe`.

**Authentication:** Required

* If the user hasn't given the memory a vibe: `404 Not Found` with `vibe_not_found`.

### `GET /api/memories/:memoryId/vibes?vibe=:vibe&before=:cursor`

Who gave a memory a vibe, newest first, 30 at a time. The memory's owner sees everyone.

**Authentication:** Required

**Query parameters:**

* `vibe` (optional) — only people who gave this vibe. An unknown vibe is `400` with `invalid_vibe`.
* `before` (optional) — the previous page's `next_cursor`. Without it, the first page is returned. Anything else is `400` with `invalid_cursor`.

**Response — `200 OK`**

```json
{
  "success": true,
  "data": {
    "vibers": [
      { "id": 7, "name": "Ana", "username": "ana", "avatar_url": null, "vibe": "party", "face_url": "https://res.cloudinary.com/.../echo/vibe-moments/xyz.jpg", "in_the_moment": true, "vibed_at": "2026-12-15T10:02:11.120Z" }
    ],
    "next_cursor": "1797328931120_7"
  }
}
```

`face_url` is the photo to show for the person: their in-the-moment selfie, else their selfie for that vibe, else `null` (show `avatar_url`). `in_the_moment` is `true` when it's an in-the-moment selfie. The same fields are on `recent_vibers`. Storage IDs are never returned.

`next_cursor` is `null` on the last page. Vibes set in the same millisecond are ordered by user ID, so paging never repeats or skips anyone.

---

# 💬 Memory Comments

Comments are persistent interactions associated with a memory and the authenticated user who created them.

Reading, creating, editing, and deleting comments follow the [memory visibility rules](#memory-visibility): a memory the viewer may not see returns `404 Not Found`, and a locked memory returns `403 Forbidden` with `"code": "memory_locked"`.

### `GET /api/memories/:memoryId/comments`

Retrieves all comments for a memory.

**Authentication:** Required

Comments are returned in chronological order and include the author's basic information.

Example:

```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "memory_id": 123,
      "user_id": 456,
      "user_name": "Lena",
      "user_username": "lena",
      "user_avatar": null,
      "parent_id": null,
      "reply_to_id": null,
      "content": "This song fits the moment perfectly.",
      "created_at": "2026-09-22T15:30:00.000Z",
      "mentions": []
    }
  ]
}
```

`parent_id` is the top comment a reply belongs to (`null` for a top comment). `reply_to_id` is the reply it answers, when it answers a reply rather than the top comment (`null` otherwise, and once that reply is deleted). `mentions` lists the people named with `@username` in the text who can see the whole Echo, as `{ "id", "username" }`.

If the memory does not exist:

```text
404 Not Found
```

### `POST /api/memories/:memoryId/comments`

Creates a comment on a memory.

**Authentication:** Required

The authenticated user's ID is used automatically.

**Request:**

```json
{
  "content": "@dana this song fits the moment perfectly.",
  "parentId": 1
}
```

`parentId` is optional and makes the comment a reply. A reply to a reply joins the same thread and saves that reply as its `reply_to_id`. An unknown parent, or one on another memory, returns `404`; a parent ID that isn't a positive number returns `400`. The response is the new comment, in the same shape as the list above.

Leading and trailing whitespace is removed before storing the comment.

Empty or whitespace-only comments return:

```text
400 Bad Request
```

```json
{
  "success": false,
  "message": "Comment content is required."
}
```

### `GET /api/memories/:memoryId/mention-candidates`

The people you can @mention in comments on this memory, sorted by name: the owner and their friends who posted in the same cycle, among the owner, the people who commented and your friends. You're never listed.

**Authentication:** Required

```json
{
  "success": true,
  "data": [
    { "id": "456", "name": "Dana", "username": "dana", "avatarUrl": null }
  ]
}
```

### `PATCH /api/memories/:memoryId/comments/:commentId`

Updates an existing comment.

**Authentication:** Required

Users can only edit comments they created themselves.

Attempting to modify another user's comment returns:

```text
403 Forbidden
```

```json
{
  "success": false,
  "message": "You can only modify your own comments."
}
```

Empty or whitespace-only content is rejected.

### `DELETE /api/memories/:memoryId/comments/:commentId`

Deletes an existing comment.

**Authentication:** Required

Users can only delete comments they created themselves.

Attempting to delete another user's comment returns:

```text
403 Forbidden
```

```json
{
  "success": false,
  "message": "You can only modify your own comments."
}
```

The memory owner does not automatically receive permission to edit or delete comments created by other users.

---

# 🔄 Echo Cycles

Echo cycles are created and rotated only by the server, in `server/src/services/echoCycleService.js`.

* **Lazy rotation.** The first request after the current cycle ends creates the next one. No scheduled job is needed.
* **Timing.** A new cycle starts when it is created and ends at a random time between 10:00 and 20:00 (server time) on the next day.
* **One successor per cycle.** Rotation runs under a MySQL named lock (`GET_LOCK`), and `previous_cycle_id` is unique, so requests arriving at the same moment share one new cycle.
* **Memories follow the server.** New memories are always saved in the current cycle; any `cycleId` sent by the client is ignored. Memories from past cycles can't be edited (`403` with `"code": "memory_cycle_closed"`).
* **Memory visibility** uses the same current cycle.

### `GET /api/echo-cycles/current`

Returns the current cycle, creating the first or the next cycle when needed.

**Authentication:** Required

```json
{
  "success": true,
  "data": {
    "id": "cycle-1796830324538",
    "started_at": "2026-12-09T15:32:04.538Z",
    "ends_at": "2026-12-10T10:34:00.000Z",
    "previous_cycle_id": "cycle-1796741631266"
  }
}
```

The frontend asks for the current cycle when the app starts, when the known cycle ends, and when the user returns to a tab whose cycle has ended. Reminders and new-cycle notifications stay in the browser (`echo-cycle-ui`).

There is no endpoint to create or list cycles.

## Streaks

The server calculates streaks, in `server/src/services/streakRules.js`:

* Creating a memory updates the streak in the same transaction as the memory:
  * The cycle already counts for the streak → no change.
  * The user's last streak cycle is this cycle's previous cycle → `+1`.
  * Otherwise → `1`.
* The user's row is locked during the update, so two posts at once count once.
* A streak whose last cycle is neither the current nor the previous cycle has been missed. It is returned as `0`, and nothing is stored until the user posts again.
* Deleting a memory doesn't change the streak.
* Clients can't set streaks: `PATCH /api/users/me` ignores streak fields.

The frontend shows the streak returned after a post, and reloads the user when the cycle changes, so a missed cycle shows as `0` without a reload.

---

# 📊 Statistics

`GET /api/users/me/stats` calculates each user's statistics from their own memories when it is requested, in `server/src/services/userStatsRules.js`. Nothing is stored or cached.

* **Private.** Only the signed-in user's own memories count, and only they can see them. Friends' past-cycle memories are hidden even from friends, so sharing stats would reveal them.
* **Year.** With `year`, every statistic covers memories created in that year. `availableYears` lists the years that have memories, newest first.
* **Time zone.** Years, months and hours use the server's time zone, the same as cycle end times.
* **Totals.** Memories, vibes and comments received on them, and the number of distinct cycles posted in. Memories without a song or mood still count here.
* **Same song.** The same Spotify track, or, for songs typed by hand, the same title and artist ignoring case and surrounding spaces. Each entry shows the details of its most recent memory.
* **Artists.** The artist text as saved, ignoring case. Songs with several artists (`"A, B"`) count as one artist entry.
* **Top songs and artists.** The top 5 by number of memories; ties go to the one posted most recently.
* **Moods.** Every mood used, with its count, most used first.
* **Vibes received.** `vibesReceived` lists every vibe friends gave the memories, with its count, most given first; ties go in tray order. Vibes the app no longer knows are left out.
* **Streaks.** `current` is the streak as of now (see [Streaks](#streaks)), whichever year is shown. `longest` is the longest run of consecutive cycles with a post, following `previous_cycle_id`, within the chosen year.
* **Activity.** `byMonth` lists every month of the chosen year, or every month from the first to the last memory, including months with none. `byHour` counts memories by hour of the day.
* **Time to first post.** `averageMinutesToFirstPost` averages, over the cycles posted in, the time from the cycle's start to the user's first memory in it. It is `null` without memories.

## On Profile

Profile has two tabs under the profile card: **Echoes** (the default) and **Stats** (`/profile?tab=stats`, so a reload or the back button keeps it). The Stats tab is built from `src/components/stats/` and loaded by `src/hooks/useMyStats.js`.

* **Profile counts.** The Echoes count in the profile card comes from the all-time statistics, so they cover every memory, not only the ones loaded on the page.
* **Year selector.** "All time" or a year that has memories. Each year is loaded once per visit; while a new year loads, the previous one stays shown, faded.
* **Tiles.** Memories, cycles posted in, vibes and comments received, longest streak (with the current one), and the average time to first post.
* **Lists.** Top songs (with album art), top artists, moods, and **Vibes you received** (each vibe's emoji and name, with a bar in its colour), each with a bar and its count.
* **Charts.** Memories per month and by hour of the day, in Echo's purple. Each column shows its value on hover or keyboard focus, and the **Table** switch shows every chart as a table.
* **Sound Journey.** A card at the top, with the same record as the Feed banner, opens the yearly recap for the year shown, or for "All time" the latest year with memories. Before December 1 it only says when the recap unlocks, such as "December 1, 2027". See [Sound Journey](#-sound-journey).
* **States.** A loading placeholder, an error with **Try again**, and a short note for users with no memories yet.

---

# 🎶 Sound Journey

The Sound Journey is a yearly recap of a user's Echoes, shown full screen at `/recap/:year` as cards the user moves through. It is opened from the Feed banner or the card at the top of Profile's Stats tab, and is private like the statistics. The values come from [`GET /api/users/me/recap`](#get-apiusersmerecapyearyear); `src/utils/recap.js` decides which cards have something to show.

## When it is available

* Each year's Sound Journey unlocks on **December 1** (server time) and stays available in the Stats tab for good. Before that, the Stats card and `/recap/:year` say when it unlocks.
* Until December 31 it reads "so far"; from January 1 it covers the complete year. It is calculated when opened, so December's Echoes count.

## In the Feed

* From December 1 to January 31, users with memories that year see a banner at the top of the Feed with **Watch now**.
* Inside the banner, soft colour blobs drift around the gradient.
* The first time, its record spins and pulses on four beats, and each beat sends a stream of musical notes out of it at an angle to just above the banner's top edge, clear of the text, and then along that edge in a small wave, almost to the banner's far end. After that the record stays still. For now, the reveal plays again after every sign-in. With reduced motion, it only fades in and the colours stay still.
* The ✕ hides it. Hidden while it read "so far", it comes back once on January 1, as "Your complete 2026 Sound Journey".
* Whether the reveal was seen and the banner was hidden is remembered in the browser (localStorage, per user and year), so another browser or device shows the reveal again.

## Cards

In this order, each left out when it has nothing to show:

| Card | Shows | Left out when |
| --- | --- | --- |
| Intro | "Your 2026 Sound Journey", or "so far" until the year has ended | never |
| Your year in numbers | Memories, cycles posted in, and the year's longest streak | never |
| It started with | The song of the year's first memory, with its date and mood | the first memory has no song |
| Your top artist | The artist in the most memories, each credited artist counted on their own (so "KAROL G, Judeline" counts for both; well-known names with a comma, such as "Tyler, The Creator", are kept whole). Their photo from Spotify, or a cover of their song when there's none, shown whole with small corners, and **Open Spotify** with the Spotify logo, linking to them | no artist is in more than one memory |
| Your song of the year | The song in the most memories, with album art | no song is in more than one memory |
| How your year felt | Each month's most common mood, as twelve months | no memory has a mood |
| When you post | The part of the day with the most memories, and its share | never, with memories |
| Your most loved Echo | The memory with the most vibes (its "aura") as a large Polaroid print, like in the profile album: its photo (or album art), its caption or day handwritten on the bottom edge, and its top three vibes stuck on as stickers (with a count when more than one), which pop on one by one. Its photo, blurred, dimmed and tinted with the vibes' colours, fills the screen behind it. Then the vibe count and song on one line, and a link to it. Without motion everything simply appears | no memory that year has a vibe |
| The vibe your friends gave you most | That vibe's emoji and name, and how much of the year's vibes it was ("14 times: 40% of the vibes your Echoes got") | no memory that year has a vibe |
| Your soundtrack | How many Spotify songs the year has, four of their covers (or one), and **Save as a Spotify playlist** | no memory that year has a Spotify song |
| Closing | The latest song with its album art, a summary, **Watch again** and **Back to Profile** | never |

A year without memories shows "No memories in <year>" instead of cards, a year not released yet shows when it unlocks, and a path that isn't a year shows "That isn't a year".

## Moving through it

* **Tap** the right two-thirds of the screen to go forward and the left third to go back, or **swipe**, or use the **arrow keys**. Previous and next buttons at the bottom serve keyboard and screen-reader users. Cards never advance on a timer.
* A progress bar at the top shows one segment per card, and an "N of M" counter is announced to screen readers.
* **Escape**, the close button, and the browser's **Back** leave the recap: back to where it was opened from, or to `/profile?tab=stats` when it was opened directly. A reload starts again on the first card.
* Cards slide with framer-motion. When the user prefers reduced motion (an operating-system setting), they only fade.
* Every picture starts loading with the recap, so each is ready when its card appears.

## The top artist's photo

When the recap loads, the server asks Spotify for the top artist's photo with Echo's app credentials: from the latest Echo with their song, `GET /tracks/{id}` finds the artist, then `GET /artists/{id}` gives the photo and link. It's kept in server memory for six hours only (Spotify allows short-term caching of its content, not storing it), and if Spotify is slow (over four seconds) or fails, the card shows the song's cover instead.

## Saving it as a playlist

The soundtrack card's **Save as a Spotify playlist** creates a private playlist, "My 2026 on Echo", on the user's own Spotify, with the year's songs in the order they were shared (a song shared again keeps its first place). Songs typed by hand have no Spotify track, so they're left out, and the card only shows when the year has at least one Spotify song.

* Saving needs the `playlist-modify-private` scope. Echo always asks for it when connecting, whatever `SPOTIFY_USER_SCOPES` lists. Anyone who connected before it was added is asked once: the button becomes **Allow on Spotify**, which goes through Spotify's consent screen and comes back to the soundtrack card, where saving starts by itself.
* Once saved, the button becomes **Open your playlist**, and the link is remembered in the browser (`localStorage`, per user and year), so the playlist isn't made twice from the same browser.
* See [`POST /api/spotify/playlists/recap`](#post-apispotifyplaylistsrecap).

---

# 🎵 Spotify

All Spotify endpoints require an Echo login and act only on the authenticated user, identified by `req.user.id`.

Responses that contain Spotify tokens or OAuth URLs are sent with `Cache-Control: no-store`.

Spotify-specific errors include a machine-readable `code`:

```json
{
  "success": false,
  "code": "spotify_reauthorization_required",
  "message": "Connect your Spotify account to continue."
}
```

When Spotify is not configured on the server, **every** endpoint below returns:

**Response — `503 Service Unavailable`**

```json
{
  "success": false,
  "code": "spotify_not_configured",
  "message": "Spotify isn't set up on this Echo server."
}
```

### `GET /api/spotify/search?q=:query`

Searches Spotify tracks using Echo's app credentials. Returns up to 10 tracks.

**Authentication:** Required

**Response — `200 OK`**

```json
{
  "success": true,
  "data": [
    {
      "id": "3n3Ppam7vgaVa1iaRUc9Lp",
      "title": "Song title",
      "artist": "Artist 1, Artist 2",
      "albumArtUrl": "https://i.scdn.co/image/...",
      "spotifyUrl": "https://open.spotify.com/track/...",
      "previewUrl": null
    }
  ]
}
```

**Possible errors:**

* `400 Bad Request` — `q` is missing or longer than 100 characters.
* `429 Too Many Requests` — Spotify is rate-limiting requests.
* `502 Bad Gateway` — Spotify could not be reached or returned an error.
* `504 Gateway Timeout` — Spotify did not respond within 10 seconds.

---

### `POST /api/spotify/connect`

Starts connecting the user's Spotify account. Creates a one-time OAuth state and PKCE verifier and returns the Spotify authorization URL to redirect to.

**Authentication:** Required

**Response — `200 OK`**

```json
{
  "success": true,
  "data": {
    "authorizationUrl": "https://accounts.spotify.com/authorize?..."
  }
}
```

---

### `POST /api/spotify/callback`

Completes the connection after Spotify redirects back to Echo. The state must have been created by the same Echo user, be unused, and be less than 10 minutes old.

**Authentication:** Required

**Request:**

```json
{
  "code": "authorization-code-from-spotify",
  "state": "state-from-spotify"
}
```

**Response — `200 OK`**

```json
{
  "success": true,
  "data": {
    "accessToken": "short-lived-access-token",
    "expiresIn": 3600,
    "expiresAt": 1765000000000,
    "spotifyUserId": "spotify-account-id",
    "scope": "streaming user-read-email ..."
  }
}
```

The refresh token is stored encrypted and is never included in the response.

**Possible errors:**

* `400 Bad Request` — Missing or invalid code or state, or an expired, reused, or unknown state (`invalid_spotify_state`).
* `429 Too Many Requests` — Spotify is rate-limiting requests.
* `502 Bad Gateway` — The Spotify token exchange failed.
* `503 Service Unavailable` — The connection could not be saved.

---

### `GET /api/spotify/status`

Returns whether the user has a saved Spotify connection.

**Authentication:** Required

**Response — `200 OK`**

```json
{
  "success": true,
  "data": {
    "connected": true,
    "spotifyUserId": "spotify-account-id",
    "scope": "streaming user-read-email ..."
  }
}
```

---

### `GET /api/spotify/access-token`

Returns a short-lived Spotify access token for the Web Playback SDK. Tokens are cached on the server and refreshed automatically shortly before they expire.

**Authentication:** Required

**Response — `200 OK`**

```json
{
  "success": true,
  "data": {
    "accessToken": "short-lived-access-token",
    "expiresAt": 1765000000000,
    "expiresIn": 3540
  }
}
```

**Possible errors:**

* `401 Unauthorized` — `spotify_reauthorization_required`: there is no saved connection, Spotify revoked it, or the stored token can no longer be decrypted. The user must connect Spotify again.
* `409 Conflict` — `spotify_connection_changed`: the connection changed during the request. Try again.
* `429 Too Many Requests` — `spotify_rate_limited`, with a `Retry-After` header when Spotify provides one.
* `503 Service Unavailable` — `spotify_session_unavailable`: a temporary Spotify or database problem. The saved connection is kept.

---

### `DELETE /api/spotify/connection`

Disconnects Spotify by deleting the user's saved connection and cached access token. Safe to call more than once.

**Authentication:** Required

**Response — `200 OK`**

```json
{
  "success": true,
  "data": {
    "disconnected": true
  }
}
```

---

### `POST /api/spotify/playlists/recap`

Saves the signed-in user's Sound Journey for one year as a private playlist on their Spotify: the year's Spotify songs, in the order they were shared, each once. Uses the user's own connection and needs the `playlist-modify-private` scope. Spotify's 2026 endpoints are used first (`POST /me/playlists`, `POST /playlists/{id}/items`, 100 songs per request), falling back to the older ones for apps still on them.

**Authentication:** Required

**Body**

```json
{ "year": 2026 }
```

**Response — `201 Created`**

```json
{
  "success": true,
  "data": {
    "name": "My 2026 on Echo",
    "url": "https://open.spotify.com/playlist/...",
    "songCount": 42
  }
}
```

**Errors**

* `400 Bad Request` — `invalid_year`.
* `401 Unauthorized` — `spotify_reauthorization_required`: Spotify isn't connected, or the connection was revoked.
* `403 Forbidden` — `recap_not_ready` (before December 1 of that year); `spotify_scope_missing` (connected before Echo asked for playlists: connect again); `spotify_playlist_forbidden` (Spotify refused, for example a development-mode app this account isn't added to).
* `422 Unprocessable Entity` — `no_spotify_songs`: none of the year's memories has a Spotify song.
* `429 Too Many Requests` — `spotify_rate_limited`, with `Retry-After` when Spotify gives one.
* `502 Bad Gateway` — `spotify_playlist_failed`.

---

# 🔒 Authorization

## Memory Visibility

The backend decides which memories each user may see. The rules live in `server/src/services/memoryVisibility.js` and apply to every memory read, vibe, and comment:

| Memory                                         | Viewer has posted this cycle | Viewer has not posted |
| ---------------------------------------------- | ---------------------------- | --------------------- |
| The viewer's own memory, any cycle             | Visible                      | Visible               |
| A friend's memory, current cycle               | Visible                      | Locked preview        |
| A friend's memory, past cycle                  | Hidden                       | Hidden                |
| A non-friend's memory, any cycle               | Hidden                       | Hidden                |

* Friends are users with an accepted friendship. Pending requests don't share memories.
* Removing a friend hides that friend's memories from both users immediately.
* The current cycle is the server's current cycle; see [Echo Cycles](#-echo-cycles).
* Hidden memories are left out of lists and return `404 Not Found` everywhere, so their existence is not revealed.
* Locked memories appear only as a minimal preview (author, mood, created time). Liking or commenting on them returns `403 Forbidden` with `"code": "memory_locked"`.
* The frontend renders the `locked` flag it receives. `src/utils/memoryAccess.js` only controls UI behavior, such as whether the Edit button is shown.

## Ownership

Echo enforces ownership at the backend service layer for memory mutations.

For memory update and deletion:

```text
Authenticated User
        ↓
req.user.id
        ↓
Memory ownership check
        ↓
Allowed / Rejected
```

The frontend may hide or disable actions for non-owners, but these UI restrictions are not considered a security boundary.

The backend independently rejects unauthorized mutation requests.

### Owner

The memory owner can:

* Update their memory
* Delete their memory

### Non-owner

A different authenticated user cannot:

* Update the memory
* Delete the memory

The backend returns:

```text
403 Forbidden
```

If the memory is also hidden from them, the backend returns `404 Not Found` instead.

### Unauthenticated User

An unauthenticated user cannot read memories or comments, or perform memory mutations.

The backend returns:

```text
401 Unauthorized
```

---

# ⚠️ Error Handling

Echo uses consistent backend error responses:

```json
{
  "success": false,
  "message": "Error message"
}
```

Memory update and deletion follow safe failure behavior.

### Failed update

If an update fails:

* The MySQL memory remains unchanged.
* The Redux memory remains unchanged.
* The user remains on the edit page.
* The error is exposed to the frontend.

### Failed deletion

If a deletion fails:

* The MySQL memory remains unchanged.
* The Redux memory remains unchanged.
* The Cloudinary image remains intact.
* The user remains on the memory page.
* The error is exposed to the frontend.

This prevents local frontend state from becoming inconsistent with the backend.

**Note:** If the MySQL deletion succeeds but Cloudinary cleanup fails, the memory remains deleted, but its image may remain in Cloudinary as an orphaned file.

---

# 🚦 Loading States

Memory mutations provide frontend loading states to prevent duplicate operations.

During an update:

```text
Update request
      ↓
Loading state
      ↓
Backend response
      ↓
Success / Error
```

During deletion:

```text
Delete request
      ↓
Deleting state
      ↓
Backend response
      ↓
Success / Error
```

The delete UI disables the delete button while the operation is in progress.

Frontend handlers also guard against operations being triggered while the same operation is already running.

---

## HTTP Status Codes

| Status Code                 | Usage                                        |
| --------------------------- | -------------------------------------------- |
| `200 OK`                    | Successful request                           |
| `201 Created`               | Resource successfully created                |
| `400 Bad Request`           | Missing or invalid required request data     |
| `401 Unauthorized`          | Authentication is missing or invalid         |
| `403 Forbidden`             | Authenticated user does not have permission  |
| `404 Not Found`             | Requested resource does not exist            |
| `409 Conflict`              | Resource conflicts with existing unique data |
| `429 Too Many Requests`     | Spotify is rate-limiting requests            |
| `500 Internal Server Error` | Server or database error                     |
| `502 Bad Gateway`           | Spotify returned an error or was unreachable |
| `503 Service Unavailable`   | Spotify or the database is temporarily unavailable, or Spotify is not configured |
| `504 Gateway Timeout`       | Spotify did not respond in time              |

The API is designed to maintain consistent response and error formats as additional endpoints are introduced.

---

# ✨ Current Features

## Core Experience

* [x] React project setup
* [x] Initial design system
* [x] Landing page
* [x] Feed
* [x] User registration and login
* [x] JWT-based authentication
* [x] Protected API routes
* [x] Persistent user sessions
* [x] User profiles
* [x] Create memories
* [x] Read memories from backend
* [x] Update memories with backend persistence
* [x] Delete memories with backend persistence
* [x] Backend memory ownership enforcement
* [x] Song selection
* [x] Mood selection
* [x] Photo upload
* [x] Echo cycles
* [x] Server-owned cycle rotation
* [x] Echo cycle notifications and reminders
* [x] Echo streak tracking
* [x] Server-calculated streaks
* [x] Backend persistence
* [x] MySQL database
* [x] Redux-based application state
* [x] Backend loading and error handling
* [x] Safe backend-unavailable handling
* [x] Cloudinary image storage
* [x] Server-side image validation
* [x] Cloud image replacement and cleanup
* [x] Memory image URLs and public IDs persisted in MySQL
* [x] Profile photos with framing, editing and removal
* [x] Bio, signature song and favourite genres on profiles
* [x] Welcome steps after registering, each one skippable
* [x] Two photos in one tap (the back camera and a selfie), shown as a Polaroid before posting
* [x] Places on Echoes: off, the city or the neighborhood, chosen per Echo, never saving coordinates
* [x] The Today panel (computer) and Today strip (phone) on the Feed
* [x] The profile's Echoes as a Polaroid album

## Social Features

* [x] Vibes instead of likes: one per person per Echo, set, changed or removed in one tap
* [x] The vibe tray, and the viewer's own vibe and last-used vibe
* [x] Vibe selfies for the 8 regular vibes, from the tray or Edit Profile
* [x] Snap a reaction: a selfie taken right now, with one of 16 extra vibes
* [x] The vibe aura: Echoes glow with their friends' vibe colours
* [x] Persistent memory comments
* [x] Comment creation
* [x] Comment editing
* [x] Comment deletion
* [x] Comment ownership and authorization
* [x] Vibe and comment counts
* [x] Loading and error states for social interactions
* [x] Backend-enforced memory visibility and locked previews
* [x] Friends: requests, accept, decline, cancel, and remove
* [x] User search by name or username
* [x] Public profiles with friend status and friend count
* [x] Friends-only Feed
* [x] Personal music statistics on Profile
* [x] Yearly Sound Journey recap, released every December 1 with a Feed banner
* [x] Vibes in Stats and the Sound Journey: vibes received, the Echo with the biggest aura, and the vibe friends gave most
* [x] On This Day: one of your own Echoes from today's date, a year or a month ago, on the Feed
* [x] Notifications for friend requests, vibes, comments and friends' posts, with an unread badge
* [x] The vibe summary line on every Echo, with the full list and a tab per vibe
* [x] People you may know, on the Feed and the Friends page
* [ ] Social/OAuth authentication

## Spotify Integration

* [x] Spotify song search
* [x] Spotify account connection (OAuth 2.0 with PKCE)
* [x] Persistent, encrypted Spotify connections per Echo user
* [x] Automatic access-token refresh
* [x] In-browser playback with the Web Playback SDK
* [x] Play, pause, resume, seek, and track switching
* [x] Automatic Spotify reconnection after Echo login
* [x] Disconnect Spotify from Profile
* [x] Cross-tab session and connection syncing
* [x] Spotify session isolation between Echo accounts
* [x] Spotify's display rules: covers shown whole and sharp (never blurred or cropped), with 4 px corners (8 px on large screens), nothing drawn over them (the signature song's play button sits beside its cover), and the Spotify logo next to songs linking to them on Spotify (`SpotifyLink` in `src/components/spotify/`). Lists show the logo once: Stats' top songs, whose rows open each song on Spotify, and the song search ("Results from Spotify")

## Quality

* [x] Automated tests for authentication, Spotify sessions, and playback recovery
* [x] Automated tests for Echo cycles, streaks, and registration
* [x] Automated tests for statistics and the Sound Journey recap
* [x] Automated tests for notifications
* [x] Automated tests for profile details, profile photos, and vibes
* [x] Automated tests for place lookups and the place settings

---

# 🔮 Planned Features

* [ ] More advanced friend interactions (notifications were the first part)
* [ ] React Native mobile application

---

# 🎧 How It Works

The main experience:

1. Create an account or sign in, then add a photo, bio, genres and signature song in the welcome steps (or skip them)
2. Capture a moment
3. Choose the song that represents it
4. Select your current mood
5. Add a photo and personal thought
6. Add friends and share the moment with them through the Echo feed
7. Connect Spotify once and play the song behind any memory
8. React to friends' memories with vibes and comments, and see who gave each vibe
9. Get notified about friend requests, vibes, comments and friends' posts, and accept requests right from the notification
10. Edit or delete your own memories
11. See your music statistics in Profile's Stats tab
12. Every December, watch your yearly Sound Journey: your year in songs, moods and moments
13. Revisit memories through your personal soundtrack

---

# 📸 Screenshots

The people and Echoes shown are sample data.

### The Feed

Today's Echoes from you and your friends, with your streak and who has posted.

![The Feed, with a sunset Echo beside today's mood, song, streak and friends](docs/screenshots/feed.jpg)

### An Echo

The photo as an instant print, with its song, mood, vibes and comments.

![An Echo's page, with the print on the left and vibes and comments on the right](docs/screenshots/echo.jpg)

### Profile

Your signature song, favorite genres, streak and past Echoes.

![A profile, with a vinyl record, stats, signature song and a grid of prints](docs/screenshots/profile.jpg)

### On a phone

<img src="docs/screenshots/feed-mobile.jpg" alt="The Feed on a phone, with friends along the top and a tab bar below" width="300">

---

# 📌 Project Status

Echo is finished, as of December 2026. It was built using a structured workflow with GitHub Issues, feature-based development, and iterative improvements.

The application uses **React, Redux Toolkit, Node.js, Express, and MySQL**, with Cloudinary for cloud-based memory image storage and Spotify for song search and playback.

### Implemented Features

* User registration, login, and JWT authentication using HttpOnly cookies
* User profiles with a photo, bio, signature song and favourite genres, and welcome steps to set them up
* Server-owned Echo cycles, rotated by the server for every user at once
* Server-calculated streaks that clients can't set
* Database-assigned IDs for users and memories
* Complete memory CRUD with MySQL persistence
* Cloudinary image uploads, replacements, and deletion cleanup
* Backend-enforced memory ownership and authorization
* Backend-enforced memory visibility, with locked previews until the viewer posts
* Friends: requests, user search, public profiles, and a friends-only Feed
* Personal music statistics on Profile: top songs, artists and moods, streaks, and activity by month and hour
* A yearly *Sound Journey* recap: a full-screen sequence of cards about the user's year, released on December 1 and announced in the Feed
* Notifications: friend requests, acceptances, vibes, comments and friends' posts in the current cycle, with an unread badge, grouped vibes, days, and links to the right memory, comment, profile or Feed
* Places on Echoes, from a rounded position named by OpenStreetMap, at the city or neighborhood level
* The Today panel and strip on the Feed, two-photo capture, and a Polaroid album of each user's Echoes
* Vibes, comments, and interaction counts, with the vibe summary line and the full list of vibes
* Redux-based state management and loading/error handling
* Spotify song search, account connection, and in-browser playback
* Encrypted, persistent Spotify connections that are restored after login
* Automated tests for authentication, registration, Echo cycles, streaks, statistics, the Sound Journey recap, memory visibility, friendships, notifications, profiles, vibes, places, Spotify sessions, and playback

MySQL is the source of truth for persistent application data, while Redux manages frontend state. Uploaded images are stored in Cloudinary, with their URLs and public IDs saved in MySQL. Spotify refresh tokens are stored encrypted in MySQL, and access tokens are kept only in memory. Browser storage is limited to frontend-specific state and non-secret cross-tab signals.

### Not Built

Ideas that were considered but are not part of the finished project:

* More advanced friend interactions (notifications were the first part)
* React Native mobile application

---

# 👤 Author

Built by Lena Nasirov

Full-Stack / Frontend Developer
