# ZIS Bus

Live departure tracker for ZVV bus lines 184 and 185 at Zurich International School.

Lines 184 and 185 are **public ZVV services** operated by Zürich Verkehrsverbund — not ZIS-arranged transport. This app provides a school-focused view of the routes students use to reach campus.

## Quick facts

| | |
|---|---|
| Framework | Next.js 14 (App Router) |
| Hosting | Vercel — auto-deploys on push to `main` |
| Live data | `transport.opendata.ch` — free, no API key |
| Service window | Mon–Fri, 07:00–19:00 |
| Campus stops | Grüt (line 184), Dietlimoos (line 185) |
| Auth | None — public app, public bus data |

## Run locally

```bash
npm install
npm run dev
```

Open <http://localhost:3000>.

## Deploy

Push to `main`. Vercel rebuilds automatically (~90 seconds). No manual steps.

## Project structure

```
app/
  api/departures/route.js   Backend proxy to the ZVV API (25s cache)
  layout.tsx                Page shell, PWA metadata
  page.jsx                  All UI + the full timetable data
public/
  manifest.json             PWA manifest
  favicon.svg               ZIS mark
```

Only two files need routine maintenance: `page.jsx` (timetables and UI) and `route.js` (live data).

## Timetable data

Current data: **ZVV Fahrplan 2027** (valid 13.12.2026 – 11.12.2027).

Every route is anchored on **Zürich, Wollishoferplatz**: the arrays in `page.jsx`
hold Mon–Fri departure times *at Wollishoferplatz*, and each journey template
(`TPL_*`) holds per-stop offsets in minutes relative to it (negative = earlier stop).

- Stops from Wollishoferplatz onwards: verified from zvv.ch 2027.
- Stops before Wollishoferplatz (Wollishofen→Butzenstrasse southbound;
  Adliswil→Dangelstrasse northbound, incl. northbound campus times): spacing
  carried over from 2026, ±1 min.
- Terminal departures (Bahnhof Wollishofen, Adliswil Bahnhof): every trip matches
  ZVV exactly. Peak-hour trips whose run time differs carry a per-trip
  `originOffset` (the `ORIGIN_*` tables); intermediate stops are spread
  proportionally. To re-check, call `/api/departures?at=YYYY-MM-DD HH:MM`.

Arrays: `ALL_184_SOUTH`, `ALL_184_NORTH`, `ALL_185_SOUTH`, `ALL_185_NORTH`,
`WED_EXTRA_185`. Route variants: `TPL_*_STAUB` (short runs ending at Staubstrasse),
`days` (e.g. Wednesday-only), `notOn` (school-holiday date ranges, `SCHOOL_HOLIDAYS_2027`).

**Each December (Fahrplanwechsel):** on zvv.ch open lines 184 and 185 at
Wollishoferplatz in both directions, copy the Mon–Fri times and the route-diagram
offsets into the arrays and templates, and update the holiday ranges from the footnotes.

### Directional quirks

- **Grundstrasse** is served by line 185 southbound only
- **Moos** is served by line 185 northbound only
- **Wollishofen/Staubstrasse** northbound is served only by 184 "route 2" trips and 185 short runs

## Live data

`/api/departures` polls both terminal stops in parallel and caches for 25 seconds, so all
users share one upstream request. Stops are queried by **DiDok ID**, not name — ZVV's
canonical name for Wollishofen is "Zürich Wollishofen, Bahnhof" and name lookups fail
silently. Unknown IDs are resolved at runtime and memoised.

Delay data appears roughly 10–15 minutes before a bus departs. Before that the app shows
`SCHEDULED` and falls back to the printed timetable — this is normal.

Rate limit on the free tier is ~1000 requests/day; current usage is around 315.

### Health check

```
https://<your-deployment>/api/departures
```

A healthy response contains `"source":"live"` and departures from **both**
`"Zürich, Bahnhof Wollishofen"` and `"Adliswil, Bahnhof"`. If one terminal fails the
response includes `"partial":true` and an `errors` array naming the cause.

## Known limitations

- Journey times are the published schedule; ZVV pads some segments by a minute in peak
  traffic. Live data corrects this once a bus is being tracked.
- No push notifications (iOS restricts these for web apps).
- No offline support — schedule data is bundled, but live data needs a connection.
- Stop preference is stored per-device in `localStorage`; clearing browser data resets it.
