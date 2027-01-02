// Teams: how many tests a few models cover together. Links look like #teams/<model>+<model>.
const TEAM_MAX = 6, TEAM_FIELD = 8;
let teamPool = "all", teamPick = { all: null, open: null }, teamAll = false;
const teamData = {};
// A model covers a test when its score is within 2 points and 5% of the best score in the pool.
function teamSetup(pool) {
  if (teamData[pool]) return teamData[pool];
  const models = M.filter((m) => m.ranked && m.si != null && m.date && (pool === "all" || m.open)), tests = [];
  for (const t of B) {
    // Old editions are left out: newer models rarely take them, so they would only reward older models.
    if (!t.included || t.supersededBy || !D.scores[t.id]) continue;
    const got = models.filter((m) => D.scores[t.id][m.id] != null).map((m) => [m.id, D.scores[t.id][m.id]]);
    const best = Math.max(0, ...got.map((g) => g[1]));
    if (got.length < TEAM_FIELD || best <= 0) continue;
    tests.push({ t, best, leader: got.find((g) => g[1] === best)[0], w: t.siWeight, by: new Set(got.filter((g) => best - g[1] <= Math.min(0.02, best * 0.05) + 1e-9).map((g) => g[0])) });
  }
  const total = tests.reduce((s, x) => s + x.w, 0);
  // Best team of each size, by trying every combination. A model whose tests are all covered by one other model can't be needed.
  const sets = models.map((m) => ({ id: m.id, on: tests.map((x) => x.by.has(m.id)) })).filter((s) => s.on.some(Boolean));
  const inside = (a, b) => a.on.every((v, i) => !v || b.on[i]), pool1 = sets.filter((a, i) => !sets.some((b, j) => i !== j && inside(a, b) && (!inside(b, a) || j < i)));
  const own = pool1.map((s) => s.on.reduce((n, v, i) => n + (v ? tests[i].w : 0), 0)), order = pool1.map((_, i) => i).sort((a, b) => own[b] - own[a]);
  const top = Array.from({ length: TEAM_MAX + 1 }, () => ({ v: -1, ids: [] })), cover = new Uint8Array(tests.length);
  const walk = (from, size, value, ids) => {
    if (size && value > top[size].v) top[size] = { v: value, ids: ids.slice() };
    if (size === 5) return;
    for (let k = from; k < order.length; k++) {
      const i = order[k], left = 5 - size;
      // Later models are no larger than this one, so this is the most that can still be added.
      if (size && value + left * own[i] <= top[5].v && [1, 2, 3, 4].every((n) => n <= size || value + (n - size) * own[i] <= top[n].v)) break;
      const fresh = []; let add = 0;
      pool1[i].on.forEach((v, j) => { if (v && !cover[j]) { fresh.push(j); add += tests[j].w; } });
      fresh.forEach((j) => (cover[j] = 1)); ids.push(pool1[i].id);
      walk(k + 1, size + 1, value + add, ids);
      ids.pop(); fresh.forEach((j) => (cover[j] = 0));
    }
  };
  walk(0, 0, 0, []);
  return (teamData[pool] = { models, tests, total, best: top.slice(1, 6).map((x) => ({ ids: x.ids.sort((a, b) => map.get(b).si - map.get(a).si), share: x.v / total })), leaders: new Set(tests.map((x) => x.leader)).size });
}
const teamCover = (d, ids) => { const on = d.tests.filter((x) => ids.some((id) => x.by.has(id))); return { on, share: on.reduce((s, x) => s + x.w, 0) / d.total }; };
// Team SI: the strongest member's tests, each with the best score anyone on the team got, solved the same way as a model's SI.
// Tests the strongest member never took are left out, because a weaker member's score there would pull the team down.
function teamSi(ids) {
  const lead = ids.map((id) => map.get(id)).sort((a, b) => b.si - a.si)[0];
  const rows = B.filter((t) => t.included && D.scores[t.id]?.[lead.id] != null).map((t) => ({ i: 0, w: t.siWeight, d: t.eci, a: t.slope, p: Math.max(...ids.map((id) => D.scores[t.id][id] ?? 0)), own: D.scores[t.id][lead.id] }));
  return { lead, si: ids.length > 1 ? Math.max(lead.si, customInverse(rows, [1])) : lead.si, n: rows.length, up: rows.filter((x) => x.p > x.own + 1e-9).length };
}
const teamPct = (v) => Math.round(v * 100) + "%";

