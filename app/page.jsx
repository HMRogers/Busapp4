"use client";

import { useState, useEffect, useMemo } from "react";
import { track } from "@vercel/analytics";

/*
 * ============================================================
 *  ZIS BUS TRACKER — Public ZVV Lines 184 & 185
 *  Wollishofen ↔ Adliswil | Service window Mon–Fri 07:00–19:00
 * ============================================================
 *  Timetable: ZVV Fahrplan 2027 (13.12.2026 – 11.12.2027).
 *  See the 2027 TIMETABLE block below for what is verified.
 *
 *  Directional quirks (2027):
 *   - Moos: 185 northbound only
 *   - Grundstrasse: 185 southbound only
 *   - Staubstrasse northbound: only on 184 "route 2" and 185 short runs
 *
 *  Special: Wed 09:02 EXTRA Bus 185 (school term) → Dietlimoos
 * ============================================================
 */

const COLORS = { 184: "#4FA8E0", 185: "#FF6B6B" };

const ALL_STOPS = [
  { key: "WOLLISHOFEN_BHF",    name: "Zürich, Bahnhof Wollishofen",         shortName: "Bhf. Wollishofen",       region: "Zürich" },
  { key: "WOLLISHOFEN_STAUBSTR", name: "Zürich, Bhf. Wollishofen/Staubstr.", shortName: "Wollishofen/Staubstr.", region: "Zürich" },
  { key: "RENGGERSTRASSE",     name: "Zürich, Renggerstrasse",               shortName: "Renggerstrasse",         region: "Zürich" },
  { key: "MORGENTAL",          name: "Zürich, Morgental",                    shortName: "Morgental",              region: "Zürich" },
  { key: "BUTZENSTRASSE",      name: "Zürich, Butzenstrasse",                shortName: "Butzenstrasse",          region: "Zürich" },
  { key: "WOLLISHOFERPLATZ",   name: "Zürich, Wollishoferplatz",             shortName: "Wollishoferplatz",       region: "Zürich" },
  { key: "DANGELSTRASSE",      name: "Zürich, Dangelstrasse",                shortName: "Dangelstrasse",          region: "Zürich" },
  { key: "SUNNAU",             name: "Adliswil, Sunnau",                     shortName: "Sunnau",                 region: "Adliswil" },
  { key: "GRUT",               name: "Adliswil, Grüt",                       shortName: "Grüt",                   region: "Adliswil", isCampus184: true },
  { key: "DIETLIMOOS",         name: "Adliswil, Dietlimoos",                 shortName: "Dietlimoos",             region: "Adliswil", isCampus185: true },
  { key: "MOOS",               name: "Adliswil, Moos",                       shortName: "Moos",                   region: "Adliswil" },
  { key: "TIEFACKER",          name: "Adliswil, Tiefacker",                  shortName: "Tiefacker",              region: "Adliswil" },
  { key: "KRONE",              name: "Adliswil, Krone",                      shortName: "Krone",                  region: "Adliswil" },
  { key: "KILCHBERG_ASP",      name: "Kilchberg ZH, Asp",                    shortName: "Asp",                    region: "Adliswil" },
  { key: "AHORNWEG",           name: "Adliswil, Ahornweg",                   shortName: "Ahornweg",               region: "Adliswil" },
  { key: "HOFACKERSTRASSE",    name: "Adliswil, Hofackerstrasse",            shortName: "Hofackerstrasse",        region: "Adliswil" },
  { key: "BADSTRASSE",         name: "Adliswil, Badstrasse",                 shortName: "Badstrasse",             region: "Adliswil" },
  { key: "GRUNDSTRASSE",       name: "Adliswil, Grundstrasse",               shortName: "Grundstrasse",           region: "Adliswil" },
  { key: "ADLISWIL_BHF",       name: "Adliswil, Bahnhof",                   shortName: "Bhf. Adliswil",          region: "Adliswil" },
];

// ─────────────────────────────────────────────────────────────
//  2027 TIMETABLE (Fahrplan 2027, valid 13.12.2026 – 11.12.2027)
//
//  Every route is ANCHORED on Zürich, Wollishoferplatz — the stop
//  whose 2027 Mon–Fri timetable was taken from zvv.ch in both
//  directions for both lines. Template offsets are minutes
//  relative to Wollishoferplatz (negative = earlier stop).
//
//  VERIFIED from zvv.ch 2027 (Wollishoferplatz route diagrams):
//    every stop from Wollishoferplatz onwards, in all 4 directions,
//    including both campus stops on the southbound runs.
//  CARRIED OVER from 2026 (verify against terminal timetables):
//    stops BEFORE Wollishoferplatz — i.e. Wollishofen→Butzenstrasse
//    southbound, and Adliswil→Dangelstrasse northbound (this
//    includes the northbound campus times at Grüt / Dietlimoos).
//    Expected accuracy ±1 min; live data matches within ±2 min.
//  TERMINAL departures cross-checked against the ZVV stationboards
//  for Tue 15.12.2026 (06:45–19:30): all four routes match, using the
//  per-trip peak-hour corrections in ORIGIN_* below.
// ─────────────────────────────────────────────────────────────

// Bus 184 → Adliswil
const TPL_184_SOUTH = [
  { stopKey: "WOLLISHOFEN_BHF",      offset: -6 },  // 2026
  { stopKey: "WOLLISHOFEN_STAUBSTR", offset: -5 },  // 2026
  { stopKey: "RENGGERSTRASSE",       offset: -4 },  // 2026
  { stopKey: "MORGENTAL",            offset: -2 },  // 2026
  { stopKey: "BUTZENSTRASSE",        offset: -1 },  // 2026
  { stopKey: "WOLLISHOFERPLATZ",     offset: 0 },
  { stopKey: "DANGELSTRASSE",        offset: 1 },
  { stopKey: "SUNNAU",               offset: 3 },
  { stopKey: "GRUT",                 offset: 4, isCampus: true },
  { stopKey: "TIEFACKER",            offset: 5 },
  { stopKey: "KRONE",                offset: 6 },
  { stopKey: "ADLISWIL_BHF",         offset: 8 },
];

