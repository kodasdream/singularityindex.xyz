// Model DNA tab: what is left of each model's results once its SI is taken out. Worked out by dna.py into data/dna.json.
const DNA_UP = "#2457d6", DNA_DOWN = "#c2412d";
let dnaData = null, dnaPick = "claude-opus-5.6", dnaWith = null, dnaSet = "all", dnaLinks = "grid", dnaFull = false;
const dnaPct = (v) => Math.round(v * 100) + "%";
const dnaName = (id) => esc(map.get(id)?.name || id);
const dnaPts = (v) => (Math.abs(v) < 0.05 ? "" : v > 0 ? "+" : "−") + Math.abs(v).toFixed(1);
const dnaChance = (p) => (p < 0.01 ? ["Stands out", "clear"] : p < 0.05 ? ["Possible", "maybe"] : ["Could be luck", ""]);

async function dnaPage(id) {
  document.title = "Model DNA | Singularity Index";
  if (!dnaData) {
    app.innerHTML = "<p>Loading Model DNA…</p>";
    try { dnaData = await fetch("data/dna.json?v=dna2", { cache: "no-cache" }).then((r) => r.json()); }
    catch { if (route === "dna") app.textContent = "Could not load the Model DNA data. Please reload."; return; }
    if (route !== "dna") return;
  }
  const d = dnaData, rows = new Map(d.models.map((x) => [x.id, x]));
  if (rows.has(id)) { dnaPick = id; dnaWith = null; }
  if (!rows.has(dnaPick)) dnaPick = d.models[0].id;
  const [hit, tot] = d.same, clear = d.origins.filter((o) => o[5] < 0.01).length, maybe = d.origins.filter((o) => o[5] >= 0.01 && o[5] < 0.05).length;
  const swing = d.models.filter((x) => x.tests >= 40).sort((a, b) => b.swing - a.swing);
  const swingRows = (list) => list.map((x) => `<tr><td><a href="#dna/${esc(x.id)}" data-dna="${esc(x.id)}">${dnaName(x.id)}</a></td><td>${x.tests}</td><td><b>${x.swing.toFixed(2)}×</b></td></tr>`).join("");
  const words = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"], count = (n) => words[n] || n;

  app.innerHTML = `${intro("Model DNA", "Take away how strong a model is overall, and its strengths and weaknesses are what’s left. Models with similar ones sit close together.", [[dnaPct(hit / tot), "Closest match is from the same lab"], [dnaPct(d.chance), "Expected by chance"]])}
  <div class="dna-top">
    <section class="panel clock-panel" id="dnaStage"><div class="row"><div><h2>The map</h2><small>${d.models.length} models, ${d.tests} tests</small></div>
      <div class="segments">${[["all", "All"], ["open", "Open weights"], ["closed", "Closed"]].map(([k, l]) => `<button type="button" data-dna-set="${k}" class="${dnaSet === k ? "on" : ""}">${l}</button>`).join("")}</div><button type="button" class="pt-fs-btn" id="dnaFs" aria-pressed="false"></button></div>
      <div class="dna-map" id="dnaMap"></div><aside class="dna-side" id="dnaSide" aria-label="Closest matches" hidden></aside>
      <div class="legend dna-legend"><span><i class="dna-ring open"></i>Open weights</span><span><i class="dna-ring"></i>Closed</span><span><i class="dna-line"></i>Closest matches</span></div></section>
    <section class="panel clock-panel" id="dnaCard"></section>
  </div>
  <section class="panel clock-panel" id="dnaTraits"></section>
  <section class="panel clock-panel"><div class="row"><div><h2>Which closed model is each open model closest to?</h2><small>Closed models from other labs that came out earlier and are about as strong or stronger</small></div>
    <div class="segments">${[["grid", "By lab"], ["time", "Timeline"]].map(([k, l]) => `<button type="button" data-dna-links="${k}" class="${dnaLinks === k ? "on" : ""}">${l}</button>`).join("")}</div></div>
    <div class="clock-chart" id="dnaTime"></div>
    <p class="clock-note"><b>This can’t show that a model was distilled.</b> ${count(clear)} of the ${d.origins.length} matches ${clear === 1 ? "stands" : "stand"} out from luck, and ${count(maybe).toLowerCase()} more ${maybe === 1 ? "is" : "are"} possible. Across all open models, closed models from the six months before a release are about as close as those from the six months after, which could not have been a source. Shared training data and similar goals can look the same.</p></section>
  <section class="panel clock-panel"><div class="row"><div><h2>Lab styles</h2><small>Average strengths and weaknesses, in SI points, for labs with three or more models</small></div></div>
    <div class="dna-heat" id="dnaHeat"></div></section>
  <div class="clock-grid">
    <section class="panel clock-panel"><div class="row"><div><h2>Most uneven</h2><small>Swing between tests, against the typical model</small></div></div>
      <div class="news-table dna-swing"><table><thead><tr><th>Model</th><th>Tests</th><th>Swing</th></tr></thead><tbody>${swingRows(swing.slice(0, 8))}</tbody></table></div></section>
    <section class="panel clock-panel"><div class="row"><div><h2>Most even</h2><small>Models with 40 or more tests</small></div></div>
      <div class="news-table dna-swing"><table><thead><tr><th>Model</th><th>Tests</th><th>Swing</th></tr></thead><tbody>${swingRows(swing.slice(-8).reverse())}</tbody></table></div></section>
  </div>
  <section class="panel clock-panel"><h2>How it works</h2>
    <p class="clock-note">For every test, we compare a model’s score with what models at its SI usually get. The differences are its fingerprint, and two models match when theirs rise and fall together.</p>
    <details class="scale-how"><summary>Exact rules</summary>
      <p>Differences are in SI points: +5 on a test means the model scored like one 5 SI higher. Each is limited to ${d.cap} points, and a fingerprint is centred so strengths and weaknesses balance.</p>
      <p>Biology, genomics, drug discovery, cybersecurity and safety tests are left out, because refusals decide many of those results. So are scores under 2% or over 98%. A model needs ${d.minTests} tests to appear.</p>
      <p>A match is the correlation between two fingerprints over the tests they share, with the same test weights as SI. Pairs need ${d.minShared} shared tests, and matches with few shared tests are scaled down.</p>
      <p>The map squeezes all matches into two dimensions, so nearby is meaningful but exact distances are not. The closest matches in the list are the measured ones.</p>
      <p>${hit} of ${tot} models with a lab sibling have one as their closest match. Counting only siblings released 90 or more days apart, it is ${d.apart[0]} of ${d.apart[1]}, so part of the likeness comes from models released together.</p>
      <p>Against luck: we flip the sign of all results from one benchmark maker at a time, 4,000 times, and see how often the best match is at least this good. “Stands out” is under 1% and “Possible” is under 5%. With ${d.origins.length} models, one or two would reach 5% by luck alone. In the lab grid, labs with many models have more chances of a high match.</p></details></section>`;

  const q = (s) => app.querySelector(s), mapEl = q("#dnaMap"), card = q("#dnaCard"), traits = q("#dnaTraits"), time = q("#dnaTime");
  let urlWait = 0;
  const choose = (v, other = null, scroll, hover) => {
    if (!rows.has(v)) return;
    dnaPick = v; dnaWith = other;
    // Safari limits how often the address can change, so hovering updates it once the mouse settles.
    clearTimeout(urlWait);
    urlWait = setTimeout(() => route === "dna" && mapEl.isConnected && history.replaceState(null, "", location.pathname + location.search + "#dna/" + dnaPick), hover ? 300 : 0);
    draw();
    if (scroll) q(scroll).scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  };
  const about = () => { dnaCard(card, d, rows, choose); dnaTraits(traits, d, rows); };
  const draw = () => { mapEl.select ? mapEl.select() : dnaMap(mapEl, d, choose); if (!dnaFull) about(); };
  app.onclick = (e) => {
    const a = route === "dna" && e.target.closest("[data-dna]");
    if (a) { e.preventDefault(); choose(a.dataset.dna, a.dataset.other || null, a.dataset.other ? "#dnaTraits" : ".dna-top"); }
  };
  const bind = (attr, set, f) => app.querySelectorAll(`[${attr}]`).forEach((b) => (b.onclick = () => {
    set(b.getAttribute(attr)); app.querySelectorAll(`[${attr}]`).forEach((x) => x.classList.toggle("on", x === b)); f();
  }));
  bind("data-dna-set", (v) => (dnaSet = v), () => dnaMap(mapEl, d, choose));
  const origins = () => (dnaLinks === "grid" ? dnaGrid : dnaTimeline)(time, d);
  bind("data-dna-links", (v) => (dnaLinks = v), origins);
  dnaHeat(q("#dnaHeat"), d);
  const stage = q("#dnaStage"), fs = q("#dnaFs");
  const setFull = (on) => {
    const left = dnaFull && !on;
    dnaFull = on; q("#dnaSide").hidden = !on;
    stage.classList.toggle("is-fullscreen", on); document.body.classList.toggle("pt-lock", on); fs.setAttribute("aria-pressed", String(on));
    fs.innerHTML = `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${on ? "M6 2v4H2M14 6h-4V2M10 14v-4h4M2 10h4v4" : "M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4"}"/></svg><span>${on ? "Exit" : "Fullscreen"}</span>`;
    mapEl.style.height = "";
    if (left) about();
    requestAnimationFrame(() => mapEl.isConnected && dnaMap(mapEl, d, choose));
  };
  fs.onclick = () => setFull(!dnaFull);
  const onKey = (e) => {
    if (!stage.isConnected) return document.removeEventListener("keydown", onKey);
    if (e.key === "Escape" && dnaFull && !modal.open) { e.preventDefault(); setFull(false); fs.focus(); }
  };
  document.addEventListener("keydown", onKey);
  const onLeave = () => { if (!stage.isConnected) { document.body.classList.remove("pt-lock"); dnaFull = false; removeEventListener("hashchange", onLeave); removeEventListener("resize", onSize); } };
  const onSize = () => dnaFull && stage.isConnected && setFull(true);
  addEventListener("hashchange", onLeave); addEventListener("resize", onSize);
  setFull(false);
  let width = 0;
  const watch = new ResizeObserver(() => {
    if (!mapEl.isConnected) return watch.disconnect();
    if (!dnaFull && mapEl.clientWidth !== width) { width = mapEl.clientWidth; dnaMap(mapEl, d, choose); about(); origins(); }
  });
  watch.observe(mapEl);
}

