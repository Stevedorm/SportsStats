import express from 'express';
import { parse } from 'csv-parse/sync';

const app = express();
const PORT = process.env.PORT || 3001;
const cache = new Map();
const CACHE_MS = 30 * 60 * 1000;

// Approximate stadium coordinates are used only to request local weather.
// Stadium roof types prevent outdoor weather from being misapplied to domes.
const STADIUMS = {
  ARI: { name: 'State Farm Stadium', lat: 33.5276, lon: -112.2626, roof: 'Retractable' },
  ATL: { name: 'Mercedes-Benz Stadium', lat: 33.7554, lon: -84.4008, roof: 'Retractable' },
  BAL: { name: 'M&T Bank Stadium', lat: 39.2780, lon: -76.6227, roof: 'Outdoor' },
  BUF: { name: 'Highmark Stadium', lat: 42.7738, lon: -78.7870, roof: 'Outdoor' },
  CAR: { name: 'Bank of America Stadium', lat: 35.2258, lon: -80.8528, roof: 'Outdoor' },
  CHI: { name: 'Soldier Field', lat: 41.8623, lon: -87.6167, roof: 'Outdoor' },
  CIN: { name: 'Paycor Stadium', lat: 39.0954, lon: -84.5160, roof: 'Outdoor' },
  CLE: { name: 'Huntington Bank Field', lat: 41.5061, lon: -81.6995, roof: 'Outdoor' },
  DAL: { name: 'AT&T Stadium', lat: 32.7473, lon: -97.0945, roof: 'Retractable' },
  DEN: { name: 'Empower Field at Mile High', lat: 39.7439, lon: -105.0201, roof: 'Outdoor' },
  DET: { name: 'Ford Field', lat: 42.3400, lon: -83.0456, roof: 'Dome' },
  GB: { name: 'Lambeau Field', lat: 44.5013, lon: -88.0622, roof: 'Outdoor' },
  HOU: { name: 'NRG Stadium', lat: 29.6847, lon: -95.4107, roof: 'Retractable' },
  IND: { name: 'Lucas Oil Stadium', lat: 39.7601, lon: -86.1639, roof: 'Retractable' },
  JAX: { name: 'EverBank Stadium', lat: 30.3239, lon: -81.6373, roof: 'Outdoor' },
  KC: { name: 'GEHA Field at Arrowhead Stadium', lat: 39.0489, lon: -94.4839, roof: 'Outdoor' },
  LAC: { name: 'SoFi Stadium', lat: 33.9535, lon: -118.3392, roof: 'Covered' },
  LAR: { name: 'SoFi Stadium', lat: 33.9535, lon: -118.3392, roof: 'Covered' },
  LV: { name: 'Allegiant Stadium', lat: 36.0909, lon: -115.1833, roof: 'Dome' },
  MIA: { name: 'Hard Rock Stadium', lat: 25.9580, lon: -80.2389, roof: 'Open canopy' },
  MIN: { name: 'U.S. Bank Stadium', lat: 44.9738, lon: -93.2581, roof: 'Dome' },
  NE: { name: 'Gillette Stadium', lat: 42.0909, lon: -71.2643, roof: 'Outdoor' },
  NO: { name: 'Caesars Superdome', lat: 29.9511, lon: -90.0812, roof: 'Dome' },
  NYG: { name: 'MetLife Stadium', lat: 40.8135, lon: -74.0745, roof: 'Outdoor' },
  NYJ: { name: 'MetLife Stadium', lat: 40.8135, lon: -74.0745, roof: 'Outdoor' },
  PHI: { name: 'Lincoln Financial Field', lat: 39.9008, lon: -75.1675, roof: 'Outdoor' },
  PIT: { name: 'Acrisure Stadium', lat: 40.4468, lon: -80.0158, roof: 'Outdoor' },
  SEA: { name: 'Lumen Field', lat: 47.5952, lon: -122.3316, roof: 'Outdoor' },
  SF: { name: 'Levi’s Stadium', lat: 37.4030, lon: -121.9700, roof: 'Outdoor' },
  TB: { name: 'Raymond James Stadium', lat: 27.9759, lon: -82.5033, roof: 'Outdoor' },
  TEN: { name: 'Nissan Stadium', lat: 36.1665, lon: -86.7713, roof: 'Outdoor' },
  WAS: { name: 'Northwest Stadium', lat: 38.9077, lon: -76.8645, roof: 'Outdoor' }
};

