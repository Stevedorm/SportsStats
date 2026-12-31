import { useMemo, useState } from "react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip,
  CartesianGrid, LineChart, Line
} from "recharts";
import "./App.css";

// UI prototype data only. Replace with a real NFL statistics provider before
// using these numbers for lineup decisions.
const PLAYERS = [
  { id: "jefferson", name: "Justin Jefferson", team: "MIN", position: "WR", opponent: "GB", number: 18, color: "#8b5cf6", stats: {
    "Receiving yards": [82, 115, 54, 103, 127, 91, 76, 138, 64, 109],
    "Receptions": [6, 8, 4, 7, 9, 6, 5, 10, 4, 8],
    "Targets": [9, 11, 7, 10, 12, 9, 8, 13, 7, 11],
    "Fantasy points": [14.2, 21.5, 9.4, 18.3, 24.7, 15.1, 12.6, 27.8, 10.4, 20.9]
  }},
  { id: "chase", name: "Ja'Marr Chase", team: "CIN", position: "WR", opponent: "BAL", number: 1, color: "#f97316", stats: {
    "Receiving yards": [74, 132, 88, 41, 119, 96, 108, 67, 143, 85],
    "Receptions": [5, 10, 7, 3, 8, 7, 9, 5, 11, 6],
    "Targets": [8, 13, 10, 6, 11, 9, 12, 8, 14, 9],
    "Fantasy points": [12.4, 28.2, 17.8, 7.1, 23.9, 18.6, 22.4, 13.7, 30.1, 16.5]
  }},
  { id: "barkley", name: "Saquon Barkley", team: "PHI", position: "RB", opponent: "NYG", number: 26, color: "#16a34a", stats: {
    "Rushing yards": [91, 64, 118, 77, 142, 53, 104, 86, 129, 72],
    "Receptions": [3, 2, 4, 3, 5, 2, 3, 4, 2, 3],
    "Fantasy points": [17.1, 10.4, 24.8, 14.7, 29.2, 8.6, 20.3, 18.1, 26.4, 13.9]
  }},
  { id: "allen", name: "Josh Allen", team: "BUF", position: "QB", opponent: "MIA", number: 17, color: "#2563eb", stats: {
    "Passing yards": [248, 301, 196, 287, 322, 214, 275, 189, 310, 266],
    "Passing touchdowns": [2, 3, 1, 2, 4, 1, 2, 1, 3, 2],
    "Fantasy points": [22.4, 29.1, 16.8, 25.7, 34.2, 17.3, 24.8, 14.9, 31.6, 23.1]
  }},
  { id: "kelce", name: "Travis Kelce", team: "KC", position: "TE", opponent: "LAC", number: 87, color: "#d97706", stats: {
    "Receiving yards": [48, 72, 39, 91, 64, 83, 51, 77, 42, 68],
    "Receptions": [4, 6, 3, 8, 5, 7, 4, 6, 3, 5],
    "Targets": [6, 8, 5, 10, 7, 9, 6, 8, 5, 7],
    "Fantasy points": [8.8, 14.2, 6.9, 19.1, 11.4, 16.3, 9.1, 14.7, 7.2, 12.8]
  }}
];

const WEATHER = [
  { game: "BUF @ MIA", time: "Sun · 1:00 PM ET", stadium: "Hard Rock Stadium", roof: "Open air", temp: "78°", wind: "11 mph", rain: "10%", note: "Light breeze; minimal weather impact", tone: "good" },
  { game: "KC @ LAC", time: "Sun · 8:20 PM ET", stadium: "SoFi Stadium", roof: "Covered", temp: "72°", wind: "—", rain: "—", note: "Enclosed playing surface", tone: "neutral" },
  { game: "GB @ MIN", time: "Sun · 4:25 PM ET", stadium: "U.S. Bank Stadium", roof: "Dome", temp: "Indoor", wind: "—", rain: "—", note: "Weather not expected to affect play", tone: "good" }
];

const NAV = [
  ["Overview", "◫"], ["Players", "♙"], ["Compare", "⇄"],
  ["Matchups", "◎"], ["Weather", "☼"]
];
const RANGES = { "Last 3": 3, "Last 5": 5, "Last 10": 10 };