// Bus 184 → Wollishofen. Route 1 ends at Bahnhof Wollishofen and
// does NOT serve Staubstrasse in 2027.
const TPL_184_NORTH = [
  // Adliswil −8 VERIFIED against live ZVV feed 14.12.2026 (dep :11/:41 → Wollishoferplatz :19/:49).
  // Stops between keep their 2026 spacing from Adliswil (Krone +1, Tiefacker +2, Grüt +3).
  { stopKey: "ADLISWIL_BHF",         offset: -8 },
  { stopKey: "KRONE",                offset: -7 },  // 2026 spacing
  { stopKey: "TIEFACKER",            offset: -6 },  // 2026 spacing
  { stopKey: "GRUT",                 offset: -5, isCampus: true },  // 2026 spacing
  { stopKey: "SUNNAU",               offset: -3 },  // 2026 spacing
  { stopKey: "DANGELSTRASSE",        offset: -1 },  // 2026
  { stopKey: "WOLLISHOFERPLATZ",     offset: 0 },
  { stopKey: "BUTZENSTRASSE",        offset: 1 },
  { stopKey: "MORGENTAL",            offset: 2 },
  { stopKey: "RENGGERSTRASSE",       offset: 3 },
  { stopKey: "WOLLISHOFEN_BHF",      offset: 4 },
];
// Route 2: from Renggerstrasse to Staubstrasse instead of the Bahnhof
const TPL_184_NORTH_STAUB = [
  ...TPL_184_NORTH.filter(s => s.stopKey !== "WOLLISHOFEN_BHF"),
  { stopKey: "WOLLISHOFEN_STAUBSTR", offset: 3 },
];

// Bus 185 → Adliswil via Asp
const TPL_185_SOUTH = [
  { stopKey: "WOLLISHOFEN_BHF",      offset: -6 },  // 2026
  { stopKey: "WOLLISHOFEN_STAUBSTR", offset: -4 },  // 2026
  { stopKey: "RENGGERSTRASSE",       offset: -3 },  // 2026
  { stopKey: "MORGENTAL",            offset: -2 },  // 2026
  { stopKey: "BUTZENSTRASSE",        offset: -1 },  // 2026
  { stopKey: "WOLLISHOFERPLATZ",     offset: 0 },
  { stopKey: "DANGELSTRASSE",        offset: 1 },
  { stopKey: "SUNNAU",               offset: 3 },
  { stopKey: "DIETLIMOOS",           offset: 4, isCampus: true },
  { stopKey: "KILCHBERG_ASP",        offset: 6 },
  { stopKey: "AHORNWEG",             offset: 7 },
  { stopKey: "HOFACKERSTRASSE",      offset: 8 },
  { stopKey: "BADSTRASSE",           offset: 10 },
  { stopKey: "GRUNDSTRASSE",         offset: 11 },
  { stopKey: "ADLISWIL_BHF",         offset: 13 },
];

// Bus 185 → Wollishofen via Asp. Serves Moos; NOT Grundstrasse,
// NOT Staubstrasse (except the short runs below).
const TPL_185_NORTH = [
  { stopKey: "ADLISWIL_BHF",         offset: -13 }, // 2026
  { stopKey: "BADSTRASSE",           offset: -10 }, // 2026
  { stopKey: "HOFACKERSTRASSE",      offset: -9 },  // 2026
  { stopKey: "AHORNWEG",             offset: -8 },  // 2026
  { stopKey: "KILCHBERG_ASP",        offset: -7 },  // 2026
  { stopKey: "DIETLIMOOS",           offset: -5, isCampus: true },  // 2026
  { stopKey: "MOOS",                 offset: -4 },  // 2026
  { stopKey: "SUNNAU",               offset: -3 },  // 2026
  { stopKey: "DANGELSTRASSE",        offset: -1 },  // 2026
  { stopKey: "WOLLISHOFERPLATZ",     offset: 0 },
  { stopKey: "BUTZENSTRASSE",        offset: 0 },
  { stopKey: "MORGENTAL",            offset: 1 },
  { stopKey: "RENGGERSTRASSE",       offset: 3 },
  { stopKey: "WOLLISHOFEN_BHF",      offset: 4 },
];
// Footnote a: "runs from Renggerstrasse onwards to Wollishofen, Bhf/Staubst"
const TPL_185_NORTH_STAUB = [
  ...TPL_185_NORTH.filter(s => s.stopKey !== "WOLLISHOFEN_BHF"),
  { stopKey: "WOLLISHOFEN_STAUBSTR", offset: 4 },
];
// The school-day 16:02 trip (formerly the 15:57 extra from Dietlimoos)
// is treated as starting at Dietlimoos until its origin is confirmed.
const TPL_185_NORTH_FROM_CAMPUS = TPL_185_NORTH.filter(
  s => TPL_185_NORTH.findIndex(x => x.isCampus) <= TPL_185_NORTH.indexOf(s)
);

// School holidays on which footnote-b trips don't run (185 northbound 16:02)
const SCHOOL_HOLIDAYS_2027 = [
  ["2026-12-21", "2027-01-08"], ["2027-02-15", "2027-02-22"],
  ["2027-03-04", "2027-03-05"], ["2027-03-12", "2027-03-12"],
  ["2027-03-30", "2027-04-09"], ["2027-05-07", "2027-05-07"],
  ["2027-06-18", "2027-07-30"],
];