// White logo on the lab's own colour, as in the site's other charts. Moonshot's works in white too. Other tiles are a colour with
// see-through lettering, so they fill the disc with white behind them.
const dnaTile = (m) => tileIcons.has(iconFile(m)) && m.lab !== "moonshot";
const dnaIcon = (m) => `<img src="icons/${esc(iconFile(m))}" alt="" draggable="false" class="${dnaTile(m) ? "tile" : ""}">`;
// The full-screen panel: the chosen model and its five closest matches.
function dnaSide(d, choose) {
  const side = document.querySelector("#dnaSide"), m = map.get(dnaPick), near = d.models.find((x) => x.id === dnaPick).near.filter((n) => n[1] > 0).slice(0, 5);
  const dot = (v) => `<i class="dna-dot" style="--lab:${barColor(v)}">${dnaIcon(v)}</i>`;
  side.innerHTML = `<div class="dna-side-me">${dot(m)}<b>${esc(m.name)}</b><small>SI ${num(m.si, 1)}</small></div><h3>Most similar</h3><ol>${near.map((n) => `<li><button type="button" data-side="${esc(n[0])}">${dot(map.get(n[0]))}<span>${dnaName(n[0])}</span><b>${dnaPct(n[1])}</b></button></li>`).join("")}</ol>`;
  side.querySelectorAll("[data-side]").forEach((b) => (b.onclick = () => choose(b.dataset.side)));
  return side;
}
// Lays the map out once. root.select() then only changes what depends on the chosen model, so nothing else moves while hovering.
function dnaMap(root, d, choose) {
  const side = dnaFull && dnaSide(d, choose);
  // Full screen fills the height that is left. The stage lays the map out as a flex item, so its height is known.
  const W = root.clientWidth, small = W < 560, H = dnaFull ? Math.max(360, root.clientHeight) : small ? Math.round(W * 1.15) : Math.min(640, Math.round(W * 0.76));
  const R = small ? 11 : dnaFull ? Math.max(15, Math.min(24, Math.round(Math.sqrt(W * H) / 62))) : 15, pad = R + 8;
  // On wide screens the panel floats over the map's bottom left corner, and models and names keep clear of it.
  const floats = side && getComputedStyle(side).position === "absolute", corner = floats ? [0, H - side.offsetHeight, side.offsetWidth, H] : null;
  if (side) side.style.top = floats ? root.offsetTop + H - side.offsetHeight + "px" : "";
  const at = d.models.map((x) => ({ x: pad + x.x * (W - 2 * pad), y: pad + x.y * (H - 2 * pad), r: x, m: map.get(x.id) })).filter((p) => p.m);
  // Push overlapping logos apart without letting them drift from their place.
  const home = at.map((p) => [p.x, p.y]);
  for (let k = 0; k < 160; k++) {
    for (let i = 0; i < at.length; i++) for (let j = i + 1; j < at.length; j++) {
      const a = at[i], b = at[j], dx = b.x - a.x || 0.01, dy = b.y - a.y, l = Math.hypot(dx, dy), need = 2 * R + 7 - l;
      if (need > 0) { const ux = (dx / l) * need / 2, uy = (dy / l) * need / 2; a.x -= ux; a.y -= uy; b.x += ux; b.y += uy; }
    }
    at.forEach((p, i) => {
      if (k < 120) { p.x += (home[i][0] - p.x) * 0.03; p.y += (home[i][1] - p.y) * 0.03; }
      p.x = Math.max(pad, Math.min(W - pad, p.x)); p.y = Math.max(pad, Math.min(H - pad, p.y));
      if (corner) { const right = corner[2] + R + 10 - p.x, up = p.y - (corner[1] - R - 10); if (right > 0 && up > 0) right < up ? (p.x += right) : (p.y -= up); }
    });
  }
  const pos = new Map(at.map((p) => [p.r.id, p])), keep = (p) => dnaSet === "all" || !!p.m.open === (dnaSet === "open");
  const boxes = at.map((p) => [p.x - R, p.y - R, p.x + R, p.y + R]); if (corner) boxes.push(corner);
  const hits = (b, o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1];
  const clear = (b, all) => b[0] >= 0 && b[2] <= W && b[1] >= 0 && b[3] <= H && !all.some((o) => hits(b, o));
  const spots = (p, text, size) => { const w = text.length * size + 4, h = 15;
    return [[R + 5, -h / 2], [-R - 5 - w, -h / 2], [-w / 2, R + 3], [-w / 2, -R - 3 - h]].map(([x, y]) => [p.x + x, p.y + y, p.x + x + w, p.y + y + h]); };
  const label = (b, text, on) => `<span class="${on ? "on" : ""}" style="left:${b[0].toFixed(1)}px;top:${b[1].toFixed(1)}px">${esc(text)}</span>`;
  // Names that stay put: the strongest models first, where there is room.
  const fixed = [];
  if (!small) for (const p of at) {
    if (fixed.length > (dnaFull ? 99 : 26)) break;
    const b = keep(p) && spots(p, p.m.name, 6.6).find((v) => clear(v, [...boxes, ...fixed.map((f) => f.b)]));
    if (b) fixed.push({ id: p.r.id, b });
  }
  if (!dnaFull) root.style.height = H + "px";
  root.innerHTML = `<svg width="${W}" height="${H}" aria-hidden="true"></svg><div class="dna-names">${fixed.map((f) => label(f.b, pos.get(f.id).m.name)).join("")}</div><div class="dna-names"></div>${at.map((p) =>
    `<button type="button" data-node="${esc(p.r.id)}" style="left:${(p.x - R).toFixed(1)}px;top:${(p.y - R).toFixed(1)}px;width:${2 * R}px;height:${2 * R}px;--lab:${barColor(p.m)}" aria-label="${esc(p.m.name)}, SI ${num(p.m.si, 1)}">${dnaIcon(p.m)}</button>`).join("")}`;
  const lines = root.querySelector("svg"), [still, moving] = root.querySelectorAll(".dna-names"), nodes = [...root.querySelectorAll("button")];
  root.select = () => {
    const me = pos.get(dnaPick), near = me.r.near.filter((n) => n[1] > 0 && pos.has(n[0])).slice(0, 5), first = [dnaPick, ...near.map((n) => n[0])];
    lines.innerHTML = near.map((n) => { const o = pos.get(n[0]); return `<line x1="${me.x}" y1="${me.y}" x2="${o.x}" y2="${o.y}" stroke-width="${(1 + n[1] * 5).toFixed(1)}"/>`; }).join("");
    const rest = fixed.filter((f) => !first.includes(f.id)).map((f) => f.b), taken = [];
    moving.innerHTML = (small ? [dnaPick] : first).map((id) => {
      const p = pos.get(id), pct = dnaFull && near.find((n) => n[0] === id), text = p.m.name + (pct ? " " + dnaPct(pct[1]) : ""), all = spots(p, text, 7.3);
      const b = all.find((v) => clear(v, [...boxes, ...taken, ...rest])) || all.find((v) => clear(v, [...boxes, ...taken])) || all.find((v) => clear(v, corner ? [...taken, corner] : taken));
      if (!b) return "";
      taken.push(b); return label(b, text, true);
    }).join("");
    [...still.children].forEach((el, i) => (el.hidden = first.includes(fixed[i].id) || taken.some((b) => hits(b, fixed[i].b))));
    nodes.forEach((b) => { const id = b.dataset.node, p = pos.get(id), on = first.includes(id);
      b.className = `${p.m.open ? "open" : ""}${id === dnaPick ? " me" : on ? " near" : ""}${!on && !keep(p) ? " dim" : ""}`; b.setAttribute("aria-pressed", String(id === dnaPick)); });
    if (dnaFull) dnaSide(d, choose);
  };
  root.select();
  nodes.forEach((b) => (b.onclick = () => { clearTimeout(wait); choose(b.dataset.node); }));
  // Resting the mouse on a model chooses it. Passing over one, or scrolling the page under a still mouse, does not.
  let wait = 0, over = null, last = "";
  root.onpointermove = (e) => {
    const spot = e.clientX + "," + e.clientY, id = e.target.closest?.("[data-node]")?.dataset.node || null;
    if (e.pointerType !== "mouse" || spot === last) return;
    last = spot; if (id === over) return;
    over = id; clearTimeout(wait);
    if (id && id !== dnaPick) wait = setTimeout(() => root.isConnected && choose(id, null, null, true), 90);
  };
  root.onpointerleave = () => { clearTimeout(wait); over = null; };
}