async function getText(url) {
  const response = await fetch(url, { headers: { 'User-Agent': 'FantasyHQ/0.2 (local fantasy research app)' } });
  if (!response.ok) throw new Error(`Data provider returned ${response.status} for ${url}`);
  return response.text();
}

async function csvFromUrl(url, cacheKey, ttl = CACHE_MS) {
  const existing = cache.get(cacheKey);
  if (existing && Date.now() - existing.time < ttl) return existing.value;
  const text = await getText(url);
  const rows = parse(text, { columns: true, skip_empty_lines: true, relax_quotes: true, bom: true });
  cache.set(cacheKey, { time: Date.now(), value: rows });
  return rows;
}

async function playerStats(season) {
  // This is the current nflreadr release naming convention for weekly player stats.
  const url = `https://github.com/nflverse/nflverse-data/releases/download/stats_player/stats_player_week_${season}.csv`;
  return csvFromUrl(url, `stats-${season}`);
}

async function schedules() {
  const url = 'https://github.com/nflverse/nflverse-data/releases/download/schedules/games.csv';
  return csvFromUrl(url, 'schedules', 6 * 60 * 60 * 1000);
}

async function snapCounts(season) {
  const url = `https://github.com/nflverse/nflverse-data/releases/download/snap_counts/snap_counts_${season}.csv`;
  return csvFromUrl(url, `snaps-${season}`);
}

async function roster(season) {
  const url = `https://github.com/nflverse/nflverse-data/releases/download/rosters/roster_${season}.csv`;
  return csvFromUrl(url, `roster-${season}`);
}

function round2(value) {
  return Number(value.toFixed(2));
}
function num(row, ...keys) {
  for (const key of keys) {
    const value = Number(row?.[key]);
    if (row?.[key] !== undefined && row?.[key] !== '' && Number.isFinite(value)) return value;
  }
  return 0;
}
function normalizeRoof(value) {
  const roof = String(value || '').toLowerCase();
  if (!roof) return 'Unknown';
  if (roof.includes('dome')) return 'Dome';
  if (roof.includes('closed') || roof.includes('cover')) return 'Covered';
  if (roof.includes('retract')) return 'Retractable';
  if (roof.includes('outdoor') || roof === 'open') return 'Outdoor';
  return value;
}
function first(row, ...keys) {
  for (const key of keys) if (row?.[key] !== undefined && row[key] !== '') return row[key];
  return '';
}
function normalizePlayer(row) {
  return {
    id: first(row, 'player_id', 'gsis_id'),
    name: first(row, 'player_display_name', 'player_name', 'name'),
    team: first(row, 'recent_team', 'team'),
    position: first(row, 'position'),
    headshot: first(row, 'headshot_url'),
    season: num(row, 'season'),
    week: num(row, 'week')
  };
}
function fantasyPoints(row, scoring = 'ppr') {
  const supplied = scoring === 'ppr' ? row.fantasy_points_ppr : scoring === 'half' ? null : row.fantasy_points;
  if (supplied !== undefined && supplied !== '' && Number.isFinite(Number(supplied))) return Number(supplied);
  const passYds = num(row, 'passing_yards');
  const passTd = num(row, 'passing_tds');
  const ints = num(row, 'passing_interceptions', 'interceptions');
  const rushYds = num(row, 'rushing_yards');
  const rushTd = num(row, 'rushing_tds');
  const recYds = num(row, 'receiving_yards');
  const recTd = num(row, 'receiving_tds');
  const rec = num(row, 'receptions');
  const base = passYds / 25 + passTd * 4 - ints * 2 + rushYds / 10 + rushTd * 6 + recYds / 10 + recTd * 6;
  return Number((base + rec * (scoring === 'ppr' ? 1 : scoring === 'half' ? 0.5 : 0)).toFixed(2));
}

