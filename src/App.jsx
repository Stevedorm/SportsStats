import { useEffect, useMemo, useState } from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, LineChart, Line } from 'recharts';
import './App.css';

const NAV = [['Overview','◫'],['Players','♙'],['Compare','⇄'],['Matchups','◎'],['Weather','☼']];
const RANGES = {'Last 3':3,'Last 5':5,'Last 10':10,'Season':99};
const fmt = (v, d=1) => Number(v || 0).toFixed(d);
const avg = values => values.length ? values.reduce((a,b)=>a+b,0)/values.length : 0;
const pretty = s => s == null || s === '' ? '—' : s;

export default function App(){
  const [page,setPage]=useState('Overview');
  const [season,setSeason]=useState(2026);
  const [players,setPlayers]=useState([]);
  const [playerId,setPlayerId]=useState('');
  const [compareId,setCompareId]=useState('');
  const [logs,setLogs]=useState([]);
  const [compareLogs,setCompareLogs]=useState([]);
  const [games,setGames]=useState([]);
  const [weather,setWeather]=useState({});
  const [query,setQuery]=useState('');
  const [position,setPosition]=useState('All');
  const [range,setRange]=useState('Last 5');
  const [stat,setStat]=useState('Fantasy points');
  const [scoring,setScoring]=useState('ppr');
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState('');
  const [assistantQuestion,setAssistantQuestion]=useState('');
  const [assistantMessage,setAssistantMessage]=useState('');

  useEffect(()=>{loadPlayers();loadGames();},[season]);
  useEffect(()=>{if(playerId)loadLogs(playerId,setLogs);},[playerId,season,scoring]);
  useEffect(()=>{if(compareId)loadLogs(compareId,setCompareLogs);},[compareId,season,scoring]);

  async function loadPlayers(){
    setLoading(true);setError('');
    try{const r=await fetch(`/api/players?season=${season}`);const d=await r.json();if(!r.ok)throw new Error(d.detail||d.error);setPlayers(d.players||[]);setPlayerId(old=>old&&d.players.some(p=>p.id===old)?old:(d.players[0]?.id||''));}
    catch(e){setError(`NFL data could not be loaded: ${e.message}`);setPlayers([]);}finally{setLoading(false);}
  }
  async function loadLogs(id,setter){try{const r=await fetch(`/api/players/${encodeURIComponent(id)}/gamelogs?season=${season}&scoring=${scoring}`);const d=await r.json();if(!r.ok)throw new Error(d.detail||d.error);setter(d.games||[]);}catch(e){setError(e.message);setter([]);}}
  async function loadGames(){try{const r=await fetch(`/api/games?season=${season}`);const d=await r.json();if(!r.ok)throw new Error(d.detail||d.error);setGames(d.games||[]);}catch(e){setError(`Schedule: ${e.message}`);setGames([]);}}

  const filtered=useMemo(()=>players.filter(p=>(position==='All'||p.position===position)&&`${p.name} ${p.team}`.toLowerCase().includes(query.toLowerCase())),[players,position,query]);
  const player=players.find(p=>p.id===playerId);
  const comparePlayer=players.find(p=>p.id===compareId);
  const currentLogs=logs.slice(-RANGES[range]);
  const selectedStat=stat;
  const metricMap={
    'Fantasy points':r=>r.fantasyPoints,'Passing yards':r=>r.passingYards,'Passing TDs':r=>r.passingTD,'Interceptions':r=>r.interceptions,
    'Carries':r=>r.carries,'Rushing yards':r=>r.rushingYards,'Rushing TDs':r=>r.rushingTD,'Targets':r=>r.targets,
    'Receptions':r=>r.receptions,'Receiving yards':r=>r.receivingYards,'Receiving TDs':r=>r.receivingTD,'Snap count':r=>r.snapCount,'Snap %':r=>r.snapPct
  };
  const chartData=currentLogs.map(g=>({week:`W${g.week}`,value:metricMap[selectedStat]?.(g)||0}));
  const chartValues=chartData.map(x=>x.value);
  const compareData=compareLogs.slice(-RANGES[range]);
  const compareAverage=avg(compareData.map(g=>metricMap[selectedStat]?.(g)||0));
  const average=avg(chartValues), high=chartValues.length?Math.max(...chartValues):0, low=chartValues.length?Math.min(...chartValues):0;
  const statOptions=player?.position==='QB'?['Fantasy points','Passing yards','Passing TDs','Interceptions','Carries','Rushing yards','Snap count','Snap %']:player?.position==='RB'?['Fantasy points','Carries','Rushing yards','Rushing TDs','Targets','Receptions','Receiving yards','Snap count','Snap %']:['Fantasy points','Targets','Receptions','Receiving yards','Receiving TDs','Rushing yards','Snap count','Snap %'];

  async function loadWeatherForGame(game){
    if(!game.lat||!game.lon)return;
    try{const when=game.date&&game.kickoff?new Date(`${game.date}T${game.kickoff}:00-05:00`).toISOString():new Date().toISOString();const r=await fetch(`/api/weather?lat=${game.lat}&lon=${game.lon}&datetime=${encodeURIComponent(when)}`);const d=await r.json();if(r.ok)setWeather(old=>({...old,[game.id]:d}));}
    catch(e){console.warn('Weather unavailable',e);}
  }
  useEffect(()=>{if(page==='Weather'){games.filter(g=>g.lat&&g.lon).slice(0,24).forEach(loadWeatherForGame);}},[page,games]);

  const upcomingGames=games.filter(g=>g.date&&new Date(`${g.date}T23:59:00`)>=new Date()).slice(0,24);
  const weeklyPoints=logs.reduce((s,g)=>s+g.fantasyPoints,0);
  const snapCoverage=logs.filter(g=>g.snapCount>0).length;
  const projection=logs.length?avg(logs.slice(-5).map(g=>g.fantasyPoints))*.65+avg(logs.map(g=>g.fantasyPoints))*.35:0;
  const matchupGrade=projection>=18?'A':projection>=14?'B':projection>=10?'C':projection>0?'D':'—';

  return <div className="app-shell">
    <aside className="sidebar"><div className="brand"><div className="brand-mark">F</div><div><strong>FANTASY<span>HQ</span></strong><small>FOOTBALL INTELLIGENCE</small></div></div><div className="side-label">WORKSPACE</div><nav>{NAV.map(([label,icon])=><button key={label} className={`nav-item ${page===label?'active':''}`} onClick={()=>setPage(label)}><span className="nav-icon">{icon}</span>{label}{label==='Players'&&<span className="nav-count">{players.length||'—'}</span>}</button>)}</nav><div className="sidebar-bottom"><div className="season-card"><div className="season-dot"/><div><b>{season} Season</b><small>nflverse data feed</small></div></div><div className="profile"><div className="avatar">FF</div><div><b>Fantasy Manager</b><small>Personal workspace</small></div></div></div></aside>
    <main className="main"><header className="topbar"><div className="breadcrumb">WORKSPACE <span>/</span> <b>{page.toUpperCase()}</b></div><div className="top-actions"><span className={`live-dot ${loading?'loading':''}`}/><span>{loading?'Loading data':'NFL data connection'}</span><select className="season-select" value={season} onChange={e=>setSeason(Number(e.target.value))}><option value="2026">2026 Season</option><option value="2025">2025 Season</option><option value="2024">2024 Season</option></select></div></header>
      <section className="content"><div className="page-heading"><div><div className="eyebrow">SUNDAY RESEARCH DESK</div><h1>{page==='Overview'?'Your fantasy command center':page}</h1><p>{page==='Overview'?'Real player production, game conditions, and fantasy decision support.':page==='Players'?'Search the NFL player database and inspect weekly game logs.':page==='Compare'?'Compare real player production over the same scoring period.':page==='Weather'?'Forecasts for NFL stadiums, matched to scheduled kickoff windows.':'Build context around player production and projected fantasy output.'}</p></div><div className="week-pill">◷ &nbsp; LIVE DATA FEEDS <b>·</b> {season}</div></div>
      {error&&<div className="error-banner"><b>Data connection issue</b><span>{error}</span><button onClick={()=>{loadPlayers();loadGames();}}>Retry</button></div>}
      <div className="data-banner"><span>ⓘ</span><div><b>Data sources connected</b><small>Player stats and schedules: nflverse. Weather: Open-Meteo. Snap counts are shown when a matching nflverse snap-count record is available.</small></div><a href="https://nflverse.com/data.html" target="_blank" rel="noreferrer">Source details ↗</a></div>

      {(page==='Overview'||page==='Players')&&<><div className="metric-grid"><div className="metric-card"><div className="metric-top"><span>PLAYERS IN DATABASE</span><span className="metric-icon purple">♙</span></div><strong>{players.length||'—'}</strong><small>Skill-position players · {season}</small></div><div className="metric-card"><div className="metric-top"><span>PLAYER GAME LOGS</span><span className="metric-icon blue">▥</span></div><strong>{logs.length||'—'}</strong><small>{player?.name||'Select a player'} weekly records</small></div><div className="metric-card"><div className="metric-top"><span>FANTASY POINTS</span><span className="metric-icon green">⌁</span></div><strong>{logs.length?fmt(weeklyPoints,1):'—'}</strong><small>{scoring.toUpperCase()} season total</small></div><div className="metric-card"><div className="metric-top"><span>SNAP DATA COVERAGE</span><span className="metric-icon amber">◉</span></div><strong>{logs.length?`${snapCoverage}/${logs.length}`:'—'}</strong><small>Games with snap count records</small></div></div>
      <div className="panel player-panel"><div className="panel-heading"><div><div className="eyebrow">PLAYER EXPLORER</div><h2>Performance trends</h2><p>Choose a player, scoring format, statistic and game range.</p></div><span className="panel-tag">NFLVERSE DATA</span></div>
        <div className="filters"><label className="search-field"><span>⌕</span><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search player or team..."/></label><label className="select-wrap"><span>POSITION</span><select value={position} onChange={e=>setPosition(e.target.value)}><option>All</option>{['QB','RB','WR','TE'].map(x=><option key={x}>{x}</option>)}</select></label><label className="select-wrap player-select"><span>PLAYER</span><select value={playerId} onChange={e=>setPlayerId(e.target.value)}>{filtered.map(p=><option key={p.id} value={p.id}>{p.name} · {p.team}</option>)}</select></label><label className="select-wrap"><span>STATISTIC</span><select value={statOptions.includes(stat)?stat:statOptions[0]} onChange={e=>setStat(e.target.value)}>{statOptions.map(s=><option key={s}>{s}</option>)}</select></label><label className="select-wrap"><span>SCORING</span><select value={scoring} onChange={e=>setScoring(e.target.value)}><option value="ppr">PPR</option><option value="half">Half PPR</option><option value="standard">Standard</option></select></label><div className="range-switch">{Object.keys(RANGES).map(r=><button key={r} className={range===r?'chosen':''} onClick={()=>setRange(r)}>{r}</button>)}</div></div>
        {!filtered.length&&<div className="empty-state">{loading?'Loading players…':'No players match this filter. Try another name or position.'}</div>}
        {player&&<><div className="player-summary"><div className="player-identity"><div className="player-avatar">{player.position}</div><div><h3>{player.name}</h3><span>{player.team} <i>·</i> {player.position} <i>·</i> {season} season</span></div></div><div className="summary-stat"><small>PER-GAME AVG.</small><b>{fmt(average)}</b><span>{stat}</span></div><div className="summary-stat"><small>HIGH</small><b>{fmt(high)}</b><span>Selected range</span></div><div className="summary-stat"><small>LOW</small><b>{fmt(low)}</b><span>Selected range</span></div></div>
        <div className="chart-title"><div><b>{stat}</b><small>{player.name} · {range.toLowerCase()} · {season}</small></div><span className="chart-legend"><i/> WEEKLY TOTAL</span></div><div className="chart-wrap"><ResponsiveContainer width="100%" height="100%"><BarChart data={chartData} margin={{top:12,right:12,left:-18,bottom:0}}><CartesianGrid strokeDasharray="3 5" vertical={false} stroke="#e9edf2"/><XAxis dataKey="week" axisLine={false} tickLine={false}/><YAxis axisLine={false} tickLine={false}/><Tooltip formatter={v=>[fmt(v,1),stat]}/><Bar dataKey="value" fill="#6558d9" radius={[6,6,0,0]} maxBarSize={48}/></BarChart></ResponsiveContainer></div><div className="chart-foot"><span>{currentLogs.length} games in selected window · source: nflverse</span><span>Average: <b>{fmt(average)}</b></span></div>
        <div className="table-scroll"><table className="stats-table"><thead><tr><th>WEEK</th><th>OPP</th><th>PASS YDS</th><th>CARRIES</th><th>RUSH YDS</th><th>TARGETS</th><th>REC</th><th>REC YDS</th><th>FANTASY</th><th>SNAPS</th></tr></thead><tbody>{currentLogs.map(g=><tr key={`${g.season}-${g.week}`}><td>W{g.week}</td><td>{pretty(g.opponent)}</td><td>{g.passingYards||'—'}</td><td>{g.carries||'—'}</td><td>{g.rushingYards||'—'}</td><td>{g.targets||'—'}</td><td>{g.receptions||'—'}</td><td>{g.receivingYards||'—'}</td><td><b>{fmt(g.fantasyPoints)}</b></td><td>{g.snapCount||'—'}</td></tr>)}</tbody></table></div></>}
      </div></>}

      {page==='Compare'&&<div className="panel compare-panel"><div className="panel-heading"><div><div className="eyebrow">HEAD-TO-HEAD</div><h2>Player comparison</h2><p>Use the same scoring format and game range to compare real game logs.</p></div></div><div className="compare-selects"><label className="select-wrap"><span>PLAYER A</span><select value={playerId} onChange={e=>setPlayerId(e.target.value)}>{players.map(p=><option key={p.id} value={p.id}>{p.name} · {p.team}</option>)}</select></label><div className="versus">VS</div><label className="select-wrap"><span>PLAYER B</span><select value={compareId} onChange={e=>setCompareId(e.target.value)}>{players.filter(p=>p.id!==playerId).map(p=><option key={p.id} value={p.id}>{p.name} · {p.team}</option>)}</select></label><label className="select-wrap"><span>SCORING</span><select value={scoring} onChange={e=>setScoring(e.target.value)}><option value="ppr">PPR</option><option value="half">Half PPR</option><option value="standard">Standard</option></select></label></div><div className="compare-cards"><div><small>{player?.name||'Player A'}</small><b>{fmt(avg(logs.slice(-RANGES[range]).map(g=>g.fantasyPoints)))}</b><span>Average fantasy points · {scoring.toUpperCase()}</span></div><div><small>{comparePlayer?.name||'Player B'}</small><b>{fmt(compareLogs.length?avg(compareData.map(g=>g.fantasyPoints)):0)}</b><span>Average fantasy points · {scoring.toUpperCase()}</span></div></div><div className="chart-wrap compare-chart"><ResponsiveContainer width="100%" height="100%"><LineChart data={logs.slice(-RANGES[range]).map((g,i)=>({week:`W${g.week}`,a:g.fantasyPoints,b:compareData[i]?.fantasyPoints??null}))}><CartesianGrid strokeDasharray="3 5" vertical={false} stroke="#e9edf2"/><XAxis dataKey="week" axisLine={false} tickLine={false}/><YAxis axisLine={false} tickLine={false}/><Tooltip/><Line type="monotone" dataKey="a" name={player?.name||'Player A'} stroke="#6558d9" strokeWidth={3} dot={{r:4}}/><Line type="monotone" dataKey="b" name={comparePlayer?.name||'Player B'} stroke="#e18a43" strokeWidth={3} dot={{r:4}}/></LineChart></ResponsiveContainer></div><p className="muted-note">Comparison is based on recorded weekly fantasy points, not a forward-looking projection.</p></div>}

      {page==='Weather'&&<><div className="weather-intro"><b>Upcoming schedule</b><span>Forecast hour is matched as closely as possible to kickoff. Forecast range is limited to Open-Meteo’s available forecast window.</span></div><div className="weather-grid">{upcomingGames.map(g=>{const w=weather[g.id];const indoor=['Dome','Covered'].includes(g.roof);return <div className="panel weather-card" key={g.id}><div className="weather-card-top"><div><div className="eyebrow">WEEK {g.week} · {g.date||'Date TBD'}</div><h2>{g.away} @ {g.home}</h2><p>{g.kickoff||'Kickoff TBD'} ET</p></div><span className="weather-symbol">{indoor?'⌂':'☼'}</span></div><div className="stadium">{g.stadium}<span>{g.roof}</span></div>{indoor?<div className="weather-note">Indoor / covered venue. Outdoor weather is not applied to player projections.</div>:<><div className="weather-metrics"><div><small>TEMP</small><b>{w?.available && w.temperatureF!=null?`${Math.round(w.temperatureF)}°F`:'—'}</b></div><div><small>WIND</small><b>{w?.available && w.windMph!=null?`${Math.round(w.windMph)} mph`:'—'}</b></div><div><small>RAIN CHANCE</small><b>{w?.available && w.precipitationProbability!=null?`${w.precipitationProbability}%`:'—'}</b></div></div><div className="weather-note">{w?.available?`Forecast for ${w.time} · gusts ${Math.round(w.gustMph||0)} mph · ${w.source}`:w?.message||'Loading stadium forecast…'}</div></>}</div>})}</div>{!upcomingGames.length&&<div className="panel empty-state">No upcoming scheduled games were returned for {season}. Try another season.</div>}</>}

      {page==='Matchups'&&<div className="lower-grid"><div className="panel"><div className="panel-heading"><div><div className="eyebrow">PLAYER OUTLOOK</div><h2>Quick projection model</h2><p>Baseline estimate from this player's recent and season-long fantasy scoring.</p></div></div>{player&&<><div className="projection-number"><b>{fmt(projection)}</b><span>Estimated fantasy points · {scoring.toUpperCase()}</span></div><div className="projection-row"><span>Recent 5-game average</span><b>{fmt(avg(logs.slice(-5).map(g=>g.fantasyPoints)))}</b></div><div className="projection-row"><span>Season average</span><b>{fmt(avg(logs.map(g=>g.fantasyPoints)))}</b></div><div className="projection-row"><span>Simple baseline grade</span><b>{matchupGrade}</b></div><p className="muted-note">This is a transparent baseline, not a validated predictive model. Opponent-adjusted matchup ratings are the next modeling step.</p></>}</div><div className="panel"><div className="eyebrow">START / SIT WORKSPACE</div><h2>Compare a lineup decision</h2><p className="assistant-copy">Choose the two players in the Compare section. We'll add opponent defensive rankings, injury context, and weather adjustments after the underlying datasets are connected.</p><button className="primary-button" onClick={()=>setPage('Compare')}>Open player comparison →</button></div></div>}

      {page==='Overview'&&<div className="lower-grid"><div className="panel quick-panel"><div className="panel-heading"><div><div className="eyebrow">QUICK ACCESS</div><h2>Research tools</h2></div></div>{[['Players','Search NFL player stats and weekly logs.','♙'],['Compare','Compare fantasy production side by side.','⇄'],['Matchups','Review a baseline player outlook.','◎'],['Weather','Check stadium forecasts for upcoming games.','☼']].map(([name,desc,icon])=><button className="quick-link" key={name} onClick={()=>setPage(name)}><span className="quick-icon">{icon}</span><span><b>{name}</b><small>{desc}</small></span><i>↗</i></button>)}</div><div className="panel assistant-panel"><div className="eyebrow">RESEARCH ASSISTANT · NEXT ITERATION</div><h2>AI-powered football analysis</h2><p>We'll connect an AI assistant after the data and projection layers are stable, so its answers can cite actual game logs and matchup inputs.</p><textarea value={assistantQuestion} onChange={e=>setAssistantQuestion(e.target.value)} placeholder="Example: Compare these two receivers for this week…"/><button className="primary-button" disabled={!assistantQuestion.trim()} onClick={()=>setAssistantMessage('AI analysis is not connected yet. The question is saved in this screen only; we will connect it to the verified data layer in a later phase.')}>Prepare analysis →</button>{assistantMessage&&<small className="muted-note">{assistantMessage}</small>}</div></div>}
      <footer className="data-footer">NFL statistics provided by nflverse (CC BY 4.0). Weather provided by Open-Meteo. Always verify late injury news and official game status before lineup decisions.</footer>
      </section></main></div>;
}