// opts.originOffset: the trip's actual terminal departure relative to
// Wollishoferplatz (from ZVV). Upstream stops are spread proportionally
// between the terminal and Wollishoferplatz; downstream stops are unchanged.
function buildRoute(id, line, direction, anchorHour, anchorMin, template, opts = {}) {
  const anchor = anchorHour * 60 + anchorMin;
  const o0 = template[0].offset;
  const scale = opts.originOffset != null && o0 < 0 ? opts.originOffset / o0 : 1;
  const adj = (off) => (off < 0 ? Math.round(off * scale) : off);
  const t = (off) => {
    const total = anchor + off;
    return `${String(Math.floor(total / 60)).padStart(2,"0")}:${String(total % 60).padStart(2,"0")}`;
  };
  return {
    id, line, direction,
    days: opts.days || [1,2,3,4,5],
    notOn: opts.notOn || null,
    isExtra: opts.isExtra || false,
    isDirect: opts.isDirect || false,
    originTerminal: opts.originTerminal !== undefined
      ? opts.originTerminal
      : direction === "to-adliswil" ? "Zürich, Bahnhof Wollishofen" : "Adliswil, Bahnhof",
    stops: template.map(s => ({ stopKey: s.stopKey, time: t(adj(s.offset)), isCampus: s.isCampus })),
  };
}

// Times are Mon–Fri departures at Zürich, Wollishoferplatz (zvv.ch, Fahrplan 2027).
const hm = (h, mins) => mins.map(m => [h, m]);
const key = (h, m) => `${String(h).padStart(2,"0")}:${String(m).padStart(2,"0")}`;

// Peak-hour trips whose terminal departure differs from the template.
// Keyed by Wollishoferplatz time → terminal offset (minutes). Taken from
// the ZVV stationboards at Bahnhof Wollishofen / Adliswil Bahnhof for
// Tue 15.12.2026; every terminal time 06:45–19:30 now matches ZVV.
const ORIGIN_184_SOUTH = { // template −6
  "07:09": -5, "07:39": -5, "08:09": -5,
  "16:24": -7, "16:54": -7, "17:24": -7, "17:54": -7, "18:24": -7,
};
const ORIGIN_185_SOUTH = { // template −6
  "06:54": -5, "07:24": -5, "07:54": -5, "08:24": -5,
  "16:09": -7, "16:39": -7, "17:09": -7, "17:39": -7, "18:09": -7,
};
const ORIGIN_184_NORTH = { // template −8
  "07:03": -9, "07:19": -9, "07:33": -9, "07:49": -9, "08:03": -9, "08:19": -9, "08:33": -9,
};
const ORIGIN_185_NORTH = { // template −13
  "07:04": -14, "07:18": -14, "07:34": -14, "07:48": -14, "08:04": -14, "08:18": -14, "08:34": -14,
};
const oo = (table, h, m, extra = {}) => ({ originOffset: table[key(h, m)], ...extra });

const ALL_184_SOUTH = [
  ...hm(6,[39,54]),
  ...hm(7,[9,24,39,54]), ...hm(8,[9,24,40]),
  ...hm(9,[9,39]), ...hm(10,[9,39]), ...hm(11,[9,39]), ...hm(12,[9,39]),
  ...hm(13,[9,39]), ...hm(14,[9,39]), ...hm(15,[9,39,53]),
  ...hm(16,[9,24,39,54]), ...hm(17,[9,24,39,54]),
  ...hm(18,[9,24,39,53]), ...hm(19,[9,23]),
].map(([h,m],i) => buildRoute(`184-s-${i}`,"184","to-adliswil",h,m,TPL_184_SOUTH,oo(ORIGIN_184_SOUTH,h,m)));

// a = route 2 (to Staubstrasse); b = route 2 except Wednesdays (route 1 on Wed)
const ALL_184_NORTH = [
  ...[
    ...hm(6,[49]),
    ...hm(7,[3,19,33,49]), ...hm(8,[3,19]),
    ...hm(9,[19,49]), ...hm(10,[19,49]), ...hm(11,[19,49]), ...hm(12,[19,49]),
    ...hm(13,[49]), ...hm(14,[19,49]), ...hm(15,[19,49]),
    ...hm(16,[19,33,49]), ...hm(17,[3,19,33,49]),
    ...hm(18,[3,19,33,49]), ...hm(19,[3,19,33]),
  ].map(([h,m],i) => buildRoute(`184-n-${i}`,"184","to-wollishofen",h,m,TPL_184_NORTH,oo(ORIGIN_184_NORTH,h,m))),
  ...[[8,33],[9,3],[13,19]].map(([h,m],i) =>
    buildRoute(`184-n-a${i}`,"184","to-wollishofen",h,m,TPL_184_NORTH_STAUB,oo(ORIGIN_184_NORTH,h,m))),
  buildRoute("184-n-0849-b","184","to-wollishofen",8,49,TPL_184_NORTH_STAUB,{ days:[1,2,4,5] }),
  buildRoute("184-n-0849-wed","184","to-wollishofen",8,49,TPL_184_NORTH,{ days:[3] }),
];

const ALL_185_SOUTH = [
  ...hm(6,[39,54]),
  ...hm(7,[9,24,39,54]), ...hm(8,[9,24,39,54]),
  ...hm(9,[24,54]), ...hm(10,[24,54]), ...hm(11,[24,54]), ...hm(12,[24,54]),
  ...hm(13,[24,54]), ...hm(14,[24,54]), ...hm(15,[24,54]),
  ...hm(16,[9,24,39,54]), ...hm(17,[9,24,39,54]),
  ...hm(18,[9,24,38,54]), ...hm(19,[8,24]),
].map(([h,m],i) => buildRoute(`185-s-${i}`,"185","to-adliswil",h,m,TPL_185_SOUTH,oo(ORIGIN_185_SOUTH,h,m)));

