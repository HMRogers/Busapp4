# ZIS Bus Tracker — Complete Project Documentation

**Version:** 1.0
**Last Updated:** May 2026
**Status:** Live — in user testing
**Maintained by:** ZIS IT Team

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [What the App Does](#2-what-the-app-does)
3. [Technology Stack](#3-technology-stack)
4. [Architecture Overview](#4-architecture-overview)
5. [Repository & Deployment](#5-repository--deployment)
6. [Making Changes](#6-making-changes)
7. [Bus Routes & Schedule Data](#7-bus-routes--schedule-data)
8. [Live Data (ZVV API)](#8-live-data-zvv-api)
9. [Service Windows](#9-service-windows)
10. [Known Limitations & Pending Items](#10-known-limitations--pending-items)
11. [Troubleshooting](#11-troubleshooting)
12. [Contacts & Accounts](#12-contacts--accounts)

---

## 1. Project Overview

The ZIS Bus Tracker is a Progressive Web App (PWA) built to help students and staff at Zürich International School track the arrival times of ZVV public buses on lines 184 and 185 during school commute hours.

**Important:** Lines 184 and 185 are **public ZVV bus services** operated by Zürich Verkehrsverbund. They are not ZIS-arranged transport. The app simply provides a convenient, school-focused interface for tracking these buses.

**Live URL:** https://busapp-murex.vercel.app
**GitHub Repository:** https://github.com/HMRogers/busapp
**Hosting:** Vercel (free Hobby plan)

---

## 2. What the App Does

### Core features

- **Personalised stop selection** — Student selects their usual boarding stop once; the app saves it to their device for all future visits
- **Morning view (07:00–10:00, Mon–Fri)** — Shows upcoming buses arriving at the student's boarding stop and their campus arrival time
- **Afternoon view (15:30–18:00, Mon–Fri)** — Shows buses departing from the campus stop and arriving at the student's destination stop
- **Auto-switching** — App detects current time and automatically shows the morning or afternoon view
- **Live delay data** — Fetches real-time delay and cancellation data from the Swiss Transport API every 30 seconds
- **Off-peak messaging** — Outside service windows, shows a friendly message with a link to zvv.ch for standard timetables
- **Info modal** — Tappable ⓘ icon explains what the app is and the ZVV/ZIS distinction
- **Both directions** — Covers students coming from Wollishofen (north) and from Adliswil (south)

### What the app does NOT do

- Does not show non-peak hour buses (students are directed to zvv.ch)
- Does not show Bus 162 (limited capacity, runs every 30 minutes — excluded by design)
- Does not require login or authentication (public app, public bus data)
- Does not store any personal data beyond the stop preference in the device's localStorage
- Does not send notifications (future consideration)

---

## 3. Technology Stack

| Component | Technology | Why |
|---|---|---|
| Framework | Next.js 14 (React) | Combines frontend and backend in one project; auto-deploys via Vercel |
| Language | JavaScript (JSX) | No TypeScript strict mode — keeps build simple and avoids type errors |
| Styling | Inline CSS with CSS variables | No build tools required; dark navy theme with ZIS brand colours |
| Live data | Swiss Transport API (transport.opendata.ch) | Free, no API key required, provides real-time ZVV departure data |
| Hosting | Vercel | Free tier, auto-deploys from GitHub, global CDN |
| Version control | GitHub (github.com/HMRogers/busapp) | Source of truth for all code changes |

---

## 4. Architecture Overview

```
┌─────────────────────────────────────────────────┐
│  STUDENT'S DEVICE (phone / laptop)              │
│                                                 │
│  React app (app/page.jsx)                       │
│    • Reads stop preference from localStorage    │
│    • Detects current time window                │
│    • Fetches /api/departures every 30 seconds   │
│    • Displays personalised countdowns           │
└──────────────────┬──────────────────────────────┘
                   │ GET /api/departures
                   ▼
┌─────────────────────────────────────────────────┐
│  VERCEL SERVER (Next.js backend)                │
│                                                 │
│  app/api/departures/route.js                    │
│    • Checks 25-second in-memory cache           │
│    • On cache miss: fetches both terminals      │
│      simultaneously from ZVV API               │
│    • Filters to lines 184 and 185 only          │
│    • Returns simplified JSON with delay data    │
└──────────────────┬──────────────────────────────┘
                   │
                   ▼
┌─────────────────────────────────────────────────┐
│  SWISS TRANSPORT API                            │
│  transport.opendata.ch/v1/stationboard          │
│                                                 │
│  Polled stops:                                  │
│    • Zürich, Bahnhof Wollishofen (DiDok 8502495)│
│    • Adliswil, Bahnhof                          │
│                                                 │
│  Returns: scheduled time, prognosis time,       │
│  delay in minutes, cancellation flag            │
└─────────────────────────────────────────────────┘
```

### Why a backend proxy?

The app does not call the ZVV API directly from the browser. The backend proxy (app/api/departures/route.js) exists for three reasons:

1. **Caching** — All students share one 25-second cached response. 200 students refreshing at the same time triggers one upstream fetch, not 200
2. **Rate limiting** — Free tier allows ~1000 requests/day. Caching keeps usage well under this limit
3. **CORS** — transport.opendata.ch does not allow direct browser requests from other domains

---

## 5. Repository & Deployment

### File structure

```
busapp/
├── app/
│   ├── api/
│   │   └── departures/
│   │       └── route.js        ← Backend: ZVV API proxy with caching
│   ├── layout.tsx              ← Page shell, PWA metadata, title
│   └── page.jsx                ← Main app: all schedule data + UI
├── public/
│   ├── manifest.json           ← PWA manifest (installable on home screens)
│   └── favicon.svg             ← ZIS logo approximation (replace with official asset)
├── package.json                ← Dependencies (Next.js, React)
├── next.config.js              ← Next.js config
├── tsconfig.json               ← TypeScript config (strict: false)
└── .gitignore
```

### Deployment pipeline

```
You edit a file locally
        ↓
git add . && git commit -m "description" && git push
        ↓
GitHub receives the push (github.com/HMRogers/busapp)
        ↓
Vercel detects the push automatically (~10 seconds)
        ↓
Vercel runs: npm install → npm run build → deploy
        ↓
Live at busapp-murex.vercel.app (~90 seconds total)
```

**No manual deployment steps are needed.** Every push to the `main` branch automatically triggers a new deployment.

### How to set up locally (for development)

Requirements: Node.js (https://nodejs.org, LTS version) and Git

```bash
git clone https://github.com/HMRogers/busapp.git
cd busapp
npm install
npm run dev
```

Open http://localhost:3000 in a browser.

---

## 6. Making Changes

### The two files you'll edit most

**1. `app/page.jsx`** — Everything the user sees and all schedule data
**2. `app/api/departures/route.js`** — The backend that fetches live ZVV data

All other files (layout.tsx, manifest.json, package.json) rarely need touching.

### Workflow for any change

1. Edit the file(s) locally (or via GitHub web editor)
2. Test locally with `npm run dev` if possible
3. Push to GitHub
4. Wait ~90 seconds for Vercel to rebuild
5. Verify the live URL

### Common changes

#### Adding a new bus departure time

In `app/page.jsx`, find the relevant array. For example, to add a new morning 184 southbound departure at 07:50:

```javascript
const MORNING_184_SOUTH = [
  [7, 4], [7, 18], [7, 34], [7, 48],
  [8, 4], [8, 18], [8, 34],
  [9, 4], [9, 34],
  // Add here:
  [7, 50],  // ← new 07:50 departure
].map(([h, m], i) => buildRoute(`184-s-am-${i}`, "184", "to-adliswil", h, m, TPL_184_SOUTH));
```

#### Changing a service window

In `app/page.jsx`, find the `SERVICE_WINDOWS` object:

```javascript
const SERVICE_WINDOWS = {
  morning: { start: 7*60, end: 10*60 },      // 07:00–10:00
  afternoon: { start: 15*60+30, end: 18*60 }, // 15:30–18:00
};
```

Change the numbers to the new window. Times are in minutes from midnight (e.g., 7*60 = 420 = 07:00).

#### Adding a new stop

In `app/page.jsx`, add the stop to `ALL_STOPS`:

```javascript
{ key: "NEW_STOP_KEY", name: "Full ZVV stop name", shortName: "Short name", region: "Zürich or Adliswil" },
```

Then add it to the relevant route template (`TPL_184_SOUTH`, `TPL_185_NORTH`, etc.) with the correct minute offset from the route's first stop.

#### Adding the Wednesday EXTRA service label for a new special bus

In `app/page.jsx`, create a route object with `isExtra: true` and `isDirect: true` (for non-stop):

```javascript
const MY_EXTRA_BUS = {
  id: "185-s-wed-0903-direct",
  line: "185",
  direction: "to-adliswil",
  days: [3], // Wednesday only (1=Mon, 2=Tue, 3=Wed, 4=Thu, 5=Fri)
  isExtra: true,
  isDirect: true,
  timeOfDay: "morning",
  originTerminal: "Zürich, Bahnhof Wollishofen",
  stops: [
    { stopKey: "WOLLISHOFEN_BHF", time: "09:03" },
    { stopKey: "DIETLIMOOS", time: "09:12", isCampus: true },
  ],
};
```

---

## 7. Bus Routes & Schedule Data

### Route overview

| Line | Direction | Campus Stop | Intermediate stops |
|---|---|---|---|
| 184 | Wollishofen → Adliswil | **Adliswil, Grüt** | Wollishofen/Staubstr, Renggerstrasse, Morgental, Butzenstrasse, Wollishoferplatz, Dangelstrasse, Sunnau |
| 184 | Adliswil → Wollishofen | **Adliswil, Grüt** | Krone, Tiefacker (then all Zürich stops) |
| 185 | Wollishofen → Adliswil | **Adliswil, Dietlimoos** | Same Zürich stops, then Sunnau, Asp, Ahornweg, Hofackerstrasse, Badstrasse, Grundstrasse |
| 185 | Adliswil → Wollishofen | **Adliswil, Dietlimoos** | Badstrasse, Hofackerstrasse, Ahornweg, Asp — **NOTE: does NOT serve Grundstrasse northbound** |

### Important directional quirk

**Grundstrasse is a southbound-only stop on Bus 185.**

Students at Grundstrasse can only board Bus 185 going toward Adliswil (to school in the morning). In the afternoon, northbound Bus 185 does not stop at Grundstrasse. This is confirmed by the official ZVV route timetable.

### Journey time templates

All times are offsets in minutes from the first stop of each route. Verified against the official ZVV journey planner app in May 2026.

**Bus 184 Southbound (Wollishofen → Adliswil):**
Wollishofen(0) → Staubstr(1) → Renggerstr(2) → Morgental(4) → Butzenstr(5) → Wollishoferplatz(6) → Dangelstr(8) → Sunnau(10) → **Grüt(11)** → Tiefacker(12) → Krone(13) → Adliswil Bhf(15)

**Bus 184 Northbound (Adliswil → Wollishofen):**
Adliswil Bhf(0) → Krone(1) → Tiefacker(2) → **Grüt(3)** → Sunnau(5) → Dangelstr(7) → Wollishoferplatz(8) → Butzenstr(9) → Morgental(10) → Renggerstr(11) → Staubstr(12) → Wollishofen(13)

**Bus 185 Southbound (Wollishofen → Adliswil):**
Wollishofen(0) → Staubstr(2) → Renggerstr(3) → Morgental(5) → Butzenstr(6) → Wollishoferplatz(7) → Dangelstr(8) → Sunnau(10) → **Dietlimoos(12)** → Asp(14) → Ahornweg(15) → Hofackerstr(16) → Badstrasse(17) → Grundstrasse(18) → Adliswil Bhf(21)

**Bus 185 Northbound (Adliswil → Wollishofen):**
Adliswil Bhf(0) → Badstrasse(3) → Hofackerstr(4) → Ahornweg(5) → Asp(7) → **Dietlimoos(9)** → Sunnau(11) → Dangelstr(13) → Wollishoferplatz(14) → Butzenstr(15) → Morgental(16) → Renggerstr(17) → Staubstr(18) → Wollishofen(20)

### Special Wednesday services

**EXTRA NON-STOP Bus 185 at 09:03 (Wednesday only)**
- Departs: Zürich, Bahnhof Wollishofen at 09:03
- Arrives: Adliswil, Dietlimoos at 09:12 (direct, no intermediate stops)
- This is an additional ZVV-arranged service, not in the standard timetable
- Runs alongside the regular 09:04 Bus 184

### Timetable (superseded)

> **The tables below are the 2026 timetable and no longer apply.** Since 14.12.2026 the app uses ZVV Fahrplan 2027; `app/page.jsx` is the source of truth — see the README section *Timetable data*.

### 2026 timetable (historical, Mon-Fri, valid Dec 2025 – Dec 2026)

**Morning departures from Wollishofen Bahnhof:**

| Bus 184 | Bus 185 |
|---|---|
| 07:04 | 07:03 |
| 07:18 | 07:19 |
| 07:34 | 07:33 |
| 07:48 | 07:49 |
| 08:04 | 08:03 |
| 08:18 | 08:19 |
| 08:34 | 08:49 |
| 09:04 | 09:03 (EXTRA NON-STOP, Wed only) |
| 09:34 | 09:19 |
| — | 09:49 |

**Morning departures from Adliswil Bahnhof:**

| Bus 184 | Bus 185 |
|---|---|
| 07:10 | 07:04 |
| 07:24 | 07:20 |
| 07:40 | 07:34 |
| 07:54 | 07:50 |
| 08:10 | 08:04 |
| 08:24 | 08:20 |
| 08:41 | 08:51 |
| 09:11 | 09:21 |
| 09:41 | 09:51 |

**Afternoon departures from Grüt (Bus 184):**

| → Adliswil Bhf | → Wollishofen |
|---|---|
| 15:44 | 15:44 |
| 16:15 | 16:14 |
| 16:29 | 16:29 |
| 16:45 | 16:44 |
| 16:59 | 16:59 |
| 17:15 | 17:14 |
| 17:29 | 17:29 |
| 17:45 | 17:44 |
| 17:59 | 17:59 |

**Afternoon departures from Dietlimoos (Bus 185):**

| → Adliswil Bhf | → Wollishofen |
|---|---|
| 15:59 | 15:59 |
| 16:15 | 16:29 |
| 16:30 | 16:43 |
| 16:45 | 16:59 |
| 17:00 | 17:13 |
| 17:15 | 17:29 |
| 17:30 | 17:43 |
| 17:45 | 17:59 |

---

## 8. Live Data (ZVV API)

### API used

**transport.opendata.ch** — Free Swiss public transport API. No API key required.

Documentation: https://transport.opendata.ch/docs.html

### How it works

Every 30 seconds, the app's backend queries:

```
https://transport.opendata.ch/v1/stationboard?station=Zürich, Bahnhof Wollishofen&limit=40&transportations[]=bus
https://transport.opendata.ch/v1/stationboard?station=Adliswil, Bahnhof&limit=40&transportations[]=bus
```

Both queries run in parallel. Results are filtered to lines 184 and 185 only, then returned to the frontend as clean JSON.

### Key DiDok stop IDs (verified May 2026)

| Stop | DiDok ID |
|---|---|
| Zürich, Bahnhof Wollishofen | **8502495** |
| Adliswil, Bahnhof | verify at transport.opendata.ch/v1/locations?query=Adliswil,%20Bahnhof |

### Response fields used

| Field | Description |
|---|---|
| `number` | Line number ("184" or "185") |
| `stop.departure` | Scheduled departure time (ISO 8601) |
| `stop.prognosis.departure` | Live predicted time (null if no real-time data yet) |
| `stop.prognosis.delay` | Delay in minutes as a **string** e.g. "3" (not a number) |
| `cancelled` | Boolean — true if bus is cancelled |

**Important:** The `delay` field returns as a string ("3") or null, not a number. The backend converts it with `parseInt()`.

### When live data appears

Live prognosis data typically appears 10–15 minutes before a bus departs. Before that window, the app shows "SCHEDULED" instead of "LIVE". This is normal ZVV API behaviour, not a bug.

### Rate limit

The free tier allows approximately 1000 requests per day per IP address. With 25-second backend caching and polling only two stops, the app uses approximately 315 requests per day on average — well within limits.

---

## 9. Service Windows

| Window | Days | Hours |
|---|---|---|
| Morning peak | Mon–Fri | 07:00–10:00 |
| Afternoon peak | Mon–Fri | 15:30–18:00 |
| Weekends | — | Off (shows off-peak message) |

The Wednesday morning window runs until 10:00 like all other days. The Wednesday-only EXTRA 09:03 service is included within this window.

### To change service windows

Edit `SERVICE_WINDOWS` in `app/page.jsx`:

```javascript
const SERVICE_WINDOWS = {
  morning: { start: 7*60, end: 10*60 },
  afternoon: { start: 15*60+30, end: 18*60 },
};
```

---

## 10. Known Limitations & Pending Items

### Pending (low priority)

| Item | Description |
|---|---|
| Official logo | Replace the SVG logo approximation in `app/page.jsx` with the official ZIS brand asset. Replace the `<svg>` block in the header with `<img src="/zis-logo.svg" />` and place the file in `/public/` |
| Custom domain | Point `bus.zis.ch` to the Vercel deployment. See Section 11 |
| PWA icons | Add proper 192×192 and 512×512 PNG icons to `/public/` for home screen installs. Update paths in `public/manifest.json` |
| Next.js version | Bump from 14.2.5 to a patched version. Edit `package.json` on GitHub and change `"next": "14.2.5"` to `"next": "14.2.33"` or latest |
| Northbound confirmed times | Northbound bus times are built from confirmed terminal departure times and verified journey templates. If ZVV confirms per-stop times officially, update the timing templates in `page.jsx` |
| Afternoon live data | The current API only polls Wollishofen and Adliswil terminals. If afternoon live delay data is needed for mid-route stops, additional polling may be required |

### Architectural limitations

| Item | Description |
|---|---|
| No push notifications | Apple restricts PWA notifications; would require a native app to implement |
| No offline schedule | Service worker not implemented. App requires internet connection for live data, but schedule data is bundled in the code |
| No user accounts | Stop preferences are saved per-device in localStorage. If a student changes phone or clears browser data, they re-select their stop |

---

## 11. Troubleshooting

### App shows "Outside peak hours" when it shouldn't

Check that the server time is correct. The app uses the user's **local device time** for window detection. If a student's phone clock is wrong, they'll see the wrong view.

### Live data not updating / always shows "SCHEDULED"

1. Check if the ZVV API is reachable: open `https://transport.opendata.ch/v1/stationboard?station=Zürich, Bahnhof Wollishofen&limit=5&transportations[]=bus` in a browser
2. If the API responds normally, check the Vercel function logs (Vercel dashboard → project → Functions tab)
3. Live data only appears 10–15 min before departure — "SCHEDULED" before that is expected behaviour

### Build fails on Vercel

1. Go to Vercel dashboard → project → Deployments tab
2. Click the failed deployment → Build Logs
3. Common cause: syntax error in `page.jsx` after an edit. Read the error, fix the line number it mentions, push again

### "Deployment Blocked" error on Vercel

This occurs when the git commit email doesn't match a verified email on the GitHub account. Fix:

1. Ensure `hrogers@zis.ch` is verified at https://github.com/settings/emails
2. Ensure "Keep my email addresses private" is OFF
3. Run `git push --force` to retrigger

### Student can't see their stop in the selector

Check that the stop exists in the `ALL_STOPS` array in `page.jsx`. If it's missing, add it with the correct ZVV stop name and the appropriate `region` value.

### Times look wrong compared to ZVV

1. First check if the bus has a live delay ("+X min" badge). If so, the displayed time is correct — it's the real-time adjusted arrival
2. If no delay and still wrong, the timing template may need updating. Verify the per-stop offsets against a live ZVV journey planner screenshot

---

## 12. Contacts & Accounts

| Account | Details |
|---|---|
| **GitHub** | github.com/HMRogers — repository owner |
| **Vercel** | Connected to GitHub account above — auto-deploys on push |
| **ZVV API** | No account needed — transport.opendata.ch is free and open |

### Transferring ownership

If the project needs to move to a different GitHub account:

1. Go to github.com/HMRogers/busapp → Settings → Danger Zone → Transfer ownership
2. Enter the new GitHub username
3. In Vercel, disconnect the old GitHub connection and reconnect the new repository

### Adding a team member to Vercel

Vercel's free Hobby plan does not support team members. Options:

1. Share the GitHub repository (Settings → Collaborators → Add people) — this allows others to push code and trigger deploys
2. Upgrade to Vercel Pro for full team access to the Vercel dashboard
3. Move to the school's own hosting (see below)

### Moving to school hosting

When ready to host at `bus.zis.ch`:

**Option A — Custom domain on Vercel (recommended):**
1. Vercel dashboard → project → Settings → Domains
2. Add `bus.zis.ch`
3. Vercel provides a CNAME record: `cname.vercel-dns.com`
4. Add that CNAME at the school's DNS provider
5. SSL certificate provisions automatically within minutes

**Option B — Self-hosted on school servers:**
The project requires Node.js 18+. To deploy:
```bash
npm install
npm run build
npm start
```
Or use Docker — Next.js has official Docker support.

---

*Documentation prepared by ZIS IT, May 2026.*
*For questions about this document, refer to the ZIS IT team.*
