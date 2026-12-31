import { useState } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ReferenceLine, ResponsiveContainer } from "recharts";

async function askClaude(prompt) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-6",
      max_tokens: 1000,
      messages: [{ role: "user", content: `Today is ${new Date().toDateString()}. Use web search for current NFL information. Never guess or invent numbers; use null or "unknown" if not found. ${prompt}` }],
      tools: [{ type: "web_search_20250305", name: "web_search" }],
    }),
  });
  if (!res.ok) throw new Error("The request failed. Try again in a moment.");
  const data = await res.json();
  const text = data.content.filter(b => b.type === "text").map(b => b.text).join("");
  if (data.stop_reason === "max_tokens") throw new Error("The answer was cut off. Try a narrower request.");
  return text;
}

function parseJSON(text) {
  try {
    return JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
  } catch {
    throw new Error("Couldn’t read the results. Try again.");
  }
}

const STATS = ["receiving yards", "receptions", "rushing yards", "passing yards", "total touchdowns", "passing touchdowns"];
const field = "border border-slate-400 rounded px-3 py-2 bg-white text-slate-900";
const button = "rounded px-4 py-2 bg-green-800 text-white font-semibold disabled:opacity-50";

export default function App() {
  const [tab, setTab] = useState("Weather");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [games, setGames] = useState([]);
  const [half, setHalf] = useState("");
  const [player, setPlayer] = useState("");
  const [stat, setStat] = useState(STATS[0]);
  const [span, setSpan] = useState(5);
  const [line, setLine] = useState("");
  const [trend, setTrend] = useState(null);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");

  async function run(task) {
    setBusy(true); setError("");
    try { await task(); } catch (e) { setError(e.message); }
    setBusy(false);
  }

  const loadWeather = (part) => run(async () => {
    const which = part === "early" ? "the first half (by kickoff order)" : "the second half (by kickoff order)";
    const out = parseJSON(await askClaude(`List ${which} of this NFL week's games with the kickoff-time forecast at each stadium. Reply with only JSON, very brief: {"games":[{"game":"BUF at MIA","when":"Sun 1:00 ET","roof":"outdoor|dome|retractable","temp":"F","wind":"mph","rain":"%"}]}`));
    setGames(out.games || []); setHalf(part);
  });

  const loadTrend = () => run(async () => {
    setTrend(null);
    setTrend(parseJSON(await askClaude(`Find ${player}'s ${stat} in each of his last ${span} games played. Reply with only JSON, oldest first: {"player":"","games":[{"label":"Wk 1 vs NYJ","value":0}],"source":"","note":"one sentence on injury status or role"}`)));
  });

  const ask = () => run(async () => {
    setAnswer("");
    setAnswer(await askClaude(`Answer in under 200 words, plain text, naming sources. Separate facts from your projection. Question: ${question}`));
  });

  const values = (trend?.games || []).map(g => g.value).filter(v => typeof v === "number");
  const avg = values.length ? (values.reduce((a, b) => a + b, 0) / values.length).toFixed(1) : null;
  const hits = line !== "" ? values.filter(v => v > Number(line)).length : null;

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 p-4">
      <div className="max-w-2xl mx-auto">
        <h1 className="text-3xl font-black text-green-900">Sunday research desk</h1>
        <div className="flex gap-4 my-4 border-b-2 border-green-800">
          {["Weather", "Player trends", "Ask"].map(t => (
            <button key={t} onClick={() => { setTab(t); setError(""); }} className={`py-2 font-semibold ${tab === t ? "text-green-800 border-b-4 border-green-800" : "text-slate-500"}`}>{t}</button>
          ))}
        </div>

        {tab === "Weather" && (
          <div>
            <div className="flex gap-2 flex-wrap">
              <button className={button} disabled={busy} onClick={() => loadWeather("early")}>Get early games</button>
              <button className={button} disabled={busy} onClick={() => loadWeather("late")}>Get late games</button>
            </div>
            {half && !games.length && <p className="mt-3">No games found.</p>}
            {games.map((g, i) => (
              <div key={i} className="bg-white border-l-4 border-green-800 p-3 mt-2">
                <div className="flex justify-between gap-2"><strong>{g.game}</strong><span>{g.when}</span></div>
                <div className="text-sm">{g.roof}, {g.temp ?? "?"}°F, wind {g.wind ?? "?"} mph, rain {g.rain ?? "?"}%</div>
                {g.roof === "outdoor" && parseFloat(g.wind) >= 15 && <div className="text-sm font-semibold text-amber-700">Windy: check passing and kicking props</div>}
              </div>
            ))}
          </div>
        )}

        {tab === "Player trends" && (
          <div>
            <div className="flex gap-2 flex-wrap">
              <input className={field} placeholder="Player name" value={player} onChange={e => setPlayer(e.target.value)} />
              <select className={field} value={stat} onChange={e => setStat(e.target.value)}>{STATS.map(s => <option key={s}>{s}</option>)}</select>
              <select className={field} value={span} onChange={e => setSpan(Number(e.target.value))}>{[3, 5, 10].map(n => <option key={n} value={n}>Last {n} games</option>)}</select>
              <input className={field + " w-32"} type="number" placeholder="Prop line" value={line} onChange={e => setLine(e.target.value)} />
              <button className={button} disabled={busy || !player.trim()} onClick={loadTrend}>Show trend</button>
            </div>
            {trend && (
              <div className="bg-white p-3 mt-3">
                <strong>{trend.player}, {stat}</strong>
                <p>{avg === null ? "No numbers found." : `Average ${avg} over ${values.length} games.`}{hits !== null && values.length > 0 && ` Over ${line} in ${hits} of ${values.length}.`}</p>
                <div className="h-64">
                  <ResponsiveContainer>
                    <BarChart data={trend.games}>
                      <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                      <YAxis width={32} />
                      <Tooltip />
                      <Bar dataKey="value" name={stat} fill="#166534" />
                      {line !== "" && <ReferenceLine y={Number(line)} stroke="#b45309" strokeWidth={2} />}
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <p className="text-sm">{trend.note}</p>
                <p className="text-sm text-slate-500">Source: {trend.source}</p>
              </div>
            )}
          </div>
        )}

        {tab === "Ask" && (
          <div>
            <textarea className={field + " w-full"} rows={3} placeholder="Who should I start at flex this week?" value={question} onChange={e => setQuestion(e.target.value)} />
            <button className={button} disabled={busy || !question.trim()} onClick={ask}>Ask</button>
            {answer && <p className="bg-white p-3 mt-3 whitespace-pre-wrap">{answer}</p>}
          </div>
        )}

        {busy && <p className="mt-3" role="status">Searching. This can take a little while.</p>}
        {error && <p className="mt-3 text-red-700" role="alert">{error}</p>}
        <p className="mt-6 text-sm text-slate-500">Numbers come from AI web search and can be wrong or out of date. Check them before placing a bet.</p>
      </div>
    </div>
  );
}