// a = Renggerstrasse → Staubstrasse; b = school days only, from Dietlimoos
const ALL_185_NORTH = [
  ...[
    ...hm(7,[4,18,34,48]), ...hm(8,[4,18,34,50]),
    ...hm(9,[4,34]), ...hm(10,[4]), ...hm(11,[4]), ...hm(12,[4,34]),
    ...hm(13,[4,34]), ...hm(14,[4,34]), ...hm(15,[4,34]),
    ...hm(16,[4,18,34,48]), ...hm(17,[4,18,34,48]),
    ...hm(18,[4,18,34,48]), ...hm(19,[4,18,34]),
  ].map(([h,m],i) => buildRoute(`185-n-${i}`,"185","to-wollishofen",h,m,TPL_185_NORTH,oo(ORIGIN_185_NORTH,h,m))),
  ...[[10,34],[11,34]].map(([h,m],i) =>
    buildRoute(`185-n-a${i}`,"185","to-wollishofen",h,m,TPL_185_NORTH_STAUB)),
  buildRoute("185-n-1602-b","185","to-wollishofen",16,2,TPL_185_NORTH_FROM_CAMPUS,
    { notOn: SCHOOL_HOLIDAYS_2027, originTerminal: null }),
];

// Wednesday EXTRA 185 to Dietlimoos — CONFIRMED in ZVV 2027 data: departs
// Bahnhof Wollishofen 09:02 on school-term Wednesdays only (absent on
// Tue 15.12 and on holiday Wed 23.12.2026). Arrival keeps the 9-min non-stop run.
const WED_EXTRA_185 = {
  id: "185-s-wed-0902-direct", line: "185", direction: "to-adliswil",
  days: [3], notOn: SCHOOL_HOLIDAYS_2027, isExtra: true, isDirect: true,
  originTerminal: "Zürich, Bahnhof Wollishofen",
  stops: [
    { stopKey: "WOLLISHOFEN_BHF", time: "09:02" },
    { stopKey: "DIETLIMOOS", time: "09:11", isCampus: true },
  ],
};

const SCHEDULE = [
  ...ALL_184_SOUTH, ...ALL_184_NORTH,
  ...ALL_185_SOUTH, ...ALL_185_NORTH,
  WED_EXTRA_185,
];

function runsToday(route, date) {
  if (!route.days.includes(date.getDay())) return false;
  if (!route.notOn) return true;
  const iso = `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}`;
  return !route.notOn.some(([from, to]) => iso >= from && iso <= to);
}

const SERVICE_START = 7 * 60;
const SERVICE_END   = 19 * 60;
const DAY_NAMES = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
const STORAGE_KEY = "zis-bus:userStop";

const toMin = (t) => { const [h,m] = t.split(":").map(Number); return h*60+m; };
const getNow = () => { const d = new Date(); return d.getHours()*60+d.getMinutes()+d.getSeconds()/60; };
const pad = (n) => String(Math.floor(n)).padStart(2,"0");
const fmtTime = (m) => `${pad(m/60)}:${pad(m%60)}`;
const fmtCountdown = (d) => d<=0?"Now":d<1?"<1 min":`${Math.floor(d)} min`;
const stopInfo = (key) => ALL_STOPS.find(s => s.key === key);

function timeAtStop(route, stopKey) {
  const s = route.stops.find(st => st.stopKey === stopKey);
  return s ? toMin(s.time) : null;
}
function getCampusStop(route) { return route.stops.find(s => s.isCampus); }
function routePassesThrough(route, stopKey) { return route.stops.some(s => s.stopKey === stopKey); }

// Match a scheduled route to a live ZVV departure from its origin terminal.
// Tolerates ±2 min so a 1-minute difference in our stored terminal time
// doesn't silently drop live data; picks the closest candidate.
function getLiveForRoute(route, liveDepartures) {
  if (!liveDepartures || liveDepartures.length === 0) return null;
  if (!route.originTerminal) return null;   // trip doesn't start at a polled terminal
  const target = toMin(route.stops[0].time);
  let best = null, bestDiff = Infinity;
  for (const d of liveDepartures) {
    if (d.line !== route.line || !d.scheduledTime) continue;
    if (d.originStop && d.originStop !== route.originTerminal) continue;
    const dt = new Date(d.scheduledTime);
    const diff = Math.abs(dt.getHours()*60 + dt.getMinutes() - target);
    if (diff <= 2 && diff < bestDiff) { best = d; bestDiff = diff; }
  }
  if (!best) return null;
  return { delayMinutes: best.delayMinutes ?? 0, hasLiveData: best.hasLiveData, cancelled: best.cancelled };
}

function effectiveTime(scheduledMin, live) {
  if (!live || live.cancelled) return scheduledMin;
  return scheduledMin + (live.delayMinutes || 0);
}