function dnaCard(root, d, rows, choose) {
  const x = rows.get(dnaPick), m = map.get(dnaPick), o = d.origins.find((v) => v[0] === dnaPick), top = Math.max(0.01, x.near[0]?.[1] || 0);
  const list = d.models.map((v) => map.get(v.id)).sort((a, b) => a.name.localeCompare(b.name));
  root.innerHTML = `<label class="dna-pick">Model<select id="dnaSelect" data-dd-search>${list.map((v) => `<option value="${esc(v.id)}"${v.id === dnaPick ? " selected" : ""}>${esc(v.name)}</option>`).join("")}</select></label>
    <div class="dna-me">${icon(m)}<div><h2>${esc(m.name)}</h2><small>${esc(labName(m.lab))} · SI ${num(m.si, 1)} · ${m.open ? "Open weights" : "Closed"}</small></div></div>
    <h3>Closest matches</h3><ul class="dna-near">${x.near.filter((n) => n[1] > 0).map((n) => `<li><button type="button" data-with="${esc(n[0])}" class="${dnaWith === n[0] ? "on" : ""}" aria-pressed="${dnaWith === n[0]}">${icon(map.get(n[0]))}<span>${dnaName(n[0])}<i style="width:${((n[1] / top) * 100).toFixed(0)}%"></i></span><b>${dnaPct(n[1])}</b></button></li>`).join("")}</ul>
    <p class="clock-note">Pick a match to compare it below.</p>
    <dl class="dna-facts"><div><dt>Least alike</dt><dd>${x.far[0] ? dnaName(x.far[0][0]) : "—"}</dd></div><div><dt>Swing between tests</dt><dd>${x.swing.toFixed(2)}× typical</dd></div>${o ? `<div><dt>Closest earlier closed model</dt><dd>${dnaName(o[1])}<small>${dnaChance(o[5])[0]}</small></dd></div>` : ""}</dl>`;
  root.querySelector("#dnaSelect").onchange = (e) => choose(e.target.value);
  root.querySelectorAll("[data-with]").forEach((b) => (b.onclick = () => choose(dnaPick, dnaWith === b.dataset.with ? null : b.dataset.with)));
}

