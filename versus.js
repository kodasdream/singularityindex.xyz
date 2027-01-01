// Head to head: two models on every test they both took. Links look like #versus/<model>/<model>.
const VS_A = "#2457d6", VS_B = "#c8651b", VS_MIN = 10;
let vsPair = null, vsSide = "all", vsCat = "", vsSort = "gap", vsAll = false;
const vsDot = (m) => `<i class="dna-dot vs-dot" style="--lab:${barColor(m)}">${dnaIcon(m)}</i>`;
const vsShow = (t, v) => num(100 * v, scoreDigits(t.id));
// Tests that count towards SI. A tie is two scores that read the same on the page.
function vsRows(a, b) {
  return B.filter((t) => t.included && D.scores[t.id]?.[a] != null && D.scores[t.id]?.[b] != null).map((t) => {
    const x = D.scores[t.id][a], y = D.scores[t.id][b];
    return { t, x, y, gap: 100 * (x - y), win: vsShow(t, x) === vsShow(t, y) ? 0 : x > y ? 1 : -1 };
  });
}
function vsTally(rows) {
  const won = rows.filter((r) => r.win > 0), lost = rows.filter((r) => r.win < 0), w = (l) => l.reduce((s, r) => s + r.t.siWeight, 0);
  return { n: rows.length, a: won.length, b: lost.length, tie: rows.length - won.length - lost.length, share: w(won) + w(lost) ? w(won) / (w(won) + w(lost)) : null };
}