// ── Info Modal ──────────────────────────────────────────────
function InfoModal({ onClose }) {
  return (
    <div onClick={onClose} style={{
      position:"fixed",top:0,left:0,right:0,bottom:0,
      background:"rgba(8,16,32,0.85)",backdropFilter:"blur(8px)",
      zIndex:100,display:"flex",alignItems:"flex-end",justifyContent:"center",
      animation:"fadeIn 0.2s ease",
    }}>
      <div onClick={e=>e.stopPropagation()} style={{
        background:"var(--bg2)",borderTop:"1px solid var(--brd)",
        width:"100%",maxWidth:440,maxHeight:"85vh",
        borderRadius:"20px 20px 0 0",display:"flex",flexDirection:"column",
        animation:"slideUp 0.3s cubic-bezier(0.16,1,0.3,1)",
      }}>
        <div style={{padding:"20px 22px 12px",borderBottom:"1px solid var(--brd)"}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}>
            <div style={{fontSize:18,fontWeight:800,color:"var(--txt)"}}>About this app</div>
            <button onClick={onClose} style={{background:"transparent",border:"none",color:"var(--muted)",fontSize:20,cursor:"pointer",padding:0,lineHeight:1}}>✕</button>
          </div>
        </div>
        <div style={{overflowY:"auto",padding:"18px 22px 28px",fontSize:13,lineHeight:1.7,color:"var(--txt)"}}>
          <p style={{marginBottom:14}}>
            Lines <strong style={{color:COLORS[184]}}>184</strong> and <strong style={{color:COLORS[185]}}>185</strong> are <strong>public ZVV bus services</strong> operated by Zürich Verkehrsverbund — <em>not</em> ZIS-arranged transport.
          </p>
          <p style={{marginBottom:14,color:"var(--muted)"}}>
            This app shows live arrival times for routes students commonly use to reach ZIS. It operates <strong style={{color:"var(--txt)"}}>Monday to Friday, 07:00–19:00</strong>.
          </p>
          <p style={{marginBottom:14,color:"var(--muted)"}}>
            For timetables outside of these hours, or for other ZVV routes and connections, please visit:
          </p>
          <a href="https://www.zvv.ch" target="_blank" rel="noopener noreferrer" style={{
            display:"inline-block",padding:"10px 18px",
            background:"var(--accent)",color:"#fff",
            borderRadius:8,textDecoration:"none",
            fontSize:13,fontWeight:700,fontFamily:"'DM Mono',monospace",marginBottom:14,
          }}>zvv.ch →</a>
          <p style={{color:"var(--muted)",fontSize:12}}>
            The ZVV app and website provide full timetables for all routes, real-time departures, and journey planning across the entire Zürich transport network.
          </p>
        </div>
      </div>
    </div>
  );
}