// Two models side by side use only the tests both took, which is also what their match is made of.
function dnaShared(d, x, y) {
  const both = Object.keys(x.r).filter((k) => k in y.r).map((k) => ({ id: d.ids[k][0], w: d.ids[k][1], cats: d.ids[k][2], next: d.ids[k][3], a: x.r[k], b: y.r[k] }));
  const sum = both.reduce((t, q) => t + q.w, 0), ma = both.reduce((t, q) => t + q.w * q.a, 0) / sum, mb = both.reduce((t, q) => t + q.w * q.b, 0) / sum;
  both.forEach((q) => { q.a -= ma; q.b -= mb; });
  const cats = {};
  for (const c of new Set(both.flatMap((q) => q.cats))) {
    const l = both.filter((q) => q.cats.includes(c)), w = l.reduce((t, q) => t + q.w, 0);
    if (l.length >= 2) cats[c] = [l.reduce((t, q) => t + q.w * q.a, 0) / w, l.length, l.reduce((t, q) => t + q.w * q.b, 0) / w];
  }
  const ids = new Set(both.map((q) => q.id)), fresh = both.filter((q) => !ids.has(q.next));
  const pick = (s) => fresh.filter((q) => q.a * s > 0 && q.b * s > 0).sort((p, q) => Math.min(q.a * s, q.b * s) - Math.min(p.a * s, p.b * s)).slice(0, 5);
  return { n: both.length, cats, up: pick(1), down: pick(-1) };
}
function dnaTraits(root, d, rows) {
  const x = rows.get(dnaPick), y = dnaWith && rows.get(dnaWith), m = map.get(dnaPick), two = y && dnaShared(d, x, y);
  const cats = Object.entries(two ? two.cats : x.cats).sort((a, b) => b[1][0] - a[1][0]);
  const max = Math.max(4, ...cats.flatMap(([, v]) => [Math.abs(v[0]), Math.abs((two && v[2]) || 0)])), place = (v) => 50 + (v / max) * 48;
  const name = (id) => esc(map.get(id)?.name || id);
  const table = (title, heads, list) => `<h3>${title}</h3><div class="news-table dna-tests"><table><thead><tr><th>Test</th>${heads.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${list.map((l) => `<tr>${l.map((v) => `<td>${v}</td>`).join("")}</tr>`).join("") || `<tr><td colspan="${heads.length + 1}">None</td></tr>`}</tbody></table></div>`;
  const one = (t) => [name(t[0]), t[2].toFixed(1) + "%", t[3].toFixed(1) + "%", `<b>${dnaPts(t[1])}</b>`], pair = (q) => [name(q.id), dnaPts(q.a), dnaPts(q.b)];
  const right = two ? table("Both did better than usual", [esc(m.name), dnaName(dnaWith)], two.up.map(pair)) + table("Both did worse than usual", [esc(m.name), dnaName(dnaWith)], two.down.map(pair))
    : table("Did better than usual", ["Score", "Usual", "SI points"], x.over.map(one)) + table("Did worse than usual", ["Score", "Usual", "SI points"], x.under.map(one));
  root.innerHTML = `<div class="row"><div><h2>${two ? `${esc(m.name)} and ${dnaName(dnaWith)}` : `${esc(m.name)}’s strengths and weaknesses`}</h2><small>SI points above or below ${two ? `each model’s own level, from the ${two.n} tests both took` : `its own level, from ${x.tests} tests`}</small></div>${two ? `<div class="legend dna-legend"><span><i class="dna-bar"></i>${esc(m.name)}</span><span><i class="dna-mark"></i>${dnaName(dnaWith)}</span></div>` : ""}</div>
    <div class="dna-two"><div class="dna-bars">${cats.map(([c, v]) => { const a = place(Math.min(0, v[0])), b = place(Math.max(0, v[0]));
      return `<div title="${v[1]} tests"><span>${esc(customCategoryLabel(c))}</span><div><i style="left:${a.toFixed(1)}%;width:${Math.max(0.6, b - a).toFixed(1)}%;background:${v[0] >= 0 ? DNA_UP : DNA_DOWN}"></i>${two ? `<em style="left:${place(v[2]).toFixed(1)}%" title="${dnaName(dnaWith)} ${dnaPts(v[2])}"></em>` : ""}</div><b>${dnaPts(v[0])}</b></div>`; }).join("")}</div>
    <div>${right}<p class="clock-note">${two ? "Tests where both are off in the same direction raise the match." : "Usual is what models at the same SI score on that test."}</p></div></div>`;
}