function average(values) {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
}
function format(value, stat) {
  return stat === "Fantasy points" ? value.toFixed(1) : Math.round(value).toString();
}

export default function App() {
  const [page, setPage] = useState("Overview");
  const [query, setQuery] = useState("");
  const [position, setPosition] = useState("All");
  const [playerId, setPlayerId] = useState("jefferson");
  const [stat, setStat] = useState("Receiving yards");
  const [range, setRange] = useState("Last 5");
  const [compareId, setCompareId] = useState("chase");
  const [question, setQuestion] = useState("");

  const filtered = useMemo(() => PLAYERS.filter(p =>
    (position === "All" || p.position === position) &&
    `${p.name} ${p.team}`.toLowerCase().includes(query.toLowerCase())
  ), [query, position]);
  const player = PLAYERS.find(p => p.id === playerId) || PLAYERS[0];
  const availableStats = Object.keys(player.stats);
  const activeStat = availableStats.includes(stat) ? stat : availableStats[0];
  const series = (player.stats[activeStat] || []).slice(-RANGES[range]).map((value, index, arr) => ({
    game: `G${index + 1}`, value, average: average(arr)
  }));
  const values = series.map(item => item.value);
  const avg = average(values);
  const comparePlayer = PLAYERS.find(p => p.id === compareId) || PLAYERS[1];
  const compareValues = comparePlayer.stats[activeStat] || comparePlayer.stats["Fantasy points"] || [];
  const compareSeries = compareValues.slice(-RANGES[range]);
  const max = Math.max(...values, 1);
  const isDemo = true;

  function selectPlayer(id) {
    const next = PLAYERS.find(p => p.id === id);
    setPlayerId(id);
    if (next && !Object.keys(next.stats).includes(stat)) setStat(Object.keys(next.stats)[0]);
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">F</div>
          <div><strong>FANTASY<span>HQ</span></strong><small>FOOTBALL INTELLIGENCE</small></div>
        </div>
        <div className="side-label">WORKSPACE</div>
        <nav>
          {NAV.map(([label, icon]) => (
            <button key={label} className={`nav-item ${page === label ? "active" : ""}`} onClick={() => setPage(label)}>
              <span className="nav-icon">{icon}</span>{label}
              {label === "Players" && <span className="nav-count">5</span>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="season-card"><div className="season-dot" /> <div><b>2026 Season</b><small>Research workspace</small></div></div>
          <div className="profile"><div className="avatar">FF</div><div><b>Fantasy Manager</b><small>Personal workspace</small></div><span className="more">···</span></div>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div className="breadcrumb">WORKSPACE <span>/</span> <b>{page.toUpperCase()}</b></div>
          <div className="top-actions"><span className="live-dot" /> <span>Data preview</span><button className="icon-button" aria-label="Notifications">♧</button></div>
        </header>

        <section className="content">
          <div className="page-heading">
            <div><div className="eyebrow">SUNDAY RESEARCH DESK</div><h1>{page === "Overview" ? "Your fantasy command center" : page}</h1>
              <p>{page === "Overview" ? "A clearer view of player performance, matchups, and game conditions." : page === "Players" ? "Find a player, choose a stat, and explore recent performance." : page === "Compare" ? "Put two players side by side before making a lineup decision." : page === "Weather" ? "Review conditions at this week's NFL stadiums." : "Explore the context behind this week's player matchups."}</p>
            </div>
            <div className="week-pill"><span>◷</span> WEEKLY RESEARCH <b>·</b> 2026</div>
          </div>

          {isDemo && <div className="demo-banner"><span>ⓘ</span><div><b>Design preview — sample data</b><small>Player numbers and weather below are illustrative placeholders, not live NFL data. We'll connect verified data sources next.</small></div></div>}

          {(page === "Overview" || page === "Players") && (
            <>
              <div className="metric-grid">
                <div className="metric-card"><div className="metric-top"><span>PLAYER TRACKER</span><span className="metric-icon purple">♙</span></div><strong>5</strong><small>Sample players available</small></div>
                <div className="metric-card"><div className="metric-top"><span>STAT CATEGORIES</span><span className="metric-icon blue">▥</span></div><strong>7+</strong><small>Passing, rushing, receiving</small></div>
                <div className="metric-card"><div className="metric-top"><span>RESEARCH TOOLS</span><span className="metric-icon green">⌁</span></div><strong>5</strong><small>Dashboard sections</small></div>
                <div className="metric-card"><div className="metric-top"><span>DATA STATUS</span><span className="metric-icon amber">◉</span></div><strong className="status-text">Preview</strong><small>Live data not connected</small></div>
              </div>

              <div className="panel player-panel">
                <div className="panel-heading"><div><div className="eyebrow">PLAYER EXPLORER</div><h2>Performance trends</h2><p>Filter a player and inspect a statistic across recent games.</p></div><span className="panel-tag">INTERACTIVE</span></div>
                <div className="filters">
                  <label className="search-field"><span>⌕</span><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search player or team..." /></label>
                  <label className="select-wrap"><span>POSITION</span><select value={position} onChange={e => setPosition(e.target.value)}><option>All</option><option>QB</option><option>RB</option><option>WR</option><option>TE</option></select></label>
                  <label className="select-wrap"><span>PLAYER</span><select value={playerId} onChange={e => selectPlayer(e.target.value)}>{filtered.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
                  <label className="select-wrap"><span>STATISTIC</span><select value={activeStat} onChange={e => setStat(e.target.value)}>{availableStats.map(s => <option key={s}>{s}</option>)}</select></label>
                  <div className="range-switch">{Object.keys(RANGES).map(r => <button key={r} className={range === r ? "chosen" : ""} onClick={() => setRange(r)}>{r}</button>)}</div>
                </div>
                {filtered.length === 0 && <div className="empty-state">No sample players match that search. Try another name or position.</div>}
                <div className="player-summary">
                  <div className="player-identity"><div className="player-avatar" style={{ "--player-color": player.color }}>{player.number}</div><div><h3>{player.name}</h3><span>{player.team} <i>·</i> {player.position} <i>·</i> vs {player.opponent}</span></div></div>
                  <div className="summary-stat"><small>PER-GAME AVG.</small><b>{format(avg, activeStat)}</b><span>{activeStat}</span></div>
                  <div className="summary-stat"><small>HIGH</small><b>{format(Math.max(...values, 0), activeStat)}</b><span>Selected range</span></div>
                  <div className="summary-stat"><small>LOW</small><b>{format(Math.min(...values), activeStat)}</b><span>Selected range</span></div>
                </div>
                <div className="chart-title"><div><b>{activeStat}</b><small>{player.name} · {range.toLowerCase()} sample window</small></div><span className="chart-legend"><i /> GAME TOTAL</span></div>
                <div className="chart-wrap">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={series} margin={{ top: 12, right: 12, left: -18, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 5" vertical={false} stroke="#e9edf2" />
                      <XAxis dataKey="game" axisLine={false} tickLine={false} tick={{ fill: "#8a94a4", fontSize: 12 }} />
                      <YAxis axisLine={false} tickLine={false} tick={{ fill: "#8a94a4", fontSize: 11 }} />
                      <Tooltip cursor={{ fill: "#f4f6fa" }} contentStyle={{ border: "1px solid #e5e9ef", borderRadius: 10, boxShadow: "0 8px 24px #1d2b4414" }} formatter={(v) => [format(v, activeStat), activeStat]} />
                      <Bar dataKey="value" fill="#6558d9" radius={[6, 6, 0, 0]} maxBarSize={48} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="chart-foot"><span>Showing {series.length} sample games</span><span>Average: <b>{format(avg, activeStat)}</b></span></div>
              </div>
            </>
          )}

          {page === "Compare" && (
            <div className="panel compare-panel">
              <div className="panel-heading"><div><div className="eyebrow">HEAD-TO-HEAD</div><h2>Player comparison</h2><p>Compare recent production using the same stat and game range.</p></div></div>
              <div className="compare-selects"><label className="select-wrap"><span>PLAYER A</span><select value={playerId} onChange={e => selectPlayer(e.target.value)}>{PLAYERS.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><div className="versus">VS</div><label className="select-wrap"><span>PLAYER B</span><select value={compareId} onChange={e => setCompareId(e.target.value)}>{PLAYERS.filter(p=>p.id!==playerId).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label></div>
              <div className="compare-cards"><div><small>{player.name}</small><b>{format(avg, activeStat)}</b><span>Average {activeStat}</span></div><div><small>{comparePlayer.name}</small><b>{format(average(compareSeries.slice(-RANGES[range])), activeStat)}</b><span>Average {activeStat === "Receiving yards" && !comparePlayer.stats[activeStat] ? "Fantasy points" : activeStat}</span></div></div>
              <div className="chart-wrap compare-chart"><ResponsiveContainer width="100%" height="100%"><LineChart data={series.map((s,i)=>({game:s.game,a:s.value,b:compareSeries.slice(-RANGES[range])[i] ?? null}))}><CartesianGrid strokeDasharray="3 5" vertical={false} stroke="#e9edf2"/><XAxis dataKey="game" axisLine={false} tickLine={false}/><YAxis axisLine={false} tickLine={false}/><Tooltip/><Line type="monotone" dataKey="a" name={player.name} stroke="#6558d9" strokeWidth={3} dot={{r:4}}/><Line type="monotone" dataKey="b" name={comparePlayer.name} stroke="#e18a43" strokeWidth={3} dot={{r:4}}/></LineChart></ResponsiveContainer></div>
              <p className="muted-note">Comparison uses sample values and is not a projection.</p>
            </div>
          )}

          {page === "Weather" && <div className="weather-grid">{WEATHER.map((g,i)=><div className="panel weather-card" key={g.game}><div className="weather-card-top"><div><div className="eyebrow">GAME {String(i+1).padStart(2,"0")}</div><h2>{g.game}</h2><p>{g.time}</p></div><span className={`weather-symbol ${g.tone}`}>{g.roof==="Dome"?"⌂":"☼"}</span></div><div className="stadium">{g.stadium} <span>{g.roof}</span></div><div className="weather-metrics"><div><small>TEMP</small><b>{g.temp}</b></div><div><small>WIND</small><b>{g.wind}</b></div><div><small>RAIN</small><b>{g.rain}</b></div></div><div className="weather-note">ⓘ {g.note}</div></div>)}</div>}

          {page === "Matchups" && <div className="panel"><div className="panel-heading"><div><div className="eyebrow">WEEKLY CONTEXT</div><h2>Matchup research</h2><p>Use this space to evaluate defensive context alongside player usage.</p></div></div><div className="matchup-list">{[["BUF","MIA","Josh Allen · QB","Passing game"],["GB","MIN","Justin Jefferson · WR","Receiving game"],["KC","LAC","Travis Kelce · TE","Receiving game"]].map((m,i)=><div className="matchup-row" key={m[0]}><div className="team-badge">{m[0]}</div><b>@</b><div className="team-badge">{m[1]}</div><div className="matchup-detail"><b>{m[2]}</b><small>{m[3]} · matchup details to be connected</small></div><span className="coming-soon">DATA PENDING</span></div>)}</div></div>}

          {page === "Overview" && <div className="lower-grid"><div className="panel quick-panel"><div className="panel-heading"><div><div className="eyebrow">QUICK ACCESS</div><h2>Research tools</h2></div></div>{[["Players","Search player stats and recent trends.","♙"],["Compare","Review two players side by side.","⇄"],["Matchups","Explore opponent context and positional matchups.","◎"],["Weather","Check conditions at NFL stadiums.","☼"]].map(([name,desc,ico])=><button className="quick-link" key={name} onClick={()=>setPage(name)}><span className="quick-icon">{ico}</span><span><b>{name}</b><small>{desc}</small></span><i>↗</i></button>)}</div><div className="panel assistant-panel"><div className="eyebrow">RESEARCH ASSISTANT</div><h2>Ask a football question</h2><p>Natural-language research can complement the structured tools when we connect a secure AI backend.</p><textarea value={question} onChange={e=>setQuestion(e.target.value)} placeholder="Example: What should I consider when choosing between two wide receivers?" /><button className="primary-button" onClick={()=>alert("The AI assistant needs a secure backend connection. We'll add that after the dashboard and data sources.")} disabled={!question.trim()}>Prepare question <span>→</span></button><small className="muted-note">AI answers are not connected in this UI preview.</small></div></div>}
        </section>
      </main>
    </div>
  );
}