// ── Stop Selector ───────────────────────────────────────────
function StopSelector({ onSelect, currentStop, onClose }) {
  const [search, setSearch] = useState("");
  const grouped = useMemo(() => {
    const q = search.toLowerCase();
    const filtered = ALL_STOPS.filter(s => !q || s.shortName.toLowerCase().includes(q) || s.name.toLowerCase().includes(q));
    return {
      "Zürich": filtered.filter(s => s.region === "Zürich"),
      "Adliswil": filtered.filter(s => s.region === "Adliswil"),
    };
  }, [search]);

  return (
    <div style={{
      position:"fixed",top:0,left:0,right:0,bottom:0,
      background:"rgba(8,16,32,0.85)",backdropFilter:"blur(8px)",
      zIndex:100,display:"flex",alignItems:"flex-end",justifyContent:"center",
      animation:"fadeIn 0.2s ease",
    }}>
      <div style={{
        background:"var(--bg2)",borderTop:"1px solid var(--brd)",
        width:"100%",maxWidth:440,maxHeight:"85vh",
        borderRadius:"20px 20px 0 0",display:"flex",flexDirection:"column",
        animation:"slideUp 0.3s cubic-bezier(0.16,1,0.3,1)",
      }}>
        <div style={{padding:"20px 20px 12px",borderBottom:"1px solid var(--brd)"}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:4}}>
            <div style={{fontSize:18,fontWeight:800,color:"var(--txt)"}}>Where do you board?</div>
            {currentStop && <button onClick={onClose} style={{background:"transparent",border:"none",color:"var(--muted)",fontSize:20,cursor:"pointer",padding:0,lineHeight:1}}>✕</button>}
          </div>
          <div style={{fontSize:12,color:"var(--muted)",marginBottom:12}}>Pick your usual bus stop — we'll save it for next time.</div>
          <input type="text" placeholder="🔍 Search stops…" value={search}
            onChange={e=>setSearch(e.target.value)}
            style={{width:"100%",padding:"10px 12px",borderRadius:8,background:"var(--bg)",border:"1px solid var(--brd)",color:"var(--txt)",fontSize:14,fontFamily:"'DM Sans',sans-serif",outline:"none"}}
          />
        </div>
        <div style={{overflowY:"auto",padding:"8px 12px 20px",flex:1}}>
          {Object.entries(grouped).map(([region,stops]) =>
            stops.length === 0 ? null : (
              <div key={region} style={{marginTop:10}}>
                <div style={{fontSize:10,fontWeight:700,letterSpacing:"0.1em",textTransform:"uppercase",color:"var(--muted)",padding:"8px 8px 6px",fontFamily:"'DM Mono',monospace"}}>{region}</div>
                {stops.map(s => {
                  const isSelected = currentStop === s.key;
                  const isCampus = s.isCampus184 || s.isCampus185;
                  return (
                    <button key={s.key} onClick={()=>onSelect(s.key)} style={{
                      width:"100%",textAlign:"left",padding:"12px 14px",
                      background:isSelected?"var(--accent-bg)":"transparent",
                      border:`1px solid ${isSelected?"var(--accent)":"transparent"}`,
                      borderRadius:9,cursor:"pointer",marginBottom:3,
                      display:"flex",alignItems:"center",gap:10,
                    }}>
                      <div style={{flex:1}}>
                        <div style={{fontSize:14,fontWeight:600,color:"var(--txt)",display:"flex",alignItems:"center",gap:6}}>
                          {isCampus && <span style={{fontSize:12}}>🏫</span>}
                          {s.shortName}
                        </div>
                        <div style={{fontSize:11,color:"var(--muted)",marginTop:1}}>{s.name}</div>
                      </div>
                      {isSelected && <div style={{color:"var(--accent)",fontSize:16}}>✓</div>}
                    </button>
                  );
                })}
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
}

// ── Departure Card ──────────────────────────────────────────
function PersonalCard({ route, userStop, now, live }) {
  const userStopTime = timeAtStop(route, userStop);
  const userStopData = stopInfo(userStop);
  const color = COLORS[route.line];
  const delay = live?.delayMinutes || 0;
  const hasLive = live?.hasLiveData;
  const cancelled = live?.cancelled;
  const isLate = delay >= 2;
  const effTime = effectiveTime(userStopTime, live);
  const diff = effTime - now;
  const arriving = diff <= 2 && diff > 0 && !cancelled;
  const gone = diff <= 0 && !cancelled;
  const isAtCampus = userStopData?.isCampus184 || userStopData?.isCampus185;
  const displayLabel = isAtCampus ? "Arrival at" : "Reaching you at";
  const displayTime = route.stops.find(s => s.stopKey === userStop)?.time;
  const campus = getCampusStop(route);
  const dirArrow = route.direction === "to-adliswil" ? "↓" : "↑";
  // Only meaningful when the bus reaches campus AFTER the user's stop,
  // i.e. the student is travelling towards school on this run.
  const userIdx = route.stops.findIndex(s => s.stopKey === userStop);
  const campusIdx = route.stops.findIndex(s => s.isCampus);
  const showCampusEta = !isAtCampus && !cancelled && campusIdx > userIdx;

  return (
    <div style={{
      background: cancelled ? "linear-gradient(135deg,#FF6B6B14,#FF6B6B06)" : gone ? "rgba(80,80,100,0.06)" : `linear-gradient(135deg,${color}12,${color}04)`,
      border:`1px solid ${cancelled?"#FF6B6B66":gone?"var(--brd)":color+"40"}`,
      borderRadius:16,padding:"18px 20px",opacity:gone&&!cancelled?0.4:1,
      transition:"all 0.4s",position:"relative",
    }}>
      <div style={{position:"absolute",top:-8,right:14,display:"flex",gap:4}}>
        {route.isExtra && <span style={{fontSize:9,background:"#4ADE80",color:"#06140A",padding:"3px 9px",borderRadius:5,fontWeight:800,letterSpacing:"0.05em",fontFamily:"'DM Mono',monospace"}}>EXTRA</span>}
        {cancelled && <span style={{fontSize:9,background:"#FF6B6B",color:"#fff",padding:"3px 9px",borderRadius:5,fontWeight:800,fontFamily:"'DM Mono',monospace"}}>CANCELLED</span>}
      </div>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:12}}>
        <div style={{flex:1,minWidth:0}}>
          <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:6,flexWrap:"wrap"}}>
            <span style={{fontSize:11,fontWeight:800,letterSpacing:"0.05em",color:"#fff",background:color,padding:"2px 8px",borderRadius:5,fontFamily:"'DM Mono',monospace"}}>{route.line} {dirArrow}</span>
            {route.isDirect && <span style={{fontSize:9,background:"#FBBF2422",color:"#FBBF24",padding:"2px 7px",borderRadius:4,fontWeight:700}}>NON-STOP</span>}
            {hasLive && !cancelled && (
              <span style={{display:"inline-flex",alignItems:"center",gap:3,fontSize:9,color:"#4ADE80",fontWeight:700,fontFamily:"'DM Mono',monospace"}}>
                <span style={{width:5,height:5,borderRadius:"50%",background:"#4ADE80",animation:"blink 2s infinite"}}/>LIVE
              </span>
            )}
            {!hasLive && !cancelled && <span style={{fontSize:9,color:"var(--muted)",fontWeight:600,fontFamily:"'DM Mono',monospace"}}>SCHEDULED</span>}
          </div>
          <div style={{fontSize:11,color:"var(--muted)",marginBottom:3,fontWeight:500}}>{displayLabel}</div>
          <div style={{fontSize:15,fontWeight:700,color:cancelled?"var(--muted)":"var(--txt)",textDecoration:cancelled?"line-through":"none",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>
            {userStopData?.shortName}
          </div>
          <div style={{fontSize:11,color:"var(--muted)",marginTop:6,display:"flex",alignItems:"center",gap:6,flexWrap:"wrap"}}>
            <span style={{textDecoration:delay!==0&&!cancelled?"line-through":"none",opacity:delay!==0&&!cancelled?0.5:1}}>{displayTime}</span>
            {isLate && !cancelled && <span style={{background:"#FF6B6B22",color:"#FF6B6B",padding:"1px 6px",borderRadius:3,fontWeight:700,fontFamily:"'DM Mono',monospace"}}>+{delay} min</span>}
            {showCampusEta && <span style={{color:"var(--muted)"}}>· Campus {campus.time}</span>}
          </div>
        </div>
        <div style={{textAlign:"right"}}>
          <div style={{
            fontSize:cancelled||gone?20:arriving?38:34,fontWeight:800,
            color:cancelled?"#FF6B6B":gone?"var(--muted)":arriving?"#4ADE80":isLate?"#FBBF24":color,
            fontFamily:"'DM Mono',monospace",lineHeight:1,
            animation:arriving?"pulse 1s ease infinite":"none",
          }}>{cancelled?"—":gone?"Gone":fmtCountdown(diff)}</div>
          {arriving && <div style={{fontSize:9,color:"#4ADE80",marginTop:4,fontWeight:700}}>ARRIVING</div>}
          {isLate&&!arriving&&!gone&&!cancelled && <div style={{fontSize:9,color:"#FBBF24",marginTop:4,fontWeight:700,fontFamily:"'DM Mono',monospace"}}>DELAYED</div>}
        </div>
      </div>
    </div>
  );
}

// ── Main App ────────────────────────────────────────────────
export default function ZISBusTracker() {
  const [now, setNow] = useState(getNow());
  const [userStop, setUserStop] = useState(null);
  const [showSelector, setShowSelector] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const [liveDepartures, setLiveDepartures] = useState([]);
  const [feedStatus, setFeedStatus] = useState("loading");

  useEffect(() => {
    try {
      const saved = window.localStorage?.getItem(STORAGE_KEY);
      if (saved && ALL_STOPS.find(s => s.key === saved)) setUserStop(saved);
      else setShowSelector(true);
    } catch(e) { setUserStop("WOLLISHOFEN_BHF"); }
  }, []);

  const handleStopSelect = (key) => {
    setUserStop(key);
    // Anonymous count of which stops students use (custom events need Vercel Pro)
    try { track("stop_selected", { stop: key }); } catch (e) {}
    try { window.localStorage?.setItem(STORAGE_KEY, key); } catch(e) {}
    setShowSelector(false);
  };

  useEffect(() => {
    const id = setInterval(() => setNow(getNow()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function fetchLive() {
      try {
        const res = await fetch("/api/departures");
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        if (cancelled) return;
        setLiveDepartures(json.departures || []);
        setFeedStatus(json.source==="live"||json.source==="cached"?"live":"stale");
      } catch(e) {
        if (cancelled) return;
        setFeedStatus("error");
      }
    }
    fetchLive();
    const id = setInterval(fetchLive, 30_000);
    return () => { cancelled = true; clearInterval(id); };
  }, []);

  const today = new Date().getDay();
  const isWeekday = today >= 1 && today <= 5;
  const inService = isWeekday && now >= SERVICE_START && now <= SERVICE_END;
  const dayName = DAY_NAMES[today];
  const userStopData = userStop ? stopInfo(userStop) : null;

  const nextServiceMsg = !isWeekday
    ? "Resumes Monday at 07:00"
    : now < SERVICE_START
    ? "Service starts at 07:00"
    : "Resumes tomorrow at 07:00";

  const personalRoutes = useMemo(() => {
    if (!userStop || !inService) return [];
    return SCHEDULE
      .filter(r => runsToday(r, new Date()))
      .filter(r => routePassesThrough(r, userStop))
      // A route's last stop is disembark-only (ZVV marks it so): the bus
      // terminates there and can't be boarded, so it isn't "reaching you".
      .filter(r => r.stops[r.stops.length - 1].stopKey !== userStop)
      .map(r => ({ route: r, live: getLiveForRoute(r, liveDepartures) }))
      .filter(({ route, live }) => {
        const t = timeAtStop(route, userStop);
        if (!t) return false;
        const eff = effectiveTime(t, live);
        return eff > now - 2 || (live?.cancelled && t > now - 10);
      })
      .sort((a,b) => {
        const aT = timeAtStop(a.route, userStop) || 0;
        const bT = timeAtStop(b.route, userStop) || 0;
        return effectiveTime(aT, a.live) - effectiveTime(bT, b.live);
      });
  }, [today, userStop, now, liveDepartures, inService]);

  return (
    <div style={{
      "--bg":"#070D1A","--bg2":"#0E1828","--bg3":"#152238",
      "--txt":"#E8F0FF","--muted":"#7A89A6","--brd":"#1F2D47",
      "--accent":"#4FA8E0","--accent-bg":"#4FA8E022",
      minHeight:"100vh",background:"var(--bg)",color:"var(--txt)",
      fontFamily:"'DM Sans',sans-serif",maxWidth:440,margin:"0 auto",position:"relative",
      backgroundImage:"radial-gradient(circle at 50% -10%, rgba(79,168,224,0.08) 0%, transparent 60%)",
    }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500;700&family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700;9..40,800&display=swap');
        @keyframes pulse{0%,100%{opacity:1}50%{opacity:.55}}
        @keyframes blink{0%,100%{opacity:1}50%{opacity:.3}}
        @keyframes fadeIn{from{opacity:0}to{opacity:1}}
        @keyframes slideUp{from{transform:translateY(100%)}to{transform:translateY(0)}}
        *{box-sizing:border-box;margin:0;padding:0}::-webkit-scrollbar{width:0}
        input::placeholder{color:var(--muted)}
      `}</style>

      {/* Header */}
      <div style={{padding:"18px 18px 14px",borderBottom:"1px solid var(--brd)",background:"linear-gradient(180deg,var(--bg2) 0%,var(--bg2)cc 100%)"}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
          <div style={{display:"flex",alignItems:"center",gap:11}}>
            <svg width="34" height="34" viewBox="0 0 100 100" style={{flexShrink:0}}>
              <path d="M 18 28 Q 50 8, 82 28 L 78 38 Q 50 22, 22 38 Z" fill="#2E7CB8"/>
              <path d="M 16 32 Q 8 60, 38 84 L 44 74 Q 22 56, 26 36 Z" fill="#F5B538"/>
              <path d="M 84 32 Q 96 64, 50 94 L 44 84 Q 82 60, 74 36 Z" fill="#C8443E"/>
            </svg>
            <div>
              <div style={{fontSize:17,fontWeight:800,letterSpacing:"-0.02em",lineHeight:1.1}}>ZIS Bus</div>
              <div style={{fontSize:9,color:"var(--muted)",marginTop:2,fontFamily:"'DM Mono',monospace"}}>Public ZVV lines 184 & 185 · {dayName}</div>
            </div>
          </div>
          <div style={{display:"flex",alignItems:"center",gap:12}}>
            <button onClick={()=>setShowInfo(true)} style={{background:"transparent",border:"1px solid var(--brd)",color:"var(--muted)",width:26,height:26,borderRadius:"50%",cursor:"pointer",fontSize:12,fontWeight:700,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>ⓘ</button>
            <div style={{fontSize:22,fontWeight:700,fontFamily:"'DM Mono',monospace",letterSpacing:"-0.02em"}}>{fmtTime(now)}</div>
          </div>
        </div>

        {userStop && (
          <button onClick={()=>setShowSelector(true)} style={{width:"100%",marginTop:12,padding:"10px 14px",background:"var(--bg3)",border:"1px solid var(--brd)",borderRadius:10,cursor:"pointer",textAlign:"left",display:"flex",alignItems:"center",justifyContent:"space-between"}}>
            <div style={{display:"flex",alignItems:"center",gap:9,minWidth:0}}>
              <div style={{width:26,height:26,borderRadius:7,background:"var(--accent-bg)",color:"var(--accent)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:13,flexShrink:0}}>📍</div>
              <div style={{minWidth:0}}>
                <div style={{fontSize:9,color:"var(--muted)",letterSpacing:"0.08em",textTransform:"uppercase",fontFamily:"'DM Mono',monospace"}}>Your Stop</div>
                <div style={{fontSize:13,fontWeight:700,color:"var(--txt)",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{userStopData?.shortName}</div>
              </div>
            </div>
            <div style={{fontSize:11,color:"var(--accent)",fontWeight:600,flexShrink:0,marginLeft:8}}>Change →</div>
          </button>
        )}
      </div>

      {/* Content */}
      <div style={{padding:"14px 14px 40px",animation:"fadeIn 0.3s ease"}}>
        {!userStop ? (
          <div style={{textAlign:"center",padding:"40px 20px",color:"var(--muted)"}}>
            <div style={{fontSize:13}}>Select a stop to get started.</div>
          </div>
        ) : !inService ? (
          <div style={{textAlign:"center",padding:"44px 20px"}}>
            <div style={{fontSize:42,marginBottom:14}}>🌙</div>
            <div style={{fontSize:18,fontWeight:700,marginBottom:8}}>
              {!isWeekday?"No service today":now<SERVICE_START?"Service not yet started":"Service has ended"}
            </div>
            <div style={{fontSize:13,color:"var(--muted)",lineHeight:1.7,maxWidth:300,margin:"0 auto 8px"}}>
              The ZIS Bus app operates <strong style={{color:"var(--txt)"}}>Monday to Friday, 07:00–19:00</strong>.
            </div>
            <div style={{fontSize:12,color:"var(--muted)",marginBottom:20}}>{nextServiceMsg}</div>
            <div style={{fontSize:13,color:"var(--muted)",marginBottom:12}}>For timetables outside of these hours, please visit:</div>
            <a href="https://www.zvv.ch" target="_blank" rel="noopener noreferrer" style={{display:"inline-block",padding:"10px 20px",background:"var(--accent)",color:"#fff",borderRadius:8,textDecoration:"none",fontSize:13,fontWeight:700,fontFamily:"'DM Mono',monospace"}}>zvv.ch →</a>
            <div style={{marginTop:36,paddingTop:18,borderTop:"1px solid var(--brd)"}}>
              <div style={{fontSize:9,color:"var(--muted)",letterSpacing:"0.1em",textTransform:"uppercase",fontFamily:"'DM Mono',monospace",opacity:0.5}}>Zurich International School</div>
            </div>
          </div>
        ) : personalRoutes.length === 0 ? (
          <div style={{textAlign:"center",padding:"44px 20px"}}>
            <div style={{fontSize:38,marginBottom:10}}>🚌</div>
            <div style={{fontSize:16,fontWeight:700,marginBottom:6}}>No more buses today</div>
            <div style={{fontSize:12,color:"var(--muted)",lineHeight:1.5,maxWidth:280,margin:"0 auto 16px"}}>
              All departures from <strong style={{color:"var(--txt)"}}>{userStopData?.shortName}</strong> have passed for today.
            </div>
            <a href="https://www.zvv.ch" target="_blank" rel="noopener noreferrer" style={{display:"inline-block",padding:"8px 16px",background:"var(--bg2)",color:"var(--accent)",border:"1px solid var(--brd)",borderRadius:8,textDecoration:"none",fontSize:12,fontWeight:700,fontFamily:"'DM Mono',monospace"}}>Full schedule at zvv.ch →</a>
          </div>
        ) : (
          <>
            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:12}}>
              <div style={{fontSize:10,fontWeight:700,letterSpacing:"0.1em",textTransform:"uppercase",color:"var(--muted)",fontFamily:"'DM Mono',monospace"}}>Upcoming departures</div>
              <div style={{display:"inline-flex",alignItems:"center",gap:4,fontSize:9,fontWeight:700,fontFamily:"'DM Mono',monospace",color:feedStatus==="live"?"#4ADE80":feedStatus==="error"?"#FBBF24":"var(--muted)"}}>
                <span style={{width:5,height:5,borderRadius:"50%",background:feedStatus==="live"?"#4ADE80":feedStatus==="error"?"#FBBF24":"var(--muted)",animation:feedStatus==="live"?"blink 2s infinite":"none"}}/>
                {feedStatus==="live"?"LIVE":feedStatus==="error"?"NO LIVE DATA":"LOADING"}
              </div>
            </div>
            <div style={{display:"flex",flexDirection:"column",gap:12}}>
              {personalRoutes.map(({route,live},i) => (
                <div key={route.id} style={{animation:`fadeIn 0.3s ease ${Math.min(i,5)*0.05}s both`}}>
                  <PersonalCard route={route} userStop={userStop} now={now} live={live}/>
                </div>
              ))}
            </div>
            <div style={{textAlign:"center",marginTop:28,paddingTop:18,borderTop:"1px solid var(--brd)"}}>
              <div style={{fontSize:9,color:"var(--muted)",letterSpacing:"0.12em",textTransform:"uppercase",fontFamily:"'DM Mono',monospace",opacity:0.5}}>Zurich International School</div>
            </div>
          </>
        )}
      </div>

      {showSelector && <StopSelector onSelect={handleStopSelect} currentStop={userStop} onClose={()=>setShowSelector(false)}/>}
      {showInfo && <InfoModal onClose={()=>setShowInfo(false)}/>}
    </div>
  );
}