function dnaTimeline(root, d) {
  const W = root.clientWidth, small = W < 560, H = small ? 420 : 460, L = 38, Rm = small ? 12 : 24, T = 18, Bm = 34, R = small ? 8 : 10;
  const links = d.origins, ids = new Set(links.flatMap((o) => [o[0], o[1]]));
  const pts = [...ids].map((id) => map.get(id)).filter((m) => m?.date);
  const t = pts.map((m) => Date.parse(m.date)), v = pts.map((m) => m.si), day = 864e5;
  const t0 = Math.min(...t) - 20 * day, t1 = Math.max(...t) + 20 * day, lo = Math.floor((Math.min(...v) - 2) / 5) * 5, hi = Math.ceil((Math.max(...v) + 2) / 5) * 5;
  const X = (k) => L + ((k - t0) / (t1 - t0)) * (W - L - Rm), Y = (k) => T + ((hi - k) / (hi - lo)) * (H - T - Bm);
  let s = "";
  for (let k = lo; k <= hi; k += 5) s += `<line x1="${L}" x2="${W - Rm}" y1="${Y(k)}" y2="${Y(k)}" stroke="var(--line)"/><text x="${L - 8}" y="${Y(k) + 4}" text-anchor="end">${k}</text>`;
  const step = (t1 - t0) / day / 30 > (small ? 6 : 12) ? 3 : small ? 2 : 1, from = new Date(t0);
  for (let y = from.getUTCFullYear(), mo = from.getUTCMonth() + 1; ; mo += 1) {
    const k = Date.UTC(y, mo, 1); if (k > t1) break; if (new Date(k).getUTCMonth() % step) continue;
    s += `<text x="${X(k)}" y="${H - 10}" text-anchor="middle">${new Date(k).toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" })}${new Date(k).getUTCMonth() === 0 ? " " + new Date(k).getUTCFullYear() : ""}</text>`;
  }
  const P = new Map(pts.map((m) => [m.id, [X(Date.parse(m.date)), Y(m.si), m]]));
  for (const o of links.slice().reverse()) {
    const a = P.get(o[1]), b = P.get(o[0]); if (!a || !b) continue;
    const kind = dnaChance(o[5])[1], mx = (a[0] + b[0]) / 2, my = Math.min(a[1], b[1]) - 14 - Math.abs(b[0] - a[0]) * 0.12;
    s += `<path d="M${a[0]} ${a[1]}Q${mx} ${my} ${b[0]} ${b[1]}" fill="none" class="dna-arc ${kind}"/>`;
  }
  for (const [x, y, m] of P.values()) {
    s += `<g class="pt" data-node="${esc(m.id)}"><circle cx="${x}" cy="${y}" r="${R + 1.8}" fill="#fff" stroke="${m.open ? "#15171c" : "#a9afbb"}" stroke-width="1.2"/><circle cx="${x}" cy="${y}" r="${R}" fill="${dnaTile(m) ? "#fff" : barColor(m)}"/>${dnaTile(m) ? `<image href="icons/${esc(iconFile(m))}" x="${x - R}" y="${y - R}" width="${2 * R}" height="${2 * R}" style="clip-path:inset(0 round 50%)"/>` : `<image href="icons/${esc(iconFile(m))}" x="${x - R * 0.62}" y="${y - R * 0.62}" width="${R * 1.24}" height="${R * 1.24}" filter="url(#dna-white)"/>`}</g>`;
  }
  root.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Open models and the earlier closed model each is closest to, by release date and SI"><defs><filter id="dna-white" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 1 0"/></filter></defs>${s}</svg><div class="clock-tip" hidden></div><div class="legend dna-legend"><span><i class="dna-ring open"></i>Open weights</span><span><i class="dna-ring"></i>Closed</span><span><i class="dna-line"></i>Stands out from luck</span><span><i class="dna-line maybe"></i>Possible</span></div>`;
  const tipEl = root.querySelector(".clock-tip");
  root.querySelectorAll(".pt").forEach((g) => {
    const [x, y, m] = P.get(g.dataset.node), own = d.origins.find((o) => o[0] === m.id), to = links.filter((o) => o[1] === m.id);
    g.onpointerenter = () => {
      tipEl.innerHTML = `<b>${esc(m.name)}</b><div><span>SI</span><span>${num(m.si, 1)}</span></div><div><span>Released</span><span>${date(m.date)}</span></div>${own ? `<div><span>Closest closed</span><span>${dnaName(own[1])}, ${dnaPct(own[2])}</span></div>` : to.map((o) => `<div><span>Closest to</span><span>${dnaName(o[0])}, ${dnaPct(o[2])}</span></div>`).join("")}`;
      tipEl.hidden = false;
      tipEl.style.left = Math.max(0, Math.min(W - tipEl.offsetWidth, x + 14)) + "px";
      tipEl.style.top = Math.max(0, y - tipEl.offsetHeight - 14 < 0 ? y + 14 : y - tipEl.offsetHeight - 14) + "px";
    };
    g.onpointerleave = () => (tipEl.hidden = true);
  });
}

// Every open model against every closed lab: the closest of that lab's models that came out earlier.
function dnaGrid(root, d) {
  const count = {};
  d.grid.forEach(([, l]) => Object.keys(l).forEach((k) => (count[k] = (count[k] || 0) + 1)));
  const labs = Object.keys(count).filter((k) => count[k] >= 8).sort((a, b) => count[b] - count[a]);
  const list = d.grid.map(([id, l]) => ({ m: map.get(id), l, o: d.origins.find((o) => o[0] === id) })).filter((x) => x.m).sort((a, b) => b.m.si - a.m.si);
  root.innerHTML = `<div class="dna-heat dna-grid"><table><thead><tr><th>Open model</th>${labs.map((k) => `<th scope="col"><img src="icons/${esc(ICONS.labs[k])}" alt=""><span>${esc(labName(k))}</span></th>`).join("")}<th>Closest</th><th>Against luck</th></tr></thead><tbody>
    ${list.map(({ m, l, o }) => `<tr><th scope="row"><a href="#dna/${esc(m.id)}" data-dna="${esc(m.id)}">${esc(m.name)}</a></th>${labs.map((k) => { const v = l[k]; if (!v) return '<td class="none" title="No earlier model with enough shared tests">·</td>';
      const a = Math.max(0, v[1]) / 0.62; return `<td style="background:rgba(36,87,214,${Math.min(0.88, a * 0.88).toFixed(2)});color:${v[1] > 0.52 ? "#fff" : "var(--ink)"}" title="${esc(m.name)} and ${dnaName(v[0])}: ${dnaPct(v[1])}, ${v[2]} shared tests"><button type="button" data-dna="${esc(m.id)}" data-other="${esc(v[0])}" aria-label="Compare ${esc(m.name)} with ${dnaName(v[0])}, ${dnaPct(Math.max(0, v[1]))} match">${v[1] > 0 ? Math.round(v[1] * 100) : "0"}</button></td>`; }).join("")}<td class="best">${o ? dnaName(o[1]) : "—"}</td><td class="luck ${o ? dnaChance(o[5])[1] : ""}">${o ? dnaChance(o[5])[0] : "—"}</td></tr>`).join("")}</tbody></table></div>
    <p class="clock-note">Each number is the match, in %, with that lab’s closest earlier model. Pick one to compare the two models.</p>`;
}

function dnaHeat(root, d) {
  const cats = [...new Set(d.labs.flatMap((l) => Object.keys(l.cats)))].filter((c) => d.labs.filter((l) => l.cats[c]).length >= 5).sort();
  const tint = (v) => { const a = Math.min(1, Math.abs(v) / 4); return v >= 0 ? `rgba(36,87,214,${(a * 0.82).toFixed(2)})` : `rgba(194,65,45,${(a * 0.82).toFixed(2)})`; };
  root.innerHTML = `<table><thead><tr><th></th>${d.labs.map((l) => `<th scope="col" title="${esc(labName(l.id))}, ${l.models} models"><img src="icons/${esc(ICONS.labs[l.id])}" alt="${esc(labName(l.id))}"><span>${esc(labName(l.id))}</span></th>`).join("")}</tr></thead><tbody>
    ${cats.map((c) => `<tr><th scope="row">${esc(customCategoryLabel(c))}</th>${d.labs.map((l) => { const v = l.cats[c];
      return v ? `<td style="background:${tint(v[0])};color:${Math.abs(v[0]) > 3.6 ? "#fff" : "var(--ink)"}" title="${esc(labName(l.id))}, ${esc(customCategoryLabel(c).toLowerCase())}: ${dnaPts(v[0])} SI points from ${v[1]} models">${dnaPts(v[0])}</td>` : `<td class="none" title="Not enough results">·</td>`; }).join("")}</tr>`).join("")}</tbody></table>`;
}
