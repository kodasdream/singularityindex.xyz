// Sizes tab, model-card size line and the methodology section for model size estimates.
let sizeRequest, sizeData;
function loadSizes() {
  return (sizeRequest ||= fetch("data/sizes.json?v=jan02c", { cache: "no-cache" })
    .then((r) => r.json())
    .then((d) => {
      d.byId = new Map(d.models.map((m) => [m.id, m]));
      d.benchById = new Map(d.benchmarks.map((b) => [b.id, b]));
      return (sizeData = d);
    })
    .catch((err) => {
      sizeRequest = null;
      throw err;
    }));
}
const fmtSize = (b) =>
  b >= 1000
    ? (b / 1000).toFixed(2) + "T"
    : b >= 10
      ? Math.round(b) + "B"
      : b < 0.1 ? +(b * 1000).toPrecision(2) + "M" : b.toFixed(1) + "B";
const tickSize = (b) => (b >= 1000 ? b / 1000 + "T" : b + "B");
const sizeYear = (d) => {
  const [y, m, dd] = d.split("-").map(Number);
  return y + (m - 1) / 12 + (dd - 1) / 365;
};

// Model card: one line under the stats, filled once the size data has loaded.
function sizeLineHtml(s) {
  if (!s) return "";
  if (s.basis === "disclosed")
    return (
      "<p class=\"sz-line\"><strong>" + fmtSize(s.size) + " parameters</strong>" +
      (s.active && s.active < s.size ? ", " + fmtSize(s.active) + " active" : "") +
      (s.familyReference ? " · family reference.</p>" : " · disclosed by the lab.</p>")
    );
  return (
    "<p class=\"sz-line\"><strong>~" + fmtSize(s.size) + " parameters</strong> (80% error band " +
    fmtSize(s.lo) + " to " + fmtSize(s.hi) +
    "). V2 estimate based on our formula, found in <a href=\"#method/sizes\">methodologies</a>.</p>"
  );
}
function benchSizeHtml(b) {
  if (!b) return "";
  const sgn = (v) => (v >= 0 ? "+" : "−") + num(Math.abs(v), 1);
  const sz = "<strong>Size sensitivity " + b.score + "/100</strong> (" + sgn(b.per10x) + " SI/10×" + (b.sized < 4 ? ", avg" : "") + ")";
  const ef = b.effort == null
    ? "Effort n/a"
    : "<strong>Effort sensitivity " + b.effort + "/100</strong> (" + sgn(b.effortStep) + " SI/step)";
  return '<p class="sz-line">' + sz + " · " + ef + ' · <a href="#method/sizes">Methodology</a></p>';
}
function fillSizeLine(id, isModel = true) {
  loadSizes()
    .then((d) => {
      const el = modal.querySelector("#sizeLine");
      if (el) el.innerHTML = isModel ? sizeLineHtml(d.byId.get(id)) : benchSizeHtml(d.benchById.get(id));
    })
    .catch(() => {});
}

