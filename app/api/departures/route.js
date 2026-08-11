import { NextResponse } from "next/server";

/**
 * /api/departures
 * Live ZVV departures for lines 184 & 185 from both terminals.
 *
 * IMPORTANT: query by DiDok ID, not by name. ZVV's canonical name for
 * Wollishofen is "Zürich Wollishofen, Bahnhof" (not "Zürich, Bahnhof
 * Wollishofen"), and name lookups silently return zero results.
 * IDs are stable and unambiguous.
 *
 * Cached 25s. Returns `partial` when one terminal fails so the
 * frontend can distinguish degraded from fully offline.
 */

const CACHE_TTL_MS = 25_000;
const cache = new Map();
const ALLOWED_LINES = ["184", "185"];

// id: confirmed DiDok where known. query: fallback used to resolve the id
// at runtime if the id is missing or stops working (ZVV renames happen).
const TERMINALS = [
  { id: "8591062", query: "Zürich Wollishofen, Bahnhof", label: "Zürich, Bahnhof Wollishofen" },
  { id: null,      query: "Adliswil, Bahnhof",           label: "Adliswil, Bahnhof" },
];

// Resolved ids are memoised for the life of the server instance
const resolvedIds = new Map();

async function resolveId(terminal) {
  if (terminal.id) return terminal.id;
  if (resolvedIds.has(terminal.label)) return resolvedIds.get(terminal.label);

  const url = new URL("https://transport.opendata.ch/v1/locations");
  url.searchParams.set("query", terminal.query);
  url.searchParams.set("type", "station");

  const res = await fetch(url.toString(), {
    headers: { "User-Agent": "ZIS-SchoolBus/1.0", Accept: "application/json" },
    signal: AbortSignal.timeout(8_000),
  });
  if (!res.ok) throw new Error(`${terminal.label}: id lookup HTTP ${res.status}`);

  const json = await res.json();
  const id = json.stations?.find((st) => st.id)?.id;
  if (!id) throw new Error(`${terminal.label}: could not resolve stop id`);

  resolvedIds.set(terminal.label, id);
  return id;
}

async function fetchBoard(terminal) {
  const stopId = await resolveId(terminal);
  const url = new URL("https://transport.opendata.ch/v1/stationboard");
  url.searchParams.set("id", stopId);
  url.searchParams.set("limit", "40");
  url.searchParams.append("transportations[]", "bus");

  const res = await fetch(url.toString(), {
    headers: { "User-Agent": "ZIS-SchoolBus/1.0", Accept: "application/json" },
    signal: AbortSignal.timeout(8_000),
  });
  if (!res.ok) throw new Error(`${terminal.label}: HTTP ${res.status}`);

  const raw = await res.json();
  const board = raw.stationboard || [];
  if (board.length === 0) throw new Error(`${terminal.label}: empty stationboard`);

  return board
    .filter((d) => ALLOWED_LINES.includes(d.number))
    .map((d) => {
      const scheduled = d.stop?.departure || null;
      const prognosis = d.stop?.prognosis?.departure || null;
      const raw = d.stop?.prognosis?.delay;
      return {
        line: d.number,
        originStop: terminal.label,      // matches route.originTerminal
        destination: d.to || "",
        scheduledTime: scheduled,
        prognosisTime: prognosis,
        delayMinutes: raw === null || raw === undefined ? null : parseInt(String(raw), 10),
        hasLiveData: prognosis !== null,
        cancelled: !!d.cancelled || !!d.stop?.cancelled,
        platform: d.stop?.platform || null,
      };
    });
}

export async function GET() {
  const key = "both-terminals";
  const cached = cache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return NextResponse.json({ ...cached.data, source: "cached" });
  }

  const results = await Promise.allSettled(TERMINALS.map(fetchBoard));
  const departures = [];
  const errors = [];

  results.forEach((r, i) => {
    if (r.status === "fulfilled") departures.push(...r.value);
    else errors.push(`${TERMINALS[i].label}: ${r.reason?.message || r.reason}`);
  });

  // Every terminal failed — serve stale cache if we have it
  if (errors.length === TERMINALS.length) {
    if (cached) {
      return NextResponse.json({ ...cached.data, source: "stale", errors });
    }
    return NextResponse.json(
      { source: "error", errors, departures: [] },
      { status: 502 }
    );
  }

  const payload = {
    fetchedAt: new Date().toISOString(),
    departures,
    source: "live",
    ...(errors.length ? { partial: true, errors } : {}),
  };

  cache.set(key, { data: payload, expiresAt: Date.now() + CACHE_TTL_MS });
  return NextResponse.json(payload);
}