function teamsPage(link) {
  document.title = "Teams | Singularity Index";
  const ids = [...new Set((link || "").split("+"))].filter((id) => { const m = map.get(id); return m?.lab && m.ranked && m.si != null && m.date; }).slice(0, TEAM_MAX);
  if (ids.length) { if (teamPool === "open" && !ids.every((id) => map.get(id).open)) teamPool = "all"; teamPick[teamPool] = ids; }
  const all = teamSetup("all");
  app.innerHTML = `${intro("Teams", "No model is best at everything. Put a few together and see how much they cover.", [[all.tests.length, "Tests"], [all.leaders, "Models with a top score"]])}
  <section class="panel clock-panel" id="tmBoard"></section>
  <div class="clock-grid"><section class="panel clock-panel" id="tmSizes"></section><section class="panel clock-panel" id="tmAdds"></section></div>
  <section class="panel clock-panel" id="tmJobs"></section>
  <section class="panel clock-panel" id="tmMiss"></section>
  <section class="panel clock-panel"><h2>How it works</h2><p class="clock-note">A team covers a test when one of its models has the best score or comes very close. Each test counts by its SI weight.</p>
    <details class="scale-how"><summary>Exact rules</summary><p class="clock-note">Very close means within 2 points of the best score and within 5% of it, so a low score can’t count as close on a very hard test. We use the newest edition of each test that counts towards SI, if at least ${TEAM_FIELD} released models have taken it. Under Open weights, scores are compared with the best open model. A model gets no credit for a test it hasn’t taken, so models with more results have an advantage. The best teams come from checking every combination.</p><p class="clock-note">Team SI takes the tests the strongest member has taken, uses the best score anyone on the team got on each, and solves for SI as we do for a single model. It is rough in both directions. Taking the best of several scores also picks up some luck, and it assumes the team knows who is best at each exact task. When we picked members by category alone, teams did no better than their strongest member. On the other hand, members that check each other’s work could do better than any one of them, and no benchmark here measures that.</p></details></section>`;
  const q = (s) => app.querySelector(s);
  const set = (list, pool = teamPool) => {
    teamPool = pool; teamPick[pool] = list; teamAll = false;
    history.replaceState(null, "", location.pathname + location.search + "#teams/" + (list || teamSetup(pool).best[2].ids).join("+"));
    draw();
  };
  const face = (id, cls = "") => `<span class="tm-who ${cls}">${vsDot(map.get(id))}<span>${esc(map.get(id).name)}</span></span>`;
  const draw = () => {
    const d = teamSetup(teamPool), team = (teamPick[teamPool] ||= d.best[2].ids), now = teamCover(d, team), n = team.length;
    const si = teamSi(team), same = (x) => x.ids.length === n && x.ids.every((id) => team.includes(id));
    const next = d.models.filter((m) => !team.includes(m.id)).map((m) => ({ id: m.id, gain: teamCover(d, [...team, m.id]).share - now.share })).sort((a, b) => b.gain - a.gain);
    const alone = (id) => now.on.filter((x) => team.every((o) => o === id || !x.by.has(o)));
    q("#tmBoard").innerHTML = `<div class="row"><div><h2>Your team</h2><small>Add or remove models, or load the best team of a size</small></div><div class="segments">${[["all", "All models"], ["open", "Open weights"]].map(([k, l]) => `<button type="button" data-pool="${k}" class="${teamPool === k ? "on" : ""}">${l}</button>`).join("")}</div></div>
      <div class="tm-team">${team.map((id) => `<div class="tm-card">${vsDot(map.get(id))}<b>${esc(map.get(id).name)}</b><small>SI ${num(map.get(id).si, 1)}</small>${n > 1 ? `<button type="button" data-drop="${esc(id)}" aria-label="Remove ${esc(map.get(id).name)}">×</button>` : ""}</div>`).join("")}
        ${n < TEAM_MAX ? `<label class="tm-add">Add a model<select id="tmAdd" data-dd-search><option value="" selected>Choose…</option>${[...d.models].sort((a, b) => b.si - a.si).map((m) => `<option value="${esc(m.id)}"${team.includes(m.id) ? ' disabled data-note="Added"' : ` data-note="${num(m.si, 1)}"`} data-find="${esc(m.lab)}">${esc(m.name)}</option>`).join("")}</select></label>` : ""}</div>
      <div class="tm-scores"><div class="tm-score"><b>${num(si.si, 1)}</b><span>Team SI<small>${n > 1 ? `${sign(si.si - si.lead.si, 1)} over ${esc(si.lead.name)} alone` : "Same as the model’s SI"}</small></span></div>
      <div class="tm-score"><b>${teamPct(now.share)}</b><span>Covered<small>${now.on.length} of ${d.tests.length} tests</small></span></div></div>
      <div class="tm-bar" role="img" aria-label="${teamPct(now.share)} covered"><i style="width:${now.share * 100}%"></i></div>
      <p class="clock-note">Team SI is a rough estimate of what the team could reach if every task went to its best member. Agents can look up who that is through our <a href="#api">API &amp; MCP</a>.</p>`;
    q("#tmSizes").innerHTML = `<div class="row"><div><h2>Best team of each size</h2><small>By coverage, with the team’s SI. Pick one to load it.</small></div></div><div class="tm-sizes">${d.best.map((x, i) => `<button type="button" data-size="${i}" class="${same(x) ? "on" : ""}" aria-pressed="${same(x)}"><b>${i + 1}</b><span class="tm-faces">${x.ids.map((id) => face(id)).join("")}</span><strong>${teamPct(x.share)}<small>SI ${num(teamSi(x.ids).si, 1)}</small></strong><span class="tm-bar"><i style="width:${x.share * 100}%"></i></span></button>`).join("")}</div>`;
    q("#tmAdds").innerHTML = `<div class="row"><div><h2>What each model adds</h2><small>Coverage lost without it, and the tests only it covers</small></div></div>
      <div class="tm-adds">${team.map((id) => { const mine = alone(id), v = mine.reduce((s, x) => s + x.w, 0) / d.total; return { id, v, n: mine.length }; }).sort((a, b) => b.v - a.v).map((x) => `<div>${face(x.id)}<span>${x.n} test${x.n === 1 ? "" : "s"}</span><b>${teamPct(x.v)}</b></div>`).join("")}</div>
      ${n < TEAM_MAX && next[0]?.gain > 0.0005 ? `<h3>Best next picks</h3><div class="tm-adds tm-next">${next.slice(0, 3).filter((x) => x.gain > 0.0005).map((x) => `<button type="button" data-add="${esc(x.id)}">${face(x.id)}<span>Add</span><b>+${teamPct(x.gain)}</b></button>`).join("")}</div>` : ""}`;
    const jobs = [...new Set(d.tests.flatMap((x) => x.t.categories))].map((c) => {
      const list = d.tests.filter((x) => x.t.categories.includes(c)), sum = (l) => l.reduce((s, x) => s + x.w, 0);
      const by = team.map((id) => { const l = list.filter((x) => x.by.has(id)); return { id, n: l.length, v: sum(l) }; }).sort((a, b) => b.v - a.v);
      return { c, n: list.length, on: list.filter((x) => now.on.includes(x)).length, share: sum(list.filter((x) => now.on.includes(x))) / sum(list), who: by[0].n ? by.filter((x) => x.v === by[0].v) : [] };
    }).filter((x) => x.n >= 2).sort((a, b) => b.share - a.share || b.n - a.n);
    q("#tmJobs").innerHTML = `<div class="row"><div><h2>Who to use for what</h2><small>The team’s strongest model in each category, and how many of its tests the team covers</small></div></div>
      <div class="tm-jobs">${jobs.map((x) => `<div><span>${esc(customCategoryLabel(x.c))}</span>${x.who.length ? face(x.who[0].id) : '<span class="tm-who tm-none">None</span>'}<span class="tm-bar"><i style="width:${x.share * 100}%"></i></span><small>${x.on} of ${x.n}</small></div>`).join("")}</div>`;
    const miss = d.tests.filter((x) => !now.on.includes(x)).map((x) => { const got = team.filter((id) => D.scores[x.t.id][id] != null).sort((a, b) => D.scores[x.t.id][b] - D.scores[x.t.id][a])[0]; return { ...x, got, v: got && D.scores[x.t.id][got] }; }).sort((a, b) => b.w - a.w), shown = teamAll ? miss : miss.slice(0, 8);
    q("#tmMiss").hidden = !miss.length;
    q("#tmMiss").innerHTML = `<div class="row"><div><h2>What the team misses</h2><small>${miss.length} test${miss.length === 1 ? "" : "s"}, by SI weight</small></div></div>
      <div class="news-table tm-miss"><table><thead><tr><th>Test</th><th>Team’s best</th><th>Best score</th></tr></thead><tbody>${shown.map((x) => `<tr><td><a href="#benchmarks" data-id="${esc(x.t.id)}">${esc(x.t.name)}</a></td><td>${x.got ? `${num(100 * x.v, scoreDigits(x.t.id))}%<small>${esc(map.get(x.got).name)}</small>` : "Not taken"}</td><td><b>${num(100 * x.best, scoreDigits(x.t.id))}%</b><small>${esc(map.get(x.leader).name)}</small></td></tr>`).join("")}</tbody></table></div>
      ${miss.length > 8 ? `<button type="button" class="vs-more" id="tmMore">${teamAll ? "Show fewer" : `Show all ${miss.length}`}</button>` : ""}`;
    app.querySelectorAll("[data-pool]").forEach((b) => (b.onclick = () => set(teamPick[b.dataset.pool], b.dataset.pool)));
    app.querySelectorAll("[data-drop]").forEach((b) => (b.onclick = () => set(team.filter((id) => id !== b.dataset.drop))));
    app.querySelectorAll("[data-size]").forEach((b) => (b.onclick = () => set(d.best[b.dataset.size].ids)));
    app.querySelectorAll("[data-add]").forEach((b) => (b.onclick = () => set([...team, b.dataset.add])));
    if (q("#tmAdd")) q("#tmAdd").onchange = (e) => e.target.value && set([...team, e.target.value]);
    if (q("#tmMore")) q("#tmMore").onclick = () => { teamAll = !teamAll; draw(); };
  };
  draw();
}