// Methodology page section.
function sizeMethodHtml() {
  return `<h2 id="size-method">06 &nbsp; Model size estimates · V2</h2>
  <p>We estimate how many parameters a model has from how it performs, what it costs, how fast it runs and when it came out. The estimate learns from models whose size is known. It never feeds back into SI.</p>
  <p>Treat it as a rough range: known sizes were usually within about 2.5 times the estimate, so an estimate of 1T means roughly 400B to 2.5T.</p>
  <p><a href="#sizes">Model estimates</a> &nbsp; / &nbsp; <a href="#sizes/accuracy">Validation results</a></p>
  <p class="num">Estimated billions = 10<sup>intercept + weighted inputs + weighted benchmark gaps</sup> × (0.5 if looped, 1 otherwise)</p>
  ${exact([
    "V2 uses 32 inputs and derived terms plus up to 221 benchmark signals in the January 1 fit. Signals overlap, and coverage varies by model.",
    "The equation gives the first prediction. Its weights are fitted together in log space with a ridge penalty. The loop factor stays fixed. Reference adjustments and tier rules come after.",
    "Sizes are total parameters, including inactive experts. N-gram lookup tables don’t count.",
    "Independent estimates need five fitted benchmarks. A family reference uses the known count of a related release or configuration.",
    "GPT-Ada shares GPT-6.3 Astra’s estimate and error band under a provisional common-base assumption. Only Astra enters training. Ada’s 30 December 2026 date is hypothetical.",
  ], "How the estimate is built")}
  ${exact([
    "<strong>Capability and time.</strong> The gap to the best model of the lab and of the world at release, the release date, a separate trend from 2026 onward, lab, product tier and open or closed weights.",
    "<strong>Architecture.</strong> Expert routing where known, context length, image and video input, and reasoning support.",
    "<strong>Looped models</strong> get a fixed 0.5× multiplier, because reusing layers adds compute without adding stored parameters. The multiplier is an assumption, and architecture labels can be uncertain.",
    "<strong>Price and speed.</strong> Blended API price, subscription cost per task at the highest well-observed effort, cache price, output to input price ratio, output speed, time to first token, SI gained per effort step, and relative answer and reasoning token use.",
    "<strong>Factual recall.</strong> Omniscience accuracy, with separate terms above and below 30%.",
    "<strong>Benchmark gaps.</strong> How far a model lands above or below its expected scores, overall and by topic: factual knowledge, coding, math, agent tasks, professional work and science. We also compare knowledge with coding and agent performance.",
    "Each gap is divided by the larger of 0.1 and √(p · (1 − p)), where p is the expected score, then clipped to ±1. It is weighted by benchmark quality to the power 1.5. A missing signal counts as zero.",
    "The sensitivity table on the Sizes page describes past patterns. It doesn’t set these weights.",
  ], "What goes into it")}
  ${exact([
    "The fit compares models released within 14 days of each other, separately within a lab and across labs. For each group it matches the sum of log size differences divided by the sum of SI gaps.",
    "In the January 1 fit, +10 SI goes with 25.35× more parameters within a lab (54 pairs) and 8.89× across labs (870 pairs).",
    "These are averages and include other differences between models. Ten more SI doesn’t mean the same size change for every model.",
    "We use official counts and discounted reports. Family-derived counts, shared bases, equal sizes and SI ties are left out. Pairs where the better model is smaller stay in.",
  ], "How size grows with SI")}
  ${exact([
    "New models often lack a price, speed, recall score or model details. We fill each gap with the value expected for a model of the same SI, release date, lab, tier and weight availability. No parameter counts are used for this.",
    "Estimates for models with few results depend heavily on these expected values.",
    "Unverified size reports enter at 66% of the reported count. Five reports for the largest models enter in full, and two enter at 40%.",
    "Shared bases are downweighted. We combine the reference with a prediction made without that base, according to its uncertainty.",
    "Selected same-generation tiers are kept at least 2× apart per step.",
  ], "Missing data and reported sizes")}
  ${exact([
    "We hide one lab at a time, including all its known sizes, then predict them. The range is the 80th percentile of those errors.",
    "In the January 1 fit, 101 of 127 hidden sizes were within a factor of 2.39.",
    "The same band applies to every model. Models with few results are less certain than it suggests, and it differs from SI’s 90% range.",
    "These tests guided development, so they don’t independently verify the largest closed models.",
  ], "How the error band was tested")}`;
}

const sizeState = {source: "all", models: "", benchmarks: "", order: {}};
let sizeX = "si",
  sizeFilter = "all";
