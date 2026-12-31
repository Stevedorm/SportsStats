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

function num(row, ...keys) {
  for (const key of keys) {
    const value = Number(row?.[key]);
    if (row?.[key] !== undefined && row?.[key] !== '' && Number.isFinite(value)) return value;
  }
  return 0;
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
  const ints = num(row, 'interceptions');
  const rushYds = num(row, 'rushing_yards');
  const rushTd = num(row, 'rushing_tds');
  const recYds = num(row, 'receiving_yards');
  const recTd = num(row, 'receiving_tds');
  const rec = num(row, 'receptions');
  const base = passYds / 25 + passTd * 4 - ints * 2 + rushYds / 10 + rushTd * 6 + recYds / 10 + recTd * 6;
  return Number((base + rec * (scoring === 'ppr' ? 1 : scoring === 'half' ? 0.5 : 0)).toFixed(2));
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
    const [rows, snaps] = await Promise.all([
      playerStats(season),
      snapCounts(season).catch(() => [])
    ]);
    const logs = rows.filter(r => first(r, 'player_id', 'gsis_id') === req.params.id && Number(r.week) > 0)
      .sort((a, b) => Number(a.week) - Number(b.week));
    const snapRows = snaps.filter(r => first(r, 'player', 'player_id', 'gsis_id') === req.params.id || (first(r, 'pfr_player_name') && first(r, 'pfr_player_name') === first(logs[0] || {}, 'player_display_name', 'player_name')));
    const snapByWeek = new Map(snapRows.map(r => [Number(r.week), r]));
    const games = logs.map(r => {
      const snap = snapByWeek.get(Number(r.week));
      const receptions = num(r, 'receptions');
      const points = fantasyPoints(r, scoring);
      return {
        season, week: num(r, 'week'), date: first(r, 'gameday'), opponent: first(r, 'opponent_team'), team: first(r, 'recent_team'),
        passingYards: num(r, 'passing_yards'), passingTD: num(r, 'passing_tds'), interceptions: num(r, 'interceptions'),
        carries: num(r, 'carries'), rushingYards: num(r, 'rushing_yards'), rushingTD: num(r, 'rushing_tds'),
        targets: num(r, 'targets'), receptions, receivingYards: num(r, 'receiving_yards'), receivingTD: num(r, 'receiving_tds'),
        fantasyPoints: points, snapCount: num(snap, 'offense_snaps', 'offense_snaps_played'), snapPct: num(snap, 'offense_pct', 'offense_snap_pct')
      };
    });
    res.json({ playerId: req.params.id, season, scoring, games, snapDataAvailable: snapRows.length > 0, source: 'nflverse', updatedAt: new Date().toISOString() });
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
        return { id: first(r, 'game_id'), season, week: num(r, 'week'), date: first(r, 'gameday'), kickoff: first(r, 'gametime'), home, away, stadium: stadium.name, roof: stadium.roof, lat: stadium.lat, lon: stadium.lon, gameType: first(r, 'game_type'), status: first(r, 'game_type') };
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
    const params = new URLSearchParams({ latitude: String(lat), longitude: String(lon), hourly: 'temperature_2m,precipitation_probability,precipitation,rain,snowfall,wind_speed_10m,wind_gusts_10m,weather_code', temperature_unit: 'fahrenheit', wind_speed_unit: 'mph', precipitation_unit: 'inch', timezone: 'auto', forecast_days: '16' });
    const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`);
    if (!response.ok) throw new Error(`Open-Meteo returned ${response.status}`);
    const data = await response.json();
    const requested = req.query.datetime ? new Date(req.query.datetime) : new Date();
    const times = data.hourly?.time || [];
    let index = 0, best = Infinity;
    times.forEach((time, i) => { const diff = Math.abs(new Date(time).getTime() - requested.getTime()); if (diff < best) { best = diff; index = i; } });
    if (best > 3 * 60 * 60 * 1000) {
      return res.json({ available: false, message: 'Kickoff is outside the current forecast window. Check again closer to game day.', source: 'Open-Meteo' });
    }
    const value = key => data.hourly?.[key]?.[index] ?? null;
    res.json({ available: true, time: times[index] || null, timezone: data.timezone, temperatureF: value('temperature_2m'), precipitationProbability: value('precipitation_probability'), precipitationIn: value('precipitation'), rainIn: value('rain'), snowfallIn: value('snowfall'), windMph: value('wind_speed_10m'), gustMph: value('wind_gusts_10m'), weatherCode: value('weather_code'), source: 'Open-Meteo', updatedAt: new Date().toISOString() });
  } catch (error) {
    res.status(502).json({ error: 'Could not retrieve the weather forecast.', detail: error.message });
  }
});

app.listen(PORT, () => console.log(`Fantasy HQ API listening on http://localhost:${PORT}`));
