import { NextResponse } from "next/server";

/**
 * /api/departures
 * Live ZVV departures for lines 184 & 185 from both terminals.
 *
 * WHY CANDIDATES: ZVV's canonical name for the Wollishofen terminal is
 * "Zürich Wollishofen, Bahnhof" — NOT "Zürich, Bahnhof Wollishofen".
 * Querying the wrong variant returns an empty stationboard with HTTP 200,
 * so the failure is silent. Each terminal therefore has a list of
 * candidates (DiDok id first, then name variants); we use the first that
 * returns actual departures, and remember it for subsequent requests.
 *
 * The response always reports which candidate worked, so problems are
 * visible from the endpoint itself rather than needing code changes.
 */

const CACHE_TTL_MS = 25_000;
const ALLOWED_LINES = ["184", "185"];

const cache = new Map();
const workingCandidate = new Map(); // label -> candidate that last worked

const TERMINALS = [
  {
    // CONFIRMED via /v1/locations?query=Wollishofen (Aug 2026).
    // 8502495 is the BUS terminal. Do not confuse with:
    //   8503009 Zürich Wollishofen (train) · 8591081 Bahnhof/Staubst (tram)
    //   8591080 Wollishofen/Werft (bus)    · 8503681 Wollishofen (See) (ship)
    // NB the canonical name is "Zürich Wollishofen, Bahnhof" — no comma
    // after Zürich. "Zürich, Bahnhof Wollishofen" matches nothing and
    // returns an empty board with HTTP 200.
    label: "Zürich, Bahnhof Wollishofen",
    candidates: [
      { type: "id",   value: "8502495" },
      { type: "name", value: "Zürich Wollishofen, Bahnhof" },
    ],
  },
  {
    // CONFIRMED via /v1/locations?query=Adliswil (Aug 2026).
    // 8590464 is the bus stop; 8503096 is the SZU railway station — not this.
    label: "Adliswil, Bahnhof",
    candidates: [
      { type: "id",   value: "8590464" },
      { type: "name", value: "Adliswil, Bahnhof" },
    ],
  },
];

function buildUrl(candidate, at) {
  const url = new URL("https://transport.opendata.ch/v1/stationboard");
  url.searchParams.set(candidate.type === "id" ? "id" : "station", candidate.value);
  url.searchParams.set("limit", "40");
  if (at) url.searchParams.set("datetime", at);
  url.searchParams.append("transportations[]", "bus");
  return url.toString();
}

function normalise(board, label) {
  return board
    .filter((d) => ALLOWED_LINES.includes(d.number))
    .map((d) => {
      const scheduled = d.stop?.departure || null;
      const prognosis = d.stop?.prognosis?.departure || null;
      const rawDelay = d.stop?.prognosis?.delay;
      return {
        line: d.number,
        originStop: label,            // must match route.originTerminal in page.jsx
        destination: d.to || "",
        scheduledTime: scheduled,
        prognosisTime: prognosis,
        delayMinutes:
          rawDelay === null || rawDelay === undefined
            ? null
            : parseInt(String(rawDelay), 10),
        hasLiveData: prognosis !== null,
        cancelled: !!d.cancelled || !!d.stop?.cancelled,
        platform: d.stop?.platform || null,
      };
    });
}

async function tryCandidate(candidate, label, at) {
  const res = await fetch(buildUrl(candidate, at), {
    headers: { "User-Agent": "ZIS-SchoolBus/1.0", Accept: "application/json" },
    signal: AbortSignal.timeout(8_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  const board = json.stationboard || [];
  if (board.length === 0) throw new Error("empty stationboard");
  return normalise(board, label);
}

async function fetchTerminal(terminal, at) {
  // Put the last known-good candidate first
  const known = workingCandidate.get(terminal.label);
  const ordered = known
    ? [known, ...terminal.candidates.filter((c) => c.value !== known.value)]
    : terminal.candidates;

  const attempts = [];
  for (const candidate of ordered) {
    try {
      const departures = await tryCandidate(candidate, terminal.label, at);
      workingCandidate.set(terminal.label, candidate);
      return {
        label: terminal.label,
        departures,
        usedCandidate: `${candidate.type}:${candidate.value}`,
        attempts,
      };
    } catch (e) {
      attempts.push(`${candidate.type}:${candidate.value} -> ${e.message}`);
    }
  }
  const err = new Error(`all candidates failed`);
  err.attempts = attempts;
  err.label = terminal.label;
  throw err;
}

export async function GET(request) {
  const params = new URL(request.url).searchParams;
  const debug = params.get("debug") === "1";
  // ?at=YYYY-MM-DD HH:MM — timetable lookup from a given time (for checking the
  // stored schedule against ZVV). Uncached; never affects the live cache.
  const atRaw = params.get("at");
  const at = atRaw && /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}$/.test(atRaw) ? atRaw.replace("T", " ") : null;
  const key = "both-terminals";

  const cached = cache.get(key);
  if (cached && cached.expiresAt > Date.now() && !debug && !at) {
    return NextResponse.json({ ...cached.data, source: "cached" });
  }

  const results = await Promise.allSettled(TERMINALS.map((t) => fetchTerminal(t, at)));

  const departures = [];
  const resolvedBy = {};
  const errors = [];

  results.forEach((r, i) => {
    if (r.status === "fulfilled") {
      departures.push(...r.value.departures);
      resolvedBy[r.value.label] = r.value.usedCandidate;
    } else {
      const reason = r.reason;
      errors.push({
        terminal: reason?.label || TERMINALS[i].label,
        attempts: reason?.attempts || [String(reason)],
      });
    }
  });

  if (departures.length === 0) {
    if (cached) return NextResponse.json({ ...cached.data, source: "stale", errors });
    return NextResponse.json({ source: "error", errors, departures: [] }, { status: 502 });
  }

  const payload = {
    fetchedAt: new Date().toISOString(),
    departures,
    source: "live",
    resolvedBy,
    terminalsOk: Object.keys(resolvedBy).length,
    terminalsTotal: TERMINALS.length,
    ...(errors.length ? { partial: true, errors } : {}),
  };

  if (at) return NextResponse.json({ ...payload, source: "timetable", at });
  cache.set(key, { data: payload, expiresAt: Date.now() + CACHE_TTL_MS });
  return NextResponse.json(payload);
}