function versusPage(one, two) {
  document.title = "Head to head | Singularity Index";
  const field = M.filter((m) => m.ranked && m.si != null), released = field.filter((m) => m.date), good = (id) => field.some((m) => m.id === id);
  if (good(one)) vsPair = [one, good(two) && two !== one ? two : released.find((m) => m.id !== one).id];
  vsPair ||= [released[0].id, released[1].id];
  const options = (id) => [...field].sort((a, b) => a.name.localeCompare(b.name)).map((m) => `<option value="${esc(m.id)}"${m.id === id ? " selected" : ""}>${esc(m.name)}</option>`).join("");
  const top = released.slice(0, 12);
  app.innerHTML = `${intro("Head to head", "Pick two models and see which one wins, test by test.", [[released.length, "Models"], [B.filter((t) => t.included).length, "Tests"]])}
  <section class="panel clock-panel vs-board" id="vsBoard"></section>
  <section class="panel clock-panel" id="vsCats"></section>
  <section class="panel clock-panel" id="vsTests"></section>
  <section class="panel clock-panel"><div class="row"><div><h2>The top ${top.length} against each other</h2><small>Share of shared tests won by the model on the left, in %. Pick a number to see the match.</small></div></div><div class="dna-heat vs-grid" id="vsGrid"></div></section>
  <section class="panel clock-panel"><h2>How it works</h2><p class="clock-note">The higher score wins the test. Only tests that count towards SI and that both models took are used.</p>
    <details class="scale-how"><summary>Exact rules</summary><p class="clock-note">Scores that read the same are a tie, and ties are left out of win shares. In the plain count every test is worth the same, so a benchmark with several parts counts once for each part. The weighted share uses each test’s SI weight, which corrects for that. A win says which model scored higher and nothing about chance: with few shared tests or small gaps, the result could change with a few new results. SI uses all of a model’s tests, including ones the other model never took, so the model with the lower SI can win.</p></details></section>`;
  const q = (s) => app.querySelector(s);
  const go = (a, b, scroll) => {
    if (a === b) [a, b] = [vsPair[1], vsPair[0]];
    vsPair = [a, b]; vsSide = "all"; vsCat = ""; vsAll = false;
    history.replaceState(null, "", location.pathname + location.search + "#versus/" + a + "/" + b);
    draw();
    if (scroll) q("#vsBoard").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  };
  const draw = () => {
    const [a, b] = vsPair.map((id) => map.get(id)), rows = vsRows(a.id, b.id), s = vsTally(rows), played = s.a + s.b;
    const side = (m, i) => `<div class="vs-side"><label>${i ? "Second model" : "First model"}<select data-dd-search data-vs="${i}">${options(m.id)}</select></label><div class="vs-name">${vsDot(m)}<h2>${esc(m.name)}</h2></div></div>`;
    const lead = s.a === s.b ? "An even match" : `${esc((s.a > s.b ? a : b).name)} wins ${Math.max(s.a, s.b)} of ${s.n}`;
    q("#vsBoard").innerHTML = `<div class="vs-pick">${side(a, 0)}<button type="button" id="vsSwap" aria-label="Swap the two models"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 7h13l-3.5-3.5M17 17H4l3.5 3.5"/></svg></button>${side(b, 1)}</div>
      ${s.n ? `<div class="vs-score"><b style="color:${VS_A}">${s.a}</b><span>${lead}<small>shared tests${s.tie ? `, ${s.tie} tied` : ""}</small></span><b style="color:${VS_B}">${s.b}</b></div>
      <div class="vs-bar" role="img" aria-label="${esc(a.name)} ${s.a}, ${esc(b.name)} ${s.b}, ties ${s.tie}">${[[s.a, VS_A], [s.tie, "#c9cdd5"], [s.b, VS_B]].filter((v) => v[0]).map(([n, c]) => `<i style="flex:${n};background:${c}"></i>`).join("")}</div>
      ${s.n < VS_MIN ? `<p class="clock-note"><b>Only ${s.n} shared test${s.n === 1 ? "" : "s"},</b> so this says little about which model is better.</p>` : ""}` : `<p class="clock-note vs-none">These two models have no tests in common yet.</p>`}
      <table class="vs-facts" id="vsFacts"></table>`;
    const facts = (price) => {
      const range = (m) => (m.siLo == null ? "—" : num(m.siLo, 1) + " to " + num(m.siHi, 1));
      const list = [["SI", num(a.si, 2), num(b.si, 2)], ["SI range", range(a), range(b)], ["Results", a.n, b.n], ["Win share by SI weight", s.share == null ? "—" : Math.round(s.share * 100) + "%", s.share == null ? "—" : 100 - Math.round(s.share * 100) + "%"], ["Cost per task", price(a), price(b)],
        ["Released", a.date ? date(a.date) : "—", b.date ? date(b.date) : "—"], ["Weights", a.open ? "Open" : "Closed", b.open ? "Open" : "Closed"]];
      q("#vsFacts").innerHTML = `<thead><tr><th></th>${[a, b].map((m) => `<th scope="col">${esc(m.name)}</th>`).join("")}</tr></thead><tbody>${list.map(([l, x, y]) => `<tr><th scope="row">${l}</th><td>${x}</td><td>${y}</td></tr>`).join("")}</tbody>`;
    };
    facts(() => "…");
    const now = vsPair;
    loadEfforts().then((e) => {
      if (route !== "versus" || vsPair !== now) return;
      facts((m) => { const r = e.models[m.id], p = Object.values(r?.profiles || {}).find((v) => v.best) || r, v = p?.usd ?? r?.usd, basis = p?.usd != null ? p.basis : r?.basis;
        return v == null ? "—" : "$" + (v < 0.1 ? v.toFixed(3) : v.toFixed(2)) + (basis === "Estimate" ? " <small>estimate</small>" : ""); });
    }).catch(() => facts(() => "—"));
    q("#vsSwap").onclick = () => go(vsPair[1], vsPair[0]);
    app.querySelectorAll("[data-vs]").forEach((el) => (el.onchange = () => (el.dataset.vs === "0" ? go(el.value, vsPair[1]) : go(vsPair[0], el.value))));
    cats(a, b, rows); tests(a, b, rows); grid();
  };
  const cats = (a, b, rows) => {
    const names = [...new Set(rows.flatMap((r) => r.t.categories))].map((c) => ({ c, ...vsTally(rows.filter((r) => r.t.categories.includes(c))) })).filter((v) => v.n >= 2)
      .sort((x, y) => (y.a - y.b) / y.n - (x.a - x.b) / x.n || y.n - x.n);
    const root = q("#vsCats"); root.hidden = !names.length;
    root.innerHTML = `<div class="row"><div><h2>By category</h2><small>Tests won, in categories with two or more shared tests</small></div><div class="legend dna-legend"><span><i class="vs-key" style="background:${VS_A}"></i>${esc(a.name)}</span><span><i class="vs-key" style="background:${VS_B}"></i>${esc(b.name)}</span></div></div>
      <div class="vs-cats">${names.map((v) => `<button type="button" data-cat="${esc(v.c)}" title="Show these tests"><span>${esc(customCategoryLabel(v.c))}</span><b>${v.a}</b><span class="vs-bar">${[[v.a, VS_A], [v.tie, "#c9cdd5"], [v.b, VS_B]].filter((x) => x[0]).map(([n, c]) => `<i style="flex:${n};background:${c}"></i>`).join("")}</span><b>${v.b}</b></button>`).join("")}</div>`;
    root.querySelectorAll("[data-cat]").forEach((el) => (el.onclick = () => { vsCat = el.dataset.cat; vsSide = "all"; vsAll = false; tests(a, b, rows); q("#vsTests").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); }));
  };
  const tests = (a, b, rows) => {
    const root = q("#vsTests"); root.hidden = !rows.length;
    const inCat = rows.filter((r) => !vsCat || r.t.categories.includes(vsCat)), list = inCat.filter((r) => vsSide === "all" || r.win === (vsSide === "a" ? 1 : -1));
    list.sort(vsSort === "gap" ? (x, y) => Math.abs(y.gap) - Math.abs(x.gap) : vsSort === "weight" ? (x, y) => y.t.siWeight - x.t.siWeight : vsSort === "hard" ? (x, y) => (y.t.si ?? 0) - (x.t.si ?? 0) : (x, y) => x.t.name.localeCompare(y.t.name));
    const have = [...new Set(rows.flatMap((r) => r.t.categories))].sort((x, y) => customCategoryLabel(x).localeCompare(customCategoryLabel(y)));
    const shown = vsAll ? list : list.slice(0, 15), guess = (m, t) => (m.estimateNote && t.id === "harvey-lab-2.0" ? "<small>estimated</small>" : "");
    root.innerHTML = `<div class="row"><div><h2>Test by test</h2><small>${list.length} test${list.length === 1 ? "" : "s"}</small></div>
      <div class="segments">${[["all", "All"], ["a", esc(a.name) + " wins"], ["b", esc(b.name) + " wins"]].map(([k, l]) => `<button type="button" data-side="${k}" class="${vsSide === k ? "on" : ""}">${l}</button>`).join("")}</div></div>
      <div class="vs-tools"><label>Category<select id="vsCat"><option value="">All categories</option>${have.map((c) => `<option value="${esc(c)}"${c === vsCat ? " selected" : ""}>${esc(customCategoryLabel(c))}</option>`).join("")}</select></label><label>Sort by<select id="vsSort">${[["gap", "Biggest gap"], ["hard", "Hardest test"], ["weight", "SI weight"], ["name", "Name"]].map(([k, l]) => `<option value="${k}"${k === vsSort ? " selected" : ""}>${l}</option>`).join("")}</select></label></div>
      <div class="vs-list"><div class="vs-head" aria-hidden="true"><span>Test</span><span>${esc(a.name)}</span><span></span><span>${esc(b.name)}</span><span>Gap</span></div>
      ${shown.map((r) => `<button type="button" data-id="${esc(r.t.id)}"><span>${esc(r.t.name)}</span><b class="${r.win > 0 ? "won" : ""}">${vsShow(r.t, r.x)}%${guess(a, r.t)}</b><span class="vs-line"><i style="left:${Math.min(r.x, r.y) * 100}%;width:${Math.abs(r.gap)}%;background:${r.win > 0 ? VS_A : VS_B}"></i><em style="left:${r.x * 100}%;background:${VS_A}"></em><em style="left:${r.y * 100}%;background:${VS_B}"></em></span><b class="${r.win < 0 ? "won" : ""}">${vsShow(r.t, r.y)}%${guess(b, r.t)}</b><span>${r.win ? vsShow(r.t, Math.abs(r.gap) / 100) : "Tie"}</span></button>`).join("") || '<p class="clock-note">No tests here.</p>'}</div>
      ${list.length > 15 ? `<button type="button" class="vs-more" id="vsMore">${vsAll ? "Show fewer" : `Show all ${list.length}`}</button>` : ""}`;
    root.querySelectorAll("[data-side]").forEach((el) => (el.onclick = () => { vsSide = el.dataset.side; vsAll = false; tests(a, b, rows); }));
    q("#vsCat").onchange = (e) => { vsCat = e.target.value; vsAll = false; tests(a, b, rows); };
    q("#vsSort").onchange = (e) => { vsSort = e.target.value; tests(a, b, rows); };
    if (q("#vsMore")) q("#vsMore").onclick = () => { vsAll = !vsAll; tests(a, b, rows); if (!vsAll) root.scrollIntoView({ block: "start" }); };
  };
  const cells = new Map();
  for (const a of top) for (const b of top) if (a !== b) cells.set(a.id + "|" + b.id, vsTally(vsRows(a.id, b.id)));
  const grid = () => {
    q("#vsGrid").innerHTML = `<table><thead><tr><th></th>${top.map((m) => `<th scope="col">${vsDot(m)}<span>${esc(m.name)}</span></th>`).join("")}</tr></thead><tbody>${top.map((a) => `<tr><th scope="row">${esc(a.name)}</th>${top.map((b) => {
      const s = cells.get(a.id + "|" + b.id); if (!s) return '<td class="none"></td>';
      if (s.n < VS_MIN || !(s.a + s.b)) return `<td class="none" title="${s.n} shared tests, too few">·</td>`;
      const v = s.a / (s.a + s.b), k = Math.min(1, Math.abs(v - 0.5) / 0.5), on = vsPair[0] === a.id && vsPair[1] === b.id;
      return `<td class="${on ? "on" : ""}" style="background:${v >= 0.5 ? `rgba(36,87,214,${(k * 0.8).toFixed(2)})` : `rgba(200,101,27,${(k * 0.8).toFixed(2)})`};color:${v > 0.5 && k > 0.72 ? "#fff" : "var(--ink)"}" title="${esc(a.name)} ${s.a}, ${esc(b.name)} ${s.b}, ${s.n} shared tests"><button type="button" data-a="${esc(a.id)}" data-b="${esc(b.id)}" aria-label="${esc(a.name)} against ${esc(b.name)}: wins ${Math.round(v * 100)}% of ${s.n} shared tests">${Math.round(v * 100)}</button></td>`; }).join("")}</tr>`).join("")}</tbody></table>`;
    q("#vsGrid").querySelectorAll("button").forEach((el) => (el.onclick = () => go(el.dataset.a, el.dataset.b, true)));
  };
  draw();
}