async function sizes() {
  app.innerHTML = "<p>Loading size estimates…</p>";
  let d;
  try {
    d = await loadSizes();
  } catch {
    if (route === "sizes") app.textContent = "Could not load size data. Please reload.";
    return;
  }
  if (route !== "sizes") return;
  const s = d.summary;
  const rows = d.models
    .map((x) => ({ ...x, m: map.get(x.id) }))
    .filter((x) => x.m && x.m.si != null && (x.m.date || x.m.sizeScenarioDate));
  const pct = (v) => Math.round(100 * v) + "%";
  const views = {models:"Models",chart:"Chart",benchmarks:"Benchmarks",accuracy:"Accuracy"};
  const sub = location.hash.split("/")[1];
  const view = Object.hasOwn(views, sub) ? sub : "models";
  const known = rows.filter((x) => x.basis !== "estimate").length;
  const links = `<div class="sz-links"><a href="#method/sizes">Methodology</a><a href="size-v2.webp">Infographic (December 20 fit)</a></div>`;
  app.classList.add("sizes");
  app.innerHTML = `${intro("Model sizes", "Total parameters, disclosed or estimated from performance, timing and cost.", [[rows.length, "Models"], [known, "Known sizes"]])}
  <div class="tools">
    <input type="search" id="sz-mq" data-view="models" placeholder="Search models or labs…" aria-label="Search models or labs">
    <select id="sz-source" data-view="models" aria-label="Size source"><option value="all">All sources</option><option value="estimate">Estimates</option><option value="official">Disclosed</option><option value="family">Family references</option></select>
    <div class="segments" data-view="chart"><button data-x="si">By SI</button><button data-x="date">By date</button></div>
    <div class="segments" data-view="chart"><button data-f="all">All</button><button data-f="est">Estimates</button><button data-f="frontier">SI 155+</button></div>
    <label class="sz-check" data-view="chart"><input id="sz-bands" type="checkbox" checked>Error bands</label>
    <input type="search" id="sz-bq" data-view="benchmarks" placeholder="Search benchmarks…" aria-label="Search benchmarks">
    <div class="segments sz-views" aria-label="Size views">${Object.entries(views).map(([k,label])=>`<button data-go="${k}" class="${k===view?"on":""}" aria-pressed="${k===view}">${label}</button>`).join("")}</div>
  </div>
  <section class="panel" data-view="models">
    <div class="sz-top"><small><span id="sz-count" aria-live="polite"></span> · 80% error band ÷${s.spread} to ×${s.spread}</small>${links}</div>
    <div class="scroll"><table id="sz-mtab"></table></div><div class="pager row" id="sz-mpage"></div>
  </section>
  <section class="panel" data-view="chart">
    <div class="sz-top"><small>~${s.local.toFixed(0)}× more parameters per +10 SI within a lab, ~${s.cross.toFixed(0)}× across labs</small>${links}</div>
    <div class="sz-body"><div id="sz-plot"></div>
    <div class="sz-key"><span><i style="background:#15171c"></i>Known size</span><span><i style="background:#2457d6"></i>Estimate</span></div></div>
  </section>
  <section class="panel" data-view="benchmarks">
    <div class="sz-top"><small id="sz-bcount"></small>${links}</div>
    <p class="sz-lead">Scores run from 1 to 100 with the average at 50. High size sensitivity rewards bigger models beyond their capability, as factual recall does. High effort sensitivity rewards longer reasoning.</p>
    <div class="scroll"><table id="sz-btab"></table></div><div class="pager row" id="sz-bpage"></div>
  </section>
  <section class="panel" data-view="accuracy">
    <div class="sz-top"><small>Each lab was hidden from the fit, then predicted</small>${links}</div>
    <div class="sz-stats">
      <div><b>${s.model.n}</b><small>Known sizes tested</small></div>
      <div><b>${pct(s.model.within2x)}</b><small>Within 2×</small></div>
      <div><b>${pct(s.model155.within3x)}</b><small>Within 3× at SI 155+</small></div>
      <div><b>${s.spread}×</b><small>80% error band</small></div>
    </div>
    <div class="sz-grid"><div id="sz-cv"></div><div><table class="sz-acc"><tr><th></th><th>Within 2×</th><th>Within 3×</th></tr>
    <tr><td><strong>SI 155+</strong></td><td><strong>${pct(s.model155.within2x)}</strong></td><td><strong>${pct(s.model155.within3x)}</strong></td></tr>
    <tr><td>Official sizes</td><td>${pct(s.official.within2x)}</td><td>${pct(s.official.within3x)}</td></tr>
    <tr><td>Closed models</td><td>${pct(s.closed.within2x)}</td><td>${pct(s.closed.within3x)}</td></tr>
    <tr><td>All known sizes</td><td>${pct(s.model.within2x)}</td><td>${pct(s.model.within3x)}</td></tr></table>
    <p class="sz-note">The shaded area marks predictions within 2×. The set has ${s.official.n} official sizes and ${s.model.n-s.official.n} family references. The largest is 2.8T.</p></div></div>
  </section>
  <div class="sz-tip" id="sz-tip"></div>`;
  document.querySelectorAll(".sizes [data-go]").forEach((b) => (b.onclick = () => (location.hash = b.dataset.go === "models" ? "#sizes" : "#sizes/" + b.dataset.go)));
  document.querySelectorAll(".sizes [data-view]").forEach(el => { if (el.dataset.view !== view) el.remove(); });
  if (view === "models") { $("#sz-source").value = sizeState.source; $("#sz-mq").value = sizeState.models; }
  if (view === "benchmarks") $("#sz-bq").value = sizeState.benchmarks;
  const tip = $("#sz-tip");
  const showTip = (e, h) => {
    tip.innerHTML = h;
    tip.style.opacity = 1;
    tip.style.left = Math.min(innerWidth - 300, e.clientX + 14) + "px";
    tip.style.top = e.clientY + 14 + "px";
  };
  const hideTip = () => (tip.style.opacity = 0);
  const est = (x) => x.basis === "estimate";
  const color = (x) => (est(x) ? "#2457d6" : "#15171c");

  function plot() {
    document.querySelectorAll(".sizes [data-x]").forEach((b) => b.classList.toggle("on", b.dataset.x === sizeX));
    document.querySelectorAll(".sizes [data-f]").forEach((b) => b.classList.toggle("on", b.dataset.f === sizeFilter));
    const W = Math.max(380,Math.min(innerWidth * .87,1100)), H = Math.min(530,W * .9 + 90), L = 60, R = 20, T = 16, Bm = 46;
    let ms = rows.filter(x => sizeX === "si" || x.m.date).filter((x) => sizeFilter === "all" || (sizeFilter === "est" ? est(x) : x.m.si >= 155));
    const xv = (x) => (sizeX === "si" ? x.m.si : sizeYear(x.m.date));
    const xs = ms.map(xv);
    const pad = sizeX === "si" ? 1.5 : 0.15;
    const x0 = Math.min(...xs) - pad, x1 = Math.max(...xs) + pad;
    const lo = Math.log10(Math.max(1e-12, Math.min(...ms.map((x) => x.lo ?? x.size)))) - 0.1;
    const hi = Math.log10(Math.max(...ms.map((x) => x.hi ?? x.size))) + 0.1;
    const X = (v) => L + ((W - L - R) * (v - x0)) / (x1 - x0);
    const Y = (v) => T + (H - T - Bm) * (1 - (Math.log10(v) - lo) / (hi - lo));
    let g = "";
    for (let e = Math.ceil(lo - 1); e <= hi; e++)
      for (const k of [1, 3]) {
        const v = k * 10 ** e;
        if (Math.log10(v) < lo || Math.log10(v) > hi) continue;
        g += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="#dfe1e6" stroke-width="${k == 1 ? 1.2 : 0.6}" /><text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end" class="sz-ax">${tickSize(v)}</text>`;
      }
    const step = (W < 620 ? 2 : 1) * (sizeX === "si" ? (x1 - x0 > 40 ? 10 : x1 - x0 > 15 ? 5 : 2) : 1);
    for (let v = Math.ceil(x0 / step) * step; v <= x1; v += step)
      g += `<line x1="${X(v)}" x2="${X(v)}" y1="${T}" y2="${H - Bm}" stroke="#e8e9ed" /><text x="${X(v)}" y="${H - Bm + 19}" text-anchor="middle" class="sz-ax">${v}</text>`;
    g += `<text x="${(L + W - R) / 2}" y="${H - 6}" text-anchor="middle" class="sz-ax sz-axt">${sizeX === "si" ? "Singularity Index" : "Release date"}</text>`;
    ms = [...ms].sort((a, b) => (est(b) ? 1 : 0) - (est(a) ? 1 : 0));
    const cand = [];
    for (const x of ms) {
      const cx = X(xv(x));
      if (est(x) && $("#sz-bands").checked) g += `<line x1="${cx}" x2="${cx}" y1="${Y(x.hi)}" y2="${Y(x.lo)}" stroke="#2457d6" stroke-opacity=".26" stroke-width="2" />`;
      g += `<circle data-id="${esc(x.id)}" cx="${cx}" cy="${Y(x.size)}" r="${x.m.si >= 165 ? 6 : 4.5}" fill="${color(x)}" fill-opacity="${est(x) ? 0.9 : 0.72}" stroke="#fff" stroke-width="1.2" />`;
      if (sizeFilter === "frontier" && sizeX === "si" && x.m.si >= 163) cand.push([x, cx, Y(x.size)]);
    }
    // Greedy labels: four spots around each dot, skipped when all collide.
    const boxes = [];
    cand.sort((a, b) => b[0].m.si - a[0].m.si).forEach(([x, cx, cy]) => {
      const w = x.m.name.length * 6.4, h = 13;
      for (const [dx, dy, a] of [[9, 4, "start"], [-9, 4, "end"], [0, -11, "middle"], [0, 19, "middle"]]) {
        const bx = a === "start" ? cx + dx : a === "end" ? cx + dx - w : cx - w / 2, by = cy + dy - 11;
        if (bx < L || bx + w > W - 4 || boxes.some((b) => bx < b[0] + b[2] && bx + w > b[0] && by < b[1] + b[3] && by + h > b[1])) continue;
        boxes.push([bx, by, w, h]);
        g += `<text x="${cx + dx}" y="${cy + dy}" text-anchor="${a}" class="sz-lab">${esc(x.m.name)}</text>`;
        break;
      }
    });
    const el = $("#sz-plot");
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Model size against ${sizeX === "si" ? "SI" : "release date"}">${g}</svg>`;
    el.querySelectorAll("circle").forEach((c) => {
      const x = sizeData.byId.get(c.dataset.id), m = map.get(c.dataset.id);
      c.onmousemove = (e) =>
        showTip(e, `<b>${esc(m.name)}</b><br>SI ${num(m.si, 2)} · ${m.status || date(m.date)}<br>${est(x) ? "~" + fmtSize(x.size) + " · 80% error band " + fmtSize(x.lo) + " to " + fmtSize(x.hi) + "<br>Estimate" : fmtSize(x.size) + (x.familyReference ? " · family reference" : " · disclosed")}`);
      c.onmouseleave = hideTip;
      c.onclick = () => inspect(c.dataset.id);
    });
  }
  document.querySelectorAll(".sizes [data-x]").forEach((b) => (b.onclick = () => { sizeX = b.dataset.x; plot(); }));
  document.querySelectorAll(".sizes [data-f]").forEach((b) => (b.onclick = () => { sizeFilter = b.dataset.f; plot(); }));
  if (view === "chart") { $("#sz-bands").onchange = plot; plot(); }

  function table(sel, cols, data, search, initial) {
    const isModel = sel === "#sz-mtab";
    const field = isModel ? "models" : "benchmarks";
    let [key, dir] = sizeState.order[field] || [initial, -1];
    const el = $(sel);
    if (!el) return;
    const pager = $(isModel ? "#sz-mpage" : "#sz-bpage");
    let page = 0;
    function draw(keep) {
      if (keep !== true) page = 0;
      const q = (search?.value || "").toLowerCase();
      let rs = data.filter((r) => !q || cols.some((c) => String(c.q ? c.q(r) : r[c.k] ?? "").toLowerCase().includes(q)));
      sizeState[field] = search.value;
      sizeState.order[field] = [key,dir];
      if (isModel) {
        rs = rs.filter(x => sizeState.source==="all" || sizeState.source===(est(x)?"estimate":x.familyReference?"family":"official"));
        $("#sz-count").textContent = rs.length + (rs.length===1?" model":" models");
      } else $("#sz-bcount").textContent = rs.length + (rs.length===1?" benchmark":" benchmarks");
      if (key !== null) {
        const c = cols[key], v = (r) => (c.s ? c.s(r) : r[c.k]);
        rs = [...rs].sort((a, b) => ((v(a) ?? -1e9) > (v(b) ?? -1e9) ? 1 : (v(a) ?? -1e9) < (v(b) ?? -1e9) ? -1 : 0) * dir);
      }
      const total = rs.length, start = page * 25;
      rs = rs.slice(start, start + 25);
      pager.hidden = total <= 25;
      pager.innerHTML = `<small>${start + 1}–${Math.min(start + 25, total)} of ${total}</small><div class="actions"><button data-step="-1" ${page ? "" : "disabled"}>Previous</button><button data-step="1" ${start + 25 >= total ? "disabled" : ""}>Next</button></div>`;
      pager.querySelectorAll("button").forEach((b) => (b.onclick = () => { page += +b.dataset.step; draw(true); el.closest(".panel").scrollIntoView({ block: "start" }); }));
      el.innerHTML =
        "<thead><tr>" + cols.map((c, i) => `<th tabindex="0" aria-sort="${key===i?(dir<0?"descending":"ascending"):"none"}" data-i="${i}" class="${c.n ? "n" : ""}">${c.h}${key===i?(dir<0?" ↓":" ↑"):""}</th>`).join("") + "</tr></thead><tbody>" +
        rs.map((r) => `<tr${r.click ? ` data-id="${esc(r.click)}"` : ""}>` + cols.map((c) => `<td class="${c.n ? "n" : ""}">${c.f ? c.f(r) : esc(r[c.k])}</td>`).join("") + "</tr>").join("") + "</tbody>";
      if (!rs.length) el.tBodies[0].innerHTML = `<tr><td colspan="${cols.length}">No matches. Try a different name or filter.</td></tr>`;
      el.querySelectorAll("th,tr[data-id]").forEach(node => {
        node.tabIndex=0;
        node.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();node.click();if(node.matches("th")) el.querySelectorAll("th")[key].focus()}};
      });
      el.querySelectorAll("th").forEach((th) => (th.onclick = () => { const i = +th.dataset.i; dir = key === i ? -dir : -1; key = i; draw(); }));
      el.querySelectorAll("tr[data-id]").forEach((tr) => (tr.onclick = () => inspect(tr.dataset.id)));
    }
    if(isModel) $("#sz-source").onchange=e=>{sizeState.source=e.target.value;draw()};
    if (search) search.oninput = () => draw();
    draw();
  }
  const span = 14;
  table("#sz-btab", [
    { h: "Benchmark", k: "name", f: (b) => identity(map.get(b.id) || { name: b.name, categories: [] }, b.category.replaceAll("-", " ")) },
    { h: 'Size<span class="wide"> sensitivity</span>', k: "score", n: 1, f: (b) => `<span class="sz-score"><b>${b.score}</b><i style="--w:${b.score}%"></i></span>` },
    { h: 'Effort<span class="wide"> sensitivity</span>', k: "effort", n: 1, s: (b) => b.effort ?? -1, f: (b) => (b.effort == null ? '<span class="sz-na"><span class="wide">Not enough data</span><span class="slim">—</span></span>' : `<span class="sz-score sz-effort"><b>${b.effort}</b><i style="--w:${b.effort}%"></i></span>`) },
    { h: "SI per 10× size", k: "per10x", n: 1, f: (b) => (b.per10x > 0 ? "+" : "") + num(b.per10x, 1) },
    { h: "80% range", k: "per10x", s: (b) => b.per10x, f: (b) => {
        const P = (v) => Math.max(0, Math.min(100, 50 + (50 * v) / span)), c = b.per10x;
        return `<div class="sz-bar"><u style="left:${P(c - b.err)}%;width:${P(c + b.err) - P(c - b.err)}%"></u><i style="left:${Math.min(P(0), P(c))}%;width:${Math.abs(P(c) - P(0))}%;background:${c > 0 ? "#2457d6" : "#c93d20"}"></i></div>`;
      } },
    { h: "Size share", k: "share", n: 1, f: (b) => num(100 * b.share, 1) + "%" },
    { h: "Sized models", k: "sized", n: 1 },
  ], d.benchmarks.map((b) => ({ ...b, click: map.get(b.id) ? b.id : null })), $("#sz-bq"), 1);
  const maxB = Math.max(...rows.map(r=>r.size));
  table("#sz-mtab", [
    { h: "Model", k: "name", q: (x) => x.m.name + " " + x.m.lab + " " + labName(x.m.lab), s: (x) => x.m.name, f: (x) => identity(x.m, labName(x.m.lab) + (x.m.open ? " · Open weights" : "")) },
    { h: "Released", k: "date", s: (x) => x.m.date || "", f: (x) => `<span class="nw">${x.m.date ? date(x.m.date) : "—"}</span>` },
    { h: "SI", k: "si", n: 1, s: (x) => x.m.si, f: (x) => num(x.m.si, 2) },
    { h: "Parameters", k: "size", n: 1, f: (x) => `<div class="sz-number${est(x) ? "" : " sz-known"}"><i style="--pct:${100*x.size/maxB}%"></i><strong>${est(x) ? "~" : ""}${fmtSize(x.size)}</strong></div>` },
    { h: "80% error band", k: "lo", n: 1, f: (x) => (est(x) ? `<span class="nw">${fmtSize(x.lo)} to ${fmtSize(x.hi)}</span>` : "") },
    { h: "Active", k: "active", n: 1, f: (x) => (x.active && x.active < x.size ? fmtSize(x.active) : "") },
    { h: "Basis", k: "basis", s:x=>x.familyReference?"family":x.basis, f: (x) => est(x) ? "Estimate" : x.familyReference ? "Family" : "Disclosed" },
  ], rows.map((x) => ({ ...x, click: x.id })), $("#sz-mq"), 2);

  // Cross-validation scatter.
  if (view === "accuracy") (() => {
    const W = 520, H = 440, L = 78, Bm = 42, T = 10, R = 12, extents = d.cv.flatMap((c) => [c.true, c.pred]);
    const lo = Math.min(-0.3, ...extents) - 0.08, hi = Math.max(4.5, ...extents) + 0.08;
    const X = (v) => L + ((W - L - R) * (v - lo)) / (hi - lo), Y = (v) => T + (H - T - Bm) * (1 - (v - lo) / (hi - lo));
    let g = `<clipPath id="szc"><rect x="${L}" y="${T}" width="${W - L - R}" height="${H - T - Bm}" /></clipPath><g clip-path="url(#szc)"><polygon points="${X(lo)},${Y(lo + 0.301)} ${X(hi)},${Y(hi + 0.301)} ${X(hi)},${Y(hi - 0.301)} ${X(lo)},${Y(lo - 0.301)}" fill="#dfe8fb" /><line x1="${X(lo)}" y1="${Y(lo)}" x2="${X(hi)}" y2="${Y(hi)}" stroke="#2457d6" stroke-width="1.2" /></g>`;
    for (let e = 0; e <= 4; e++)
      g += `<text x="${L - 8}" y="${Y(e) + 4}" text-anchor="end" class="sz-ax">${tickSize(10 ** e)}</text><text x="${X(e)}" y="${H - Bm + 18}" text-anchor="middle" class="sz-ax">${tickSize(10 ** e)}</text>`;
    g += `<text x="${(L + W) / 2}" y="${H - 4}" text-anchor="middle" class="sz-ax sz-axt">Known size</text><text transform="translate(12 ${(T + H - Bm) / 2}) rotate(-90)" text-anchor="middle" class="sz-ax sz-axt">Predicted</text>`;
    d.cv.forEach((c, i) => (g += `<circle data-i="${i}" cx="${X(c.true)}" cy="${Y(c.pred)}" r="4" fill="#15171c" fill-opacity=".68" stroke="#fff" />`));
    const el = $("#sz-cv");
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Predicted against reference size">${g}</svg>`;
    el.querySelectorAll("circle").forEach((c) => {
      const r = d.cv[c.dataset.i];
      c.onmousemove = (e) => showTip(e, `<b>${esc(r.name)}</b><br>Reference ${fmtSize(10 ** r.true)} · predicted ${fmtSize(10 ** r.pred)}`);
      c.onmouseleave = hideTip;
    });
  })();
}