function distribution(values) {
  if (!values.length) return { games: 0, average: null, floor: null, ceiling: null, stdev: null, coefficient: null };
  const sorted = [...values].sort((a, b) => a - b);
  const mean = sorted.reduce((sum, value) => sum + value, 0) / sorted.length;
  const variance = sorted.reduce((sum, value) => sum + (value - mean) ** 2, 0) / sorted.length;
  const stdev = Math.sqrt(variance);
  const at = (p) => sorted[Math.min(sorted.length - 1, Math.max(0, Math.round((sorted.length - 1) * p)))];
  return {
    games: sorted.length,
    average: round2(mean),
    floor: round2(at(0.25)),
    ceiling: round2(at(0.9)),
    stdev: round2(stdev),
    coefficient: mean > 0 ? round2(stdev / mean) : null
  };
}

function consistencyLabel(coefficient) {
  if (coefficient == null) return '—';
  if (coefficient < 0.35) return 'Steady';
  if (coefficient < 0.55) return 'Moderate';
  return 'Volatile';
}

function gradeForRank(rank) {
  if (!rank) return { grade: '—', label: 'No matchup' };
  if (rank <= 6) return { grade: 'A', label: 'Favorable' };
  if (rank <= 14) return { grade: 'B', label: 'Slight edge' };
  if (rank <= 22) return { grade: 'C', label: 'Neutral' };
  if (rank <= 28) return { grade: 'D', label: 'Tough' };
  return { grade: 'F', label: 'Difficult' };
}

function snapPercent(snap) {
  if (!snap) return null;
  const raw = num(snap, 'offense_pct', 'offense_snap_pct');
  if (!raw && num(snap, 'offense_snaps') === 0) return 0;
  if (!raw) return null;
  return raw <= 1.5 ? round2(raw * 100) : raw;
}

function indexSnaps(snaps, rosterRows) {
  const pfrByGsis = new Map();
  for (const row of rosterRows) {
    const gsis = first(row, 'gsis_id');
    const pfr = first(row, 'pfr_id');
    if (gsis && pfr) pfrByGsis.set(gsis, pfr);
  }
  const byPfrWeek = new Map();
  for (const row of snaps) {
    const pfr = first(row, 'pfr_player_id');
    if (pfr) byPfrWeek.set(`${pfr}|${Number(row.week)}`, row);
  }
  return { pfrByGsis, byPfrWeek };
}

function snapFor(index, gsisId, week) {
  const pfr = index.pfrByGsis.get(gsisId);
  if (!pfr) return null;
  return index.byPfrWeek.get(`${pfr}|${week}`) || null;
}

function scheduleIndex(scheduleRows, season) {
  const byId = new Map();
  for (const game of scheduleRows) {
    if (Number(game.season) !== season) continue;
    byId.set(game.game_id, game);
  }
  return byId;
}

