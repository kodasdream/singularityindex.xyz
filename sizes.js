// Sizes tab, model-card size line and the methodology section for model size estimates.
let sizeRequest, sizeData;
function loadSizes() {
  return (sizeRequest ||= fetch("data/sizes.json?v=dec20si")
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
    ? (b / 1000).toFixed(b >= 10000 ? 0 : 1) + "T"
    : b >= 10
      ? Math.round(b) + "B"
      : b < 0.1 ? +(b * 1000).toPrecision(2) + "M" : b.toFixed(1) + "B";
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
      " · disclosed by the lab.</p>"
    );
  return (
    "<p class=\"sz-line\"><strong>~" + fmtSize(s.size) + " parameters</strong> (estimated range " +
    fmtSize(s.lo) + " to " + fmtSize(s.hi) +
    "). Crude estimate based on our formula, found in <a href=\"#method\">methodologies</a>.</p>"
  );
}
function benchSizeHtml(b) {
  if (!b) return "";
  const sgn = (v) => (v >= 0 ? "+" : "−") + num(Math.abs(v), 1);
  const sz = "<strong>Size sensitivity " + b.score + "/100</strong> (" + sgn(b.per10x) + " SI/10×" + (b.sized < 4 ? ", avg" : "") + ")";
  const ef = b.effort == null
    ? "Effort n/a"
    : "<strong>Effort sensitivity " + b.effort + "/100</strong> (" + sgn(b.effortStep) + " SI/step)";
  return '<p class="sz-line">' + sz + " · " + ef + ' · <a href="#method">Methodology</a></p>';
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
  // Read the chosen scale from this build, including local A/B builds.
  loadSizes().then(({ summary }) => {
    document.querySelectorAll("[data-anchor-note]").forEach((el) => { el.hidden = !summary.anchorScale; });
    document.querySelectorAll("[data-sz]").forEach((el) => {
      const value = summary[el.dataset.sz];
      if (Number.isFinite(value)) el.textContent = String(value);
    });
  }).catch(() => {});
  return (
    '<h2 id="size-method">06 &nbsp; Estimate model size</h2>' +
    "<p>Parameter counts on the Sizes tab and in model details are disclosed by the lab where available. Other models with at least five SI fits get a crude estimate from release date, SI, price, speed and benchmark results. Sizes are total parameters; mixture-of-experts models use fewer per token.</p>" +
    '<p hidden data-anchor-note><strong>Flagship adjustment.</strong> For matched lower tiers, we multiply the base estimate by (base scale / <span data-sz="anchorScale"></span>) raised to the positive SI gap below the family flagship divided by ten. This preserves price, date and other differences in the base estimates. Models at or above the flagship SI keep their base estimate. Ranges move by the same factor. The validation statistics cover the base model only.</p>' +
    '<p><strong>Scaling.</strong> The base model averages 4× and 8× scaling in log<sub>10</sub> space (about <span data-sz="per10si">S</span>× total parameters per +10 SI) at the same release date, holding other factors constant. This is a fixed modeling choice. Within-lab comparisons vary with the launch window and minimum benchmark coverage.</p>' +
    '<p><strong>Efficiency.</strong> At constant SI, the annualized parameter multiplier starts at 0.12× in January 2026 and reaches 0.04× by year-end. The rate changes gradually, so the multiplier across 2026 as a whole is about 0.069× (14.4-fold efficiency gain). The model uses 0.12× per year before 2026 and 0.04× per year from 2027 onward. The latter compounds to 0.0016× over two years. These are assumptions, and extrapolating them far beyond observed releases is risky.</p>' +
    "<p><strong>Baseline.</strong> With that slope and efficiency curve, log<sub>10</sub>(size) is regressed on open weights, a gently regularized looped-transformer flag (<span data-sz=\"loopedFactor\">0.74</span>× in this fit), and the lab’s lag, which is how far the lab’s best SI trailed the frontier when the model came out (held at 1.29× per 10 SI behind). Each lab line (a lab’s open or closed models) and each launch (a lab line in one calendar quarter) gets a random effect, fitted by weighted EM with the other terms, so models launched together share a size level. Models above SI 155 count three times as much, and 2026 releases 1.5 times as much. Disclosed sizes and a few tiered low-confidence reference sizes for closed models anchor the fit (shared base weights are clustered to count once).</p>" +
    "<p><strong>Price and speed.</strong> Larger models cost more per token and per task, and generate tokens more slowly. To avoid double counting price, Artificial Analysis blended price is halved to 0.104 (down from 0.208) and paired with the $100+ subscription cost per task at maximum non-persistent reasoning effort (0.130, roughly half its free fit). Output speed enters at −0.206.</p>" +
    "<p><strong>Effort and tokens.</strong> Two small extra terms: how much SI a model gains per step of reasoning effort (half of its fitted weight), and how many answer and reasoning tokens it uses on Artificial Analysis benchmarks compared with other models (a quarter of its fitted weight).</p>" +
    '<p class="num">log<sub>10</sub>(size) = β₀ + log<sub>10</sub>(<span data-sz="per10si">S</span>)·(SI − 160)/10 + log<sub>10</sub>(0.12)·t − 0.24·a(t) + β₂·open + log<sub>10</sub>(1.29)·lag/10 + 0.104·log<sub>10</sub>(price) + 0.130·log<sub>10</sub>(sub100/task) − 0.206·log<sub>10</sub>(speed) + 0.09·effort gain − 0.02·tokens + β<sub>loop</sub>·looped + lab line + launch + ε, where t is years since January 2026 and a(t) is t² on [0, 1] then 2t − 1</p>' +
    "<p><strong>Size tiers.</strong> Names mark size tiers within a launch: Haiku, Sonnet, Opus and Fable; Luna, Terra, Sol and Astra; Hydrogen/Helium, Neon and Carbon/Argon; Glimmer, Ember, Spark, Wonder and Wonder Full; or Nano, Lite, Mini, Flash, Pro, Max and Ultra. Within a lab line, models released within 75 days of each other must be at least 2× apart per tier step, adjusted for ~4×/year category drift when dates differ. Interval walls propagate each sibling’s uncertainty.</p>" +
    "<p><strong>Size sensitivity.</strong> For every model and benchmark, the residual is logit(score) minus the score the benchmark curve predicts at the model’s SI. Each benchmark’s residuals are regressed on how much larger or smaller a model is than the baseline expects without the lab term, with 2026 releases counting 1.5 times as much. Empirical Bayes shrinks the slopes toward their common mean. Dividing by the benchmark’s own slope gives SI points per 10× size. The size sensitivity score maps that effect onto 1 to 100 with a normal curve 1.5 standard deviations wide, centred so the average benchmark in the SI fit scores 50.</p>" +
    "<p><strong>Effort sensitivity.</strong> For models measured at several reasoning efforts, each benchmark’s gain from the lowest to the highest measured effort is converted to SI points per effort step and averaged, with empirical Bayes shrinkage toward the overall mean. Benchmarks with fewer than three such models are not scored. The score uses the same 1 to 100 scale, with the average scored benchmark at 50.</p>" +
    "<p><strong>Estimate.</strong> The baseline is a Gaussian prior. Each benchmark residual is a noisy reading of size beyond the baseline, weighted by (quality / 100)<sup>1.5</sup> and capped at <span data-sz=cap>3</span> effectively independent benchmarks. That estimate is blended 50/50 with an objective category-tag knowledge-versus-reasoning residual axis (pure knowledge/factuality benchmarks minus coding/agentic/math benchmarks). The blended correction is damped by 0.25 × N / (N + 10), where N is the quality-weighted benchmark count, so sparse models stay closer to the baseline. Ranges are widened until 80% ranges cover 80% of held-out sizes.</p>"
  );
}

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
    .filter((x) => x.m && x.m.si != null && x.m.date);
  const pct = (v) => Math.round(100 * v) + "%";
  app.innerHTML = `<section class="sizes">
  <div class="eyebrow">Experimental</div><h1>How big are the models?</h1>
  <p>Parameter counts for models with an SI. Disclosed sizes come from the labs. Other models with at least five SI fits get a crude estimate from release date, SI, price, speed and the benchmarks that reward size beyond capability. See the <a href="#method">methodology</a>.</p>
  <div class="sz-stats">
    <div><span>Disclosed sizes</span><b>${s.disclosed}</b><small>anchor the estimates</small></div>
    <div><span>Base scale</span><b>×${s.per10si.toFixed(1)}</b><small>4×/8× mean per +10 SI${s.anchorScale ? " with " + s.anchorScale + "\u00d7 downward scaling for matched tiers" : ""}</small></div>
    <div><span>Efficiency gain</span><b>${(1 / s.perYearDec).toFixed(0)}× / year</b><small>Annualized at year-end 2026. Parameters for the same SI fall from ${s.perYear.toFixed(2)}× to ${s.perYearDec.toFixed(2)}× per year during 2026. The rate then holds steady.</small></div>
    <div><span>Base fit, SI 155+</span><b>${pct(s.model155.within3x)}</b><small>of ${s.model155.n} held-out reference sizes within 3×</small></div>
  </div>
  <h2>Size against SI</h2>
  <div class="sz-tools">
    <div class="sz-seg"><button data-x="si">By SI</button><button data-x="date">By release date</button></div>
    <div class="sz-seg"><button data-f="all">All</button><button data-f="est">Estimates</button><button data-f="frontier">SI 155+</button></div>
  </div>
  <div class="sz-panel"><div id="sz-plot"></div>
  <div class="sz-key"><span><i style="background:#15171c"></i>Disclosed</span><span><i style="background:#2457d6"></i>Estimate, with its estimated range</span></div></div>
  <h2>Which benchmarks reward size</h2>
  <p>Size sensitivity runs from 1 to 100, and the average benchmark in the SI fit scores 50. High scores reward size beyond capability, as with factual recall. Low scores favor smaller models at the same SI. Effort sensitivity uses the same scale for how much one more step of reasoning effort helps, where enough models were measured at several efforts. The other columns show the underlying effects.</p>
  <div class="sz-tools"><input type="search" id="sz-bq" placeholder="Search benchmarks" aria-label="Search benchmarks"></div>
  <div class="sz-panel sz-wrap"><div class="sz-scroll"><table id="sz-btab"></table></div></div>
  <h2>How accurate is the base estimate?</h2>
  <p>${s.anchorScale ? "These tests exclude the experimental flagship adjustment. " : ""}We held out one tenth of the reference models at a time and predicted their sizes using the rest. The band marks a factor of two either way.</p>
  <div class="sz-grid"><div class="sz-panel"><div id="sz-cv"></div></div>
  <div class="sz-panel"><table class="sz-acc"><tr><th></th><th>Within 2×</th><th>Within 3×</th></tr>
  <tr><td><strong>Models above SI 155</strong></td><td><strong>${pct(s.model155.within2x)}</strong></td><td><strong>${pct(s.model155.within3x)}</strong></td></tr>
  <tr><td>Above SI 155, baseline before benchmark and tier adjustments</td><td>${pct(s.baseline155.within2x)}</td><td>${pct(s.baseline155.within3x)}</td></tr>
  <tr><td>All models</td><td>${pct(s.model.within2x)}</td><td>${pct(s.model.within3x)}</td></tr>
  <tr><td>Models with 40+ quality-weighted results</td><td>${pct(s.model40.within2x)}</td><td>${pct(s.model40.within3x)}</td></tr>
  <tr><td>Lab lines held out (open and closed separately)</td><td>${pct(s.newLab.within2x)}</td><td>${pct(s.newLab.within3x)}</td></tr>
  <tr><td>80% ranges containing the true size</td><td colspan="2">${pct(s.model.coverage80)}</td></tr></table>
  <p class="sz-note">The fit is tuned for frontier models: models above SI 155 count three times as much, and the size multiplier per 10 SI is fixed. Older and smaller models are estimated less accurately.</p></div></div>
  <h2>Every model</h2>
  <div class="sz-tools"><input type="search" id="sz-mq" placeholder="Search models or labs" aria-label="Search models"></div>
  <div class="sz-panel sz-wrap"><div class="sz-scroll"><table id="sz-mtab"></table></div></div>
  <div class="sz-tip" id="sz-tip"></div>
  </section>`;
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
    const W = 1100, H = 580, L = 60, R = 20, T = 16, Bm = 46;
    let ms = rows.filter((x) => sizeFilter === "all" || (sizeFilter === "est" ? est(x) : x.m.si >= 155));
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
        g += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="#dfe1e6" stroke-width="${k == 1 ? 1.2 : 0.6}" /><text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end" class="sz-ax">${fmtSize(v)}</text>`;
      }
    const step = sizeX === "si" ? (x1 - x0 > 40 ? 10 : x1 - x0 > 15 ? 5 : 2) : 1;
    for (let v = Math.ceil(x0 / step) * step; v <= x1; v += step)
      g += `<line x1="${X(v)}" x2="${X(v)}" y1="${T}" y2="${H - Bm}" stroke="#e8e9ed" /><text x="${X(v)}" y="${H - Bm + 19}" text-anchor="middle" class="sz-ax">${v}</text>`;
    g += `<text x="${(L + W - R) / 2}" y="${H - 6}" text-anchor="middle" class="sz-ax sz-axt">${sizeX === "si" ? "SINGULARITY INDEX" : "RELEASE DATE"}</text>`;
    ms = [...ms].sort((a, b) => (est(b) ? 1 : 0) - (est(a) ? 1 : 0));
    const cand = [];
    for (const x of ms) {
      const cx = X(xv(x));
      if (est(x)) g += `<line x1="${cx}" x2="${cx}" y1="${Y(x.hi)}" y2="${Y(x.lo)}" stroke="#2457d6" stroke-opacity=".26" stroke-width="2" />`;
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
        showTip(e, `<b>${esc(m.name)}</b><br>SI ${num(m.si, 2)} · ${date(m.date)}<br>${est(x) ? "~" + fmtSize(x.size) + " · estimated range " + fmtSize(x.lo) + " to " + fmtSize(x.hi) + "<br>Estimate" : fmtSize(x.size) + " · disclosed"}`);
      c.onmouseleave = hideTip;
      c.onclick = () => inspect(c.dataset.id);
    });
  }
  document.querySelectorAll(".sizes [data-x]").forEach((b) => (b.onclick = () => { sizeX = b.dataset.x; plot(); }));
  document.querySelectorAll(".sizes [data-f]").forEach((b) => (b.onclick = () => { sizeFilter = b.dataset.f; plot(); }));
  plot();

  function table(sel, cols, data, search, initial) {
    let key = initial ?? null, dir = -1;
    const el = $(sel);
    function draw() {
      const q = (search?.value || "").toLowerCase();
      let rs = data.filter((r) => !q || cols.some((c) => String(c.q ? c.q(r) : r[c.k] ?? "").toLowerCase().includes(q)));
      if (key !== null) {
        const c = cols[key], v = (r) => (c.s ? c.s(r) : r[c.k]);
        rs = [...rs].sort((a, b) => ((v(a) ?? -1e9) > (v(b) ?? -1e9) ? 1 : (v(a) ?? -1e9) < (v(b) ?? -1e9) ? -1 : 0) * dir);
      }
      el.innerHTML =
        "<thead><tr>" + cols.map((c, i) => `<th data-i="${i}" class="${c.n ? "n" : ""}">${c.h}</th>`).join("") + "</tr></thead><tbody>" +
        rs.map((r) => `<tr${r.click ? ` data-id="${esc(r.click)}"` : ""}>` + cols.map((c) => `<td class="${c.n ? "n" : ""}">${c.f ? c.f(r) : esc(r[c.k])}</td>`).join("") + "</tr>").join("") + "</tbody>";
      el.querySelectorAll("th").forEach((th) => (th.onclick = () => { const i = +th.dataset.i; dir = key === i ? -dir : -1; key = i; draw(); }));
      el.querySelectorAll("tr[data-id]").forEach((tr) => (tr.onclick = () => inspect(tr.dataset.id)));
    }
    if (search) search.oninput = draw;
    draw();
  }
  const span = 14;
  table("#sz-btab", [
    { h: "Benchmark", k: "name", f: (b) => identity(map.get(b.id) || { name: b.name }, b.category) },
    { h: "Size sensitivity", k: "score", n: 1, f: (b) => `<span class="sz-score"><b>${b.score}</b><i style="--w:${b.score}%"></i></span>` },
    { h: "Effort sensitivity", k: "effort", n: 1, s: (b) => b.effort ?? -1, f: (b) => (b.effort == null ? '<span class="sz-na">Not enough data</span>' : `<span class="sz-score sz-effort"><b>${b.effort}</b><i style="--w:${b.effort}%"></i></span>`) },
    { h: "SI per 10× size", k: "per10x", n: 1, f: (b) => (b.per10x > 0 ? "+" : "") + num(b.per10x, 1) },
    { h: "80% range", k: "per10x", s: (b) => b.per10x, f: (b) => {
        const P = (v) => Math.max(0, Math.min(100, 50 + (50 * v) / span)), c = b.per10x;
        return `<div class="sz-bar"><u style="left:${P(c - b.err)}%;width:${P(c + b.err) - P(c - b.err)}%"></u><i style="left:${Math.min(P(0), P(c))}%;width:${Math.abs(P(c) - P(0))}%;background:${c > 0 ? "#2457d6" : "#c93d20"}"></i></div>`;
      } },
    { h: "Size share", k: "share", n: 1, f: (b) => num(100 * b.share, 1) + "%" },
    { h: "Sized models", k: "sized", n: 1 },
  ], d.benchmarks.map((b) => ({ ...b, click: map.get(b.id) ? b.id : null })), $("#sz-bq"), 1);
  table("#sz-mtab", [
    { h: "Model", k: "name", q: (x) => x.m.name + " " + x.m.lab, s: (x) => x.m.name, f: (x) => identity(x.m, x.m.lab + (x.m.open ? " · open weights" : "")) },
    { h: "Released", k: "date", s: (x) => x.m.date, f: (x) => `<span class="nw">${date(x.m.date)}</span>` },
    { h: "SI", k: "si", n: 1, s: (x) => x.m.si, f: (x) => num(x.m.si, 2) },
    { h: "Parameters", k: "size", n: 1, f: (x) => `<strong>${est(x) ? "~" : ""}${fmtSize(x.size)}</strong>` },
    { h: "Range", k: "lo", n: 1, f: (x) => (est(x) ? `<span class="nw">${fmtSize(x.lo)} to ${fmtSize(x.hi)}</span>` : "") },
    { h: "Active", k: "active", n: 1, f: (x) => (x.active && x.active < x.size ? fmtSize(x.active) : "") },
    { h: "Basis", k: "basis", f: (x) => `<span class="sz-tag ${x.basis}">${est(x) ? "Estimate" : "Disclosed"}</span>` },
  ], rows.map((x) => ({ ...x, click: x.id })), $("#sz-mq"), 2);

  // Cross-validation scatter.
  (() => {
    const W = 520, H = 440, L = 54, Bm = 42, T = 10, R = 12, extents = d.cv.flatMap((c) => [c.true, c.pred]);
    const lo = Math.min(-0.3, ...extents) - 0.08, hi = Math.max(4.5, ...extents) + 0.08;
    const X = (v) => L + ((W - L - R) * (v - lo)) / (hi - lo), Y = (v) => T + (H - T - Bm) * (1 - (v - lo) / (hi - lo));
    let g = `<clipPath id="szc"><rect x="${L}" y="${T}" width="${W - L - R}" height="${H - T - Bm}" /></clipPath><g clip-path="url(#szc)"><polygon points="${X(lo)},${Y(lo + 0.301)} ${X(hi)},${Y(hi + 0.301)} ${X(hi)},${Y(hi - 0.301)} ${X(lo)},${Y(lo - 0.301)}" fill="#dfe8fb" /><line x1="${X(lo)}" y1="${Y(lo)}" x2="${X(hi)}" y2="${Y(hi)}" stroke="#2457d6" stroke-width="1.2" /></g>`;
    for (let e = 0; e <= 4; e++)
      g += `<text x="${L - 8}" y="${Y(e) + 4}" text-anchor="end" class="sz-ax">${fmtSize(10 ** e)}</text><text x="${X(e)}" y="${H - Bm + 18}" text-anchor="middle" class="sz-ax">${fmtSize(10 ** e)}</text>`;
    g += `<text x="${(L + W) / 2}" y="${H - 4}" text-anchor="middle" class="sz-ax sz-axt">DISCLOSED</text><text transform="translate(12 ${(T + H - Bm) / 2}) rotate(-90)" text-anchor="middle" class="sz-ax sz-axt">PREDICTED WITHOUT IT</text>`;
    d.cv.forEach((c, i) => (g += `<circle data-i="${i}" cx="${X(c.true)}" cy="${Y(c.pred)}" r="4" fill="#15171c" fill-opacity=".68" stroke="#fff" />`));
    const el = $("#sz-cv");
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Predicted against disclosed size">${g}</svg>`;
    el.querySelectorAll("circle").forEach((c) => {
      const r = d.cv[c.dataset.i];
      c.onmousemove = (e) => showTip(e, `<b>${esc(r.name)}</b><br>Disclosed ${fmtSize(10 ** r.true)} · predicted ${fmtSize(10 ** r.pred)}`);
      c.onmouseleave = hideTip;
    });
  })();
}
