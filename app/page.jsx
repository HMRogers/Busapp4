"use client";

import { useState, useEffect, useMemo } from "react";

/*
 * ============================================================
 *  ZIS BUS TRACKER — Full Day Schedule with Adliswil, Moos
 *  Public ZVV Lines 184 & 185 | Wollishofen ↔ Adliswil
 * ============================================================
 *  Service window: Mon–Fri 07:00–19:00
 *  All stops verified from official ZVV 2026 annual timetable
 *
 *  Adliswil, Moos: Bus 185 NORTHBOUND ONLY
 *  (between Dietlimoos and Sunnau, +1 min after Dietlimoos)
 *  Grundstrasse: Bus 185 SOUTHBOUND ONLY
 *
 *  Special: Wed 09:03 EXTRA NON-STOP Bus 185 → Dietlimoos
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
//  Journey templates — offsets in minutes from first stop
//  Verified against ZVV journey planner May 2026
// ─────────────────────────────────────────────────────────────

// VERIFIED: cross-checked against every stop's ZVV PDF timetable
// (07:04 departure traced through all 12 stops)
const TPL_184_SOUTH = [
  { stopKey: "WOLLISHOFEN_BHF",      offset: 0 },
  { stopKey: "WOLLISHOFEN_STAUBSTR", offset: 1 },
  { stopKey: "RENGGERSTRASSE",       offset: 2 },
  { stopKey: "MORGENTAL",            offset: 4 },
  { stopKey: "BUTZENSTRASSE",        offset: 5 },
  { stopKey: "WOLLISHOFERPLATZ",     offset: 6 },
  { stopKey: "DANGELSTRASSE",        offset: 7 },
  { stopKey: "SUNNAU",               offset: 9 },
  { stopKey: "GRUT",                 offset: 10, isCampus: true },
  { stopKey: "TIEFACKER",            offset: 11 },
  { stopKey: "KRONE",                offset: 12 },
  { stopKey: "ADLISWIL_BHF",         offset: 14 },
];

// Verified from ZVV PDF (Grüt, Richtung Zürich Bahnhof Wollishofen)
// Diagram: Grüt(0) Sunnau(2) Dangelstr(4) Wollishoferplatz(4)
//          Butzenstr(5) Morgental(6) Renggerstr(7) Staubstr(8) Wollishofen(9)
// Grüt is +3 from Adliswil Bhf (07:10 dep -> 07:13 Grüt)
const TPL_184_NORTH = [
  { stopKey: "ADLISWIL_BHF",         offset: 0 },
  { stopKey: "KRONE",                offset: 1 },
  { stopKey: "TIEFACKER",            offset: 2 },
  { stopKey: "GRUT",                 offset: 3, isCampus: true },
  { stopKey: "SUNNAU",               offset: 5 },
  { stopKey: "DANGELSTRASSE",        offset: 7 },
  { stopKey: "WOLLISHOFERPLATZ",     offset: 7 },
  { stopKey: "BUTZENSTRASSE",        offset: 8 },
  { stopKey: "MORGENTAL",            offset: 9 },
  { stopKey: "RENGGERSTRASSE",       offset: 10 },
  { stopKey: "WOLLISHOFEN_STAUBSTR", offset: 11 },
  { stopKey: "WOLLISHOFEN_BHF",      offset: 12 },
];

// 185 Southbound — Grundstrasse served, Moos NOT served
// VERIFIED: ZVV PDF journey diagram + every stop's printed timetable
const TPL_185_SOUTH = [
  { stopKey: "WOLLISHOFEN_BHF",      offset: 0 },
  { stopKey: "WOLLISHOFEN_STAUBSTR", offset: 2 },
  { stopKey: "RENGGERSTRASSE",       offset: 3 },
  { stopKey: "MORGENTAL",            offset: 4 },
  { stopKey: "BUTZENSTRASSE",        offset: 5 },
  { stopKey: "WOLLISHOFERPLATZ",     offset: 6 },
  { stopKey: "DANGELSTRASSE",        offset: 7 },
  { stopKey: "SUNNAU",               offset: 9 },
  { stopKey: "DIETLIMOOS",           offset: 11, isCampus: true },
  { stopKey: "KILCHBERG_ASP",        offset: 13 },
  { stopKey: "AHORNWEG",             offset: 14 },
  { stopKey: "HOFACKERSTRASSE",      offset: 16 },
  { stopKey: "BADSTRASSE",           offset: 17 },
  { stopKey: "GRUNDSTRASSE",         offset: 18 },
  { stopKey: "ADLISWIL_BHF",         offset: 20 },
];

// 185 Northbound — verified from ZVV PDF (Dietlimoos, Richtung Wollishofen)
// Diagram: Dietlimoos(0) Moos(1) Sunnau(2) Dangelstr(4) Wollishoferplatz(5)
//          Butzenstr(6) Morgental(7) Renggerstr(8) Wollishofen(9)
// Dietlimoos is +8 from Adliswil Bhf (07:04 dep -> 07:12 Dietlimoos)
// NOT served northbound: Grundstrasse, Wollishofen/Staubstrasse
const TPL_185_NORTH = [
  { stopKey: "ADLISWIL_BHF",         offset: 0 },
  { stopKey: "BADSTRASSE",           offset: 3 },
  { stopKey: "HOFACKERSTRASSE",      offset: 4 },
  { stopKey: "AHORNWEG",             offset: 5 },
  { stopKey: "KILCHBERG_ASP",        offset: 6 },
  { stopKey: "DIETLIMOOS",           offset: 8, isCampus: true },
  { stopKey: "MOOS",                 offset: 9 },
  { stopKey: "SUNNAU",               offset: 10 },
  { stopKey: "DANGELSTRASSE",        offset: 12 },
  { stopKey: "WOLLISHOFERPLATZ",     offset: 13 },
  { stopKey: "BUTZENSTRASSE",        offset: 14 },
  { stopKey: "MORGENTAL",            offset: 15 },
  { stopKey: "RENGGERSTRASSE",       offset: 16 },
  { stopKey: "WOLLISHOFEN_BHF",      offset: 17 },
];

function buildRoute(id, line, direction, depHour, depMin, template, opts = {}) {
  const dep = depHour * 60 + depMin;
  const t = (off) => {
    const total = dep + off;
    return `${String(Math.floor(total / 60)).padStart(2,"0")}:${String(total % 60).padStart(2,"0")}`;
  };
  return {
    id, line, direction,
    days: opts.days || [1,2,3,4,5],
    isExtra: opts.isExtra || false,
    isDirect: opts.isDirect || false,
    originTerminal: direction === "to-adliswil"
      ? "Zürich, Bahnhof Wollishofen"
      : "Adliswil, Bahnhof",
    stops: template.map(s => ({ stopKey: s.stopKey, time: t(s.offset), isCampus: s.isCampus })),
  };
}

// ─────────────────────────────────────────────────────────────
//  FULL DAY SCHEDULE — Mon–Fri 07:00–19:00
//  All terminal departure times from ZVV annual timetable
// ─────────────────────────────────────────────────────────────

// VERIFIED from ZVV PDF: Bahnhof Wollishofen, Richtung Adliswil Bahnhof
const ALL_184_SOUTH = [
  [7,4],[7,18],[7,34],[7,48],
  [8,4],[8,18],[8,34],
  [9,4],[9,34],[10,4],[10,34],[11,4],[11,34],
  [12,4],[12,34],[13,4],[13,34],[14,4],[14,34],[15,4],[15,34],
  [16,4],[16,18],[16,34],[16,48],
  [17,4],[17,18],[17,34],[17,48],
  [18,4],[18,18],[18,34],
  [19,4],[19,34],
].map(([h,m],i) => buildRoute(`184-s-${i}`,"184","to-adliswil",h,m,TPL_184_SOUTH));

// VERIFIED from ZVV PDF: Adliswil Bahnhof, Richtung Zürich Bahnhof Wollishofen
const ALL_184_NORTH = [
  [7,10],[7,24],[7,40],[7,54],
  [8,10],[8,24],[8,41],
  [9,11],[9,41],[10,11],[10,41],[11,11],[11,41],
  [12,11],[12,41],[13,11],[13,41],[14,11],[14,41],[15,11],[15,41],
  [16,11],[16,25],[16,41],[16,55],
  [17,11],[17,25],[17,41],[17,55],
  [18,11],[18,25],[18,41],
  [19,11],[19,41],
].map(([h,m],i) => buildRoute(`184-n-${i}`,"184","to-wollishofen",h,m,TPL_184_NORTH));

// VERIFIED from ZVV PDF: Bahnhof Wollishofen, Richtung Adliswil Bahnhof
const ALL_185_SOUTH = [
  [7,3],[7,19],[7,33],[7,49],
  [8,3],[8,19],[8,49],
  [9,19],[9,49],[10,19],[10,49],[11,19],[11,49],
  [12,19],[12,49],[13,19],[13,49],[14,19],[14,49],[15,19],[15,49],
  [16,3],[16,19],[16,33],[16,49],
  [17,3],[17,19],[17,33],[17,49],
  [18,3],[18,19],[18,33],[18,49],
  [19,19],[19,48],
].map(([h,m],i) => buildRoute(`185-s-${i}`,"185","to-adliswil",h,m,TPL_185_SOUTH));

// VERIFIED from ZVV PDF: Adliswil Bahnhof, Richtung Zürich Bahnhof Wollishofen
const ALL_185_NORTH = [
  [7,4],[7,20],[7,34],[7,50],
  [8,4],[8,20],[8,51],
  [9,21],[9,51],[10,21],[10,51],[11,21],[11,51],
  [12,21],[12,51],[13,21],[13,51],[14,21],[14,51],[15,21],[15,51],
  [16,21],[16,35],[16,51],
  [17,5],[17,21],[17,35],[17,51],
  [18,5],[18,21],[18,51],
  [19,21],[19,51],
].map(([h,m],i) => buildRoute(`185-n-${i}`,"185","to-wollishofen",h,m,TPL_185_NORTH));

const WED_EXTRA_185 = {
  id: "185-s-wed-0903-direct", line: "185", direction: "to-adliswil",
  days: [3], isExtra: true, isDirect: true,
  originTerminal: "Zürich, Bahnhof Wollishofen",
  stops: [
    { stopKey: "WOLLISHOFEN_BHF", time: "09:03" },
    { stopKey: "DIETLIMOOS", time: "09:12", isCampus: true },
  ],
};

const SCHEDULE = [
  ...ALL_184_SOUTH, ...ALL_184_NORTH,
  ...ALL_185_SOUTH, ...ALL_185_NORTH,
  WED_EXTRA_185,
];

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

function getLiveForRoute(route, liveDepartures) {
  if (!liveDepartures || liveDepartures.length === 0) return null;
  const first = route.stops[0];
  const [h,m] = first.time.split(":").map(Number);
  const match = liveDepartures.find(d => {
    if (d.line !== route.line) return false;
    if (!d.scheduledTime) return false;
    if (d.originStop && route.originTerminal && d.originStop !== route.originTerminal) return false;
    const dt = new Date(d.scheduledTime);
    return dt.getHours() === h && dt.getMinutes() === m;
  });
  if (!match) return null;
  return { delayMinutes: match.delayMinutes ?? 0, hasLiveData: match.hasLiveData, cancelled: match.cancelled };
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
      .filter(r => r.days.includes(today))
      .filter(r => routePassesThrough(r, userStop))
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