async function defenseBoard(season, scoring) {
  const cacheKey = `defense-${season}-${scoring}`;
  const existing = cache.get(cacheKey);
  if (existing && Date.now() - existing.time < CACHE_MS) return existing.value;
  const [rows, scheduleRows] = await Promise.all([playerStats(season), schedules()]);
  const played = scheduleRows.filter(game => Number(game.season) === season && String(game.game_type || '').toUpperCase() === 'REG' && game.home_score !== '');
  const gamesByTeam = new Map();
  for (const game of played) {
    for (const team of [game.home_team, game.away_team]) gamesByTeam.set(team, (gamesByTeam.get(team) || 0) + 1);
  }
  const points = new Map();
  for (const row of rows) {
    if (String(row.season_type || 'REG').toUpperCase() !== 'REG') continue;
    const position = first(row, 'position');
    const defense = first(row, 'opponent_team');
    if (!defense || !['QB', 'RB', 'WR', 'TE'].includes(position)) continue;
    const key = `${defense}|${position}`;
    points.set(key, (points.get(key) || 0) + fantasyPoints(row, scoring));
  }
  const board = {};
  for (const position of ['QB', 'RB', 'WR', 'TE']) {
    const teams = [...gamesByTeam.keys()].map(team => {
      const games = gamesByTeam.get(team) || 0;
      const total = points.get(`${team}|${position}`) || 0;
      return { team, games, points: round2(total), pointsPerGame: games ? round2(total / games) : 0 };
    }).sort((a, b) => b.pointsPerGame - a.pointsPerGame);
    teams.forEach((team, index) => { team.rank = index + 1; });
    const leagueAverage = teams.length ? round2(teams.reduce((sum, team) => sum + team.pointsPerGame, 0) / teams.length) : 0;
    board[position] = { teams, leagueAverage };
  }
  cache.set(cacheKey, { time: Date.now(), value: board });
  return board;
}

async function stadiumForecast(lat, lon, datetime) {
  const params = new URLSearchParams({
    latitude: String(lat), longitude: String(lon),
    hourly: 'temperature_2m,precipitation_probability,precipitation,rain,snowfall,wind_speed_10m,wind_gusts_10m,weather_code',
    temperature_unit: 'fahrenheit', wind_speed_unit: 'mph', precipitation_unit: 'inch',
    timezone: 'auto', forecast_days: '16'
  });
  const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`);
  if (!response.ok) throw new Error(`Open-Meteo returned ${response.status}`);
  const data = await response.json();
  const requested = datetime ? new Date(datetime) : new Date();
  const times = data.hourly?.time || [];
  let index = 0;
  let best = Infinity;
  times.forEach((time, i) => {
    const diff = Math.abs(new Date(time).getTime() - requested.getTime());
    if (diff < best) { best = diff; index = i; }
  });
  if (!times.length || best > 3 * 60 * 60 * 1000) {
    return { available: false, message: 'Kickoff is outside the current forecast window. Check again closer to game day.', source: 'Open-Meteo' };
  }
  const value = key => data.hourly?.[key]?.[index] ?? null;
  return {
    available: true, time: times[index] || null, timezone: data.timezone,
    temperatureF: value('temperature_2m'), precipitationProbability: value('precipitation_probability'),
    precipitationIn: value('precipitation'), rainIn: value('rain'), snowfallIn: value('snowfall'),
    windMph: value('wind_speed_10m'), gustMph: value('wind_gusts_10m'), weatherCode: value('weather_code'),
    source: 'Open-Meteo', updatedAt: new Date().toISOString()
  };
}

function weatherImpact(forecast, roof, position) {
  const indoor = ['Dome', 'Covered'].includes(roof);
  if (indoor) {
    return { available: false, indoor: true, label: 'Indoor', detail: 'Covered venue. Outdoor weather is not applied to the projection.', factor: 1 };
  }
  if (!forecast?.available) {
    return { available: false, indoor: false, label: 'Forecast pending', detail: forecast?.message || 'Forecast is not available yet.', factor: 1 };
  }
  const notes = [];
  let factor = 1;
  const passing = ['QB', 'WR', 'TE'].includes(position);
  if ((forecast.windMph || 0) >= 20) {
    notes.push(`Wind around ${Math.round(forecast.windMph)} mph can cut deep passing and long field goals.`);
    if (passing) factor *= 0.94;
  } else if ((forecast.windMph || 0) >= 15) {
    notes.push(`Wind around ${Math.round(forecast.windMph)} mph is a mild concern for passing and kicking.`);
    if (passing) factor *= 0.97;
  }
  if ((forecast.precipitationProbability || 0) >= 60) {
    notes.push(`Precipitation chance is ${forecast.precipitationProbability}%, which tends to favor the run.`);
    if (passing) factor *= 0.97;
    if (position === 'RB') factor *= 1.02;
  }
  if ((forecast.temperatureF ?? 70) <= 25) notes.push(`Temperature near ${Math.round(forecast.temperatureF)}°F can affect ball handling and kicking.`);
  factor = round2(Math.min(1.05, Math.max(0.9, factor)));
  const label = factor < 0.96 ? 'Passing downgrade' : factor < 1 ? 'Slight passing downgrade' : factor > 1 ? 'Slight rushing boost' : 'Neutral';
  return {
    available: true, indoor: false, label,
    detail: notes.join(' ') || 'Conditions look neutral for passing and kicking.',
    factor, temperatureF: forecast.temperatureF, windMph: forecast.windMph,
    gustMph: forecast.gustMph, precipitationProbability: forecast.precipitationProbability, source: forecast.source
  };
}

app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'Fantasy HQ API', providers: ['nflverse', 'Open-Meteo'] }));

app.get('/api/players', async (req, res) => {
  try {
    const season = Number(req.query.season) || new Date().getFullYear();
    const rows = await playerStats(season);
    const byId = new Map();
    for (const row of rows) {
      const p = normalizePlayer(row);
      if (!p.id || !p.name || !['QB', 'RB', 'WR', 'TE'].includes(p.position)) continue;
      const prev = byId.get(p.id);
      if (!prev || p.week >= prev.week) byId.set(p.id, p);
    }
    const players = [...byId.values()].sort((a, b) => a.name.localeCompare(b.name));
    res.json({ season, count: players.length, players, source: 'nflverse', updatedAt: new Date().toISOString() });
  } catch (error) {
    res.status(502).json({ error: 'Could not load NFL player data.', detail: error.message, hint: 'Check the season and your internet connection. nflverse publishes weekly files as the season progresses.' });
  }
});

app.get('/api/players/:id/gamelogs', async (req, res) => {
  try {
    const season = Number(req.query.season) || new Date().getFullYear();
    const scoring = ['ppr', 'half', 'standard'].includes(req.query.scoring) ? req.query.scoring : 'ppr';
    const [rows, snaps, rosterRows, scheduleRows] = await Promise.all([
      playerStats(season),
      snapCounts(season).catch(() => []),
      roster(season).catch(() => []),
      schedules().catch(() => [])
    ]);
    const logs = rows.filter(r => first(r, 'player_id', 'gsis_id') === req.params.id && Number(r.week) > 0)
      .sort((a, b) => Number(a.week) - Number(b.week));
    const snapsIndex = indexSnaps(snaps, rosterRows);
    const byGame = scheduleIndex(scheduleRows, season);
    const games = logs.map(r => {
      const snap = snapFor(snapsIndex, req.params.id, num(r, 'week'));
      const receptions = num(r, 'receptions');
      const carries = num(r, 'carries');
      const targets = num(r, 'targets');
      const team = first(r, 'recent_team', 'team');
      const scheduled = byGame.get(first(r, 'game_id'));
      const location = scheduled ? (scheduled.home_team === team ? 'home' : 'away') : '';
      return {
        season, week: num(r, 'week'), date: first(r, 'gameday') || scheduled?.gameday || '', opponent: first(r, 'opponent_team'), team, location,
        passingYards: num(r, 'passing_yards'), passingTD: num(r, 'passing_tds'), interceptions: num(r, 'passing_interceptions', 'interceptions'),
        carries, rushingYards: num(r, 'rushing_yards'), rushingTD: num(r, 'rushing_tds'),
        targets, receptions, receivingYards: num(r, 'receiving_yards'), receivingTD: num(r, 'receiving_tds'),
        touches: carries + receptions, opportunities: carries + targets,
        fantasyPoints: fantasyPoints(r, scoring),
        snapCount: snap ? num(snap, 'offense_snaps', 'offense_snaps_played') : null,
        snapPct: snapPercent(snap)
      };
    });
    res.json({ playerId: req.params.id, season, scoring, games, snapDataAvailable: games.some(game => game.snapCount != null), source: 'nflverse', updatedAt: new Date().toISOString() });
  } catch (error) {
    res.status(502).json({ error: 'Could not load this player’s game log.', detail: error.message });
  }
});

app.get('/api/games', async (req, res) => {
  try {
    const season = Number(req.query.season) || new Date().getFullYear();
    const rows = await schedules();
    const games = rows.filter(r => Number(r.season) === season && ['REG', 'POST'].includes(String(r.game_type || 'REG').toUpperCase()))
      .map(r => {
        const home = first(r, 'home_team');
        const away = first(r, 'away_team');
        const stadium = STADIUMS[home] || { name: first(r, 'stadium'), roof: 'Unknown' };
        const scheduleRoof = normalizeRoof(first(r, 'roof'));
        return { id: first(r, 'game_id'), season, week: num(r, 'week'), date: first(r, 'gameday'), kickoff: first(r, 'gametime'), home, away, stadium: first(r, 'stadium') || stadium.name, roof: scheduleRoof !== 'Unknown' ? scheduleRoof : stadium.roof, lat: stadium.lat, lon: stadium.lon, spread: first(r, 'spread_line'), total: first(r, 'total_line'), played: first(r, 'home_score') !== '', gameType: first(r, 'game_type') };
      }).sort((a, b) => `${a.date}${a.kickoff}`.localeCompare(`${b.date}${b.kickoff}`));
    res.json({ season, games, source: 'nflverse schedules', updatedAt: new Date().toISOString() });
  } catch (error) {
    res.status(502).json({ error: 'Could not load NFL schedules.', detail: error.message });
  }
});

app.get('/api/weather', async (req, res) => {
  try {
    const lat = Number(req.query.lat), lon = Number(req.query.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return res.status(400).json({ error: 'Valid lat and lon query parameters are required.' });
    const forecast = await stadiumForecast(lat, lon, req.query.datetime);
    res.json(forecast);
  } catch (error) {
    res.status(502).json({ error: 'Could not retrieve the weather forecast.', detail: error.message });
  }
});

app.get('/api/players/:id/outlook', async (req, res) => {
  try {
    const season = Number(req.query.season) || new Date().getFullYear();
    const scoring = ['ppr', 'half', 'standard'].includes(req.query.scoring) ? req.query.scoring : 'ppr';
    const [rows, scheduleRows, board] = await Promise.all([
      playerStats(season),
      schedules(),
      defenseBoard(season, scoring)
    ]);
    const logs = rows.filter(row => first(row, 'player_id', 'gsis_id') === req.params.id && Number(row.week) > 0)
      .sort((a, b) => Number(a.week) - Number(b.week));
    if (!logs.length) return res.status(404).json({ error: 'No season stats were found for this player.' });
    const player = normalizePlayer(logs[logs.length - 1]);
    const byGame = scheduleIndex(scheduleRows, season);
    const points = logs.map(row => fantasyPoints(row, scoring));
    const homePoints = [];
    const awayPoints = [];
    for (const row of logs) {
      const scheduled = byGame.get(first(row, 'game_id'));
      const team = first(row, 'recent_team', 'team');
      const value = fantasyPoints(row, scoring);
      if (!scheduled) continue;
      if (scheduled.home_team === team) homePoints.push(value);
      else awayPoints.push(value);
    }
    const upcoming = scheduleRows
      .filter(game => Number(game.season) === season && (game.home_team === player.team || game.away_team === player.team) && game.home_score === '' && ['REG', 'POST'].includes(String(game.game_type || '').toUpperCase()))
      .sort((a, b) => `${a.gameday}${a.gametime}`.localeCompare(`${b.gameday}${b.gametime}`))[0] || null;
    let nextGame = null;
    let defense = null;
    let versus = [];
    let weather = { available: false, indoor: false, label: 'No upcoming game', detail: 'The schedule has no remaining game for this team.', factor: 1 };
    if (upcoming) {
      const opponent = upcoming.home_team === player.team ? upcoming.away_team : upcoming.home_team;
      const stadium = STADIUMS[upcoming.home_team] || {};
      const roof = normalizeRoof(upcoming.roof) !== 'Unknown' ? normalizeRoof(upcoming.roof) : (stadium.roof || 'Unknown');
      nextGame = {
        id: upcoming.game_id, week: Number(upcoming.week), date: upcoming.gameday, kickoff: upcoming.gametime,
        opponent, location: upcoming.home_team === player.team ? 'home' : 'away',
        home: upcoming.home_team, away: upcoming.away_team,
        stadium: upcoming.stadium || stadium.name || '', roof,
        spread: upcoming.spread_line || null, total: upcoming.total_line || null,
        lat: stadium.lat ?? null, lon: stadium.lon ?? null
      };
      const ranked = board[player.position]?.teams.find(team => team.team === opponent);
      defense = ranked ? { ...ranked, leagueAverage: board[player.position].leagueAverage, position: player.position, ...gradeForRank(ranked.rank) } : null;
      versus = logs.filter(row => first(row, 'opponent_team') === opponent).map(row => ({
        week: num(row, 'week'),
        fantasyPoints: round2(fantasyPoints(row, scoring)),
        passingYards: num(row, 'passing_yards'),
        rushingYards: num(row, 'rushing_yards'),
        receivingYards: num(row, 'receiving_yards'),
        targets: num(row, 'targets'),
        carries: num(row, 'carries')
      }));
      let forecast = null;
      if (nextGame.lat != null && !['Dome', 'Covered'].includes(roof)) {
        const when = nextGame.date && nextGame.kickoff ? new Date(`${nextGame.date}T${nextGame.kickoff}:00-05:00`).toISOString() : new Date().toISOString();
        forecast = await stadiumForecast(nextGame.lat, nextGame.lon, when).catch(error => ({ available: false, message: error.message }));
      }
      weather = weatherImpact(forecast, roof, player.position);
    }
    const seasonSplit = distribution(points);
    const recent = distribution(points.slice(-5));
    const baseline = (recent.average ?? 0) * 0.65 + (seasonSplit.average ?? 0) * 0.35;
    const matchupFactor = defense?.leagueAverage ? round2(Math.min(1.18, Math.max(0.82, defense.pointsPerGame / defense.leagueAverage))) : 1;
    const adjusted = round2(baseline * matchupFactor * (weather.factor || 1));
    res.json({
      player, season, scoring, nextGame, defense, weather, versus,
      rankings: board[player.position]?.teams || [],
      leagueAverage: board[player.position]?.leagueAverage ?? null,
      splits: {
        season: seasonSplit,
        recent5: recent,
        home: distribution(homePoints),
        away: distribution(awayPoints),
        versusOpponent: distribution(versus.map(game => game.fantasyPoints))
      },
      projection: {
        baseline: round2(baseline),
        matchupFactor,
        weatherFactor: weather.factor || 1,
        adjusted,
        floor: recent.floor ?? seasonSplit.floor,
        ceiling: recent.ceiling ?? seasonSplit.ceiling,
        consistency: seasonSplit.coefficient,
        consistencyLabel: consistencyLabel(seasonSplit.coefficient)
      },
      method: 'The baseline blends the last five games (65%) with the season average (35%). It is then scaled by how many fantasy points the opponent allows to this position versus the league average, capped between 0.82 and 1.18. Outdoor wind or precipitation can apply a small extra factor.',
      source: 'nflverse',
      updatedAt: new Date().toISOString()
    });
  } catch (error) {
    res.status(502).json({ error: 'Could not build this matchup outlook.', detail: error.message });
  }
});

app.listen(PORT, () => console.log(`Fantasy HQ API listening on http://localhost:${PORT}`));
