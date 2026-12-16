// Custom index weighting. The published SI is recovered exactly when every
// category and benchmark multiplier is 1. Multipliers scale the standard
// quality weight; fitted benchmark curves stay fixed.
let customState = null;
let customData = null;
let customLast = null;
let customFrame = 0;

const customFormatWeight = (v) =>
  (Math.round(v * 100) / 100).toFixed(2) + "×";
const customCategoryLabel = (c) => (c ? c[0].toUpperCase() + c.slice(1) : "");

function customInit() {
  if (customState && customData) return;
  const included = B.filter(
    (b) => b.included && b.eci != null && b.slope != null,
  );
  const counts = new Map();
  for (const b of included)
    for (const cat of b.categories) counts.set(cat, (counts.get(cat) || 0) + 1);
  const categories = [...counts.entries()].sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
  );
  const benchSorted = included
    .slice()
    .sort(
      (a, b) =>
        (counts.get(b.category) || 0) - (counts.get(a.category) || 0) ||
        a.category.localeCompare(b.category) ||
        a.name.localeCompare(b.name),
    );
  const models = [];
  for (const m of M) {
    const rows = [];
    for (let i = 0; i < included.length; i++) {
      const p = D.scores[included[i].id]?.[m.id];
      if (p == null || !Number.isFinite(p)) continue;
      rows.push({
        i,
        d: included[i].eci,
        a: included[i].slope,
        p,
        w: included[i].siWeight,
      });
    }
    if (rows.length) models.push({ m, rows });
  }
  customData = {
    included,
    categories,
    benchSorted,
    models,
    baseShort: models.filter((x) => x.rows.length < 5).length,
  };
  customState = {
    scope: "categories",
    category: Object.fromEntries(categories.map(([c]) => [c, 1])),
    benchmark: Object.fromEntries(included.map((b) => [b.id, 1])),
    search: "",
    modifiedOnly: false,
  };
}

function customMultipliers() {
  const mult = new Float64Array(customData.included.length);
  let active = 0;
  for (let i = 0; i < customData.included.length; i++) {
    const b = customData.included[i];
    const v =
      (b.categories.reduce((sum, c) => sum + customState.category[c], 0) / b.categories.length) *
      (customState.benchmark[b.id] ?? 1);
    mult[i] = v > 0 ? v : 0;
    if (mult[i] > 0) active++;
  }
  return { mult, active };
}

function customInverse(rows, mult) {
  const ds = [],
    as = [],
    ps = [],
    ws = [];
  for (const r of rows) {
    const w = r.w * mult[r.i];
    if (w > 0) {
      ds.push(r.d);
      as.push(r.a);
      ps.push(r.p);
      ws.push(w);
    }
  }
  const n = ds.length;
  if (!n) return null;
  let best = 0,
    bestLoss = Infinity;
  for (let c = 0; c <= 300; c++) {
    let loss = 0;
    for (let i = 0; i < n; i++) {
      const e = 1 / (1 + Math.exp(-as[i] * (c - ds[i]))) - ps[i];
      loss += ws[i] * e * e;
    }
    if (loss < bestLoss) {
      bestLoss = loss;
      best = c;
    }
  }
  if (best === 0 || best === 300) return null;
  let fineBest = best,
    fineLoss = Infinity;
  for (let k = 0; k <= 200; k++) {
    const c = best - 1 + (2 * k) / 200;
    let loss = 0;
    for (let i = 0; i < n; i++) {
      const e = 1 / (1 + Math.exp(-as[i] * (c - ds[i]))) - ps[i];
      loss += ws[i] * e * e;
    }
    if (loss < fineLoss) {
      fineLoss = loss;
      fineBest = c;
    }
  }
  return fineBest;
}

function customCompute() {
  const { mult, active } = customMultipliers();
  const results = [];
  let short = 0;
  for (const item of customData.models) {
    let count = 0;
    for (const r of item.rows) if (mult[r.i] > 0) count++;
    if (count < 5) {
      short++;
      continue;
    }
    const si = customInverse(item.rows, mult);
    if (si == null) continue;
    results.push({
      m: item.m,
      si,
      n: count,
      delta: item.m.si == null ? null : si - item.m.si,
    });
  }
  results.sort((a, b) => b.si - a.si || a.m.name.localeCompare(b.m.name));
  let changed = 0;
  for (const [c] of customData.categories)
    if (customState.category[c] !== 1) changed++;
  for (const b of customData.included)
    if (customState.benchmark[b.id] !== 1) changed++;
  return { results, active, short, changed };
}

function customChangedCount() {
  let changed = 0;
  for (const [c] of customData.categories)
    if (customState.category[c] !== 1) changed++;
  for (const b of customData.included)
    if (customState.benchmark[b.id] !== 1) changed++;
  return changed;
}

function customUpdateChangedUi() {
  const changed = customChangedCount();
  const label = $("#customChanged");
  if (label)
    label.textContent = changed
      ? changed + (changed === 1 ? " weight changed" : " weights changed")
      : "Default SI";
  const reset = $("#customReset");
  if (reset) reset.disabled = changed === 0;
}

function customSchedule() {
  if (customFrame) return;
  customFrame = requestAnimationFrame(() => {
    customFrame = 0;
    customLast = customCompute();
    customRenderResults();
  });
}

function customApplyBenchFilter() {
  const rows = document.querySelectorAll("#customBenchList .custom-bench-row");
  const q = customState.search.trim().toLowerCase();
  let visible = 0;
  rows.forEach((row) => {
    const match =
      (!q || row.dataset.search.includes(q)) &&
      (!customState.modifiedOnly ||
        customState.benchmark[row.dataset.id] !== 1);
    row.hidden = !match;
    if (match) visible++;
  });
  document.querySelectorAll("#customBenchList .custom-bench-group").forEach(
    (group) => {
      group.hidden = !group.querySelector(".custom-bench-row:not([hidden])");
    },
  );
  const empty = $("#customBenchEmpty");
  if (empty) empty.hidden = visible > 0;
}

function customWeightRow(input) {
  const v = Number(input.value);
  const wrap = input.closest(".custom-cat, .custom-bench-row");
  if (!wrap) return;
  const out = wrap.querySelector(".custom-val");
  if (out) out.textContent = customFormatWeight(v);
  const revert = wrap.querySelector(".custom-revert");
  if (revert) revert.hidden = v === 1;
  input.classList.toggle("modified", v !== 1);
  input.setAttribute("aria-valuetext", customFormatWeight(v));
}

function customRenderControls() {
  const body = $("#customControlBody");
  if (!body) return;
  const scope = $("#customScope");
  if (scope)
    scope.querySelectorAll("button").forEach((b) => {
      const on = b.dataset.scope === customState.scope;
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", String(on));
    });
  if (customState.scope === "categories") {
    body.innerHTML =
      '<div class="custom-cat-grid">' +
      customData.categories
        .map(([cat, count]) => {
          const v = customState.category[cat];
          return (
            '<div class="custom-cat' +
            (v !== 1 ? " modified" : "") +
            '" data-cat="' +
            esc(cat) +
            '"><div class="custom-cat-head"><div class="custom-cat-title"><strong>' +
            esc(customCategoryLabel(cat)) +
            "</strong><small>" +
            count +
            (count === 1 ? " benchmark" : " benchmarks") +
            '</small></div><div class="custom-weight"><output class="custom-val">' +
            customFormatWeight(v) +
            '</output><button type="button" class="custom-revert" data-revert-cat="' +
            esc(cat) +
            '" aria-label="Reset ' +
            esc(customCategoryLabel(cat)) +
            ' weight" title="Reset to 1.00×"' +
            (v === 1 ? " hidden" : "") +
            '>↺</button></div></div><input class="custom-range' +
            (v !== 1 ? " modified" : "") +
            '" type="range" min="0" max="3" step="0.05" value="' +
            v +
            '" data-cat="' +
            esc(cat) +
            '" aria-label="' +
            esc(customCategoryLabel(cat)) +
            ' weight" aria-valuetext="' +
            customFormatWeight(v) +
            '"></div>'
          );
        })
        .join("") +
      "</div>";
    return;
  }
  const groups = new Map();
  for (const b of customData.benchSorted) {
    if (!groups.has(b.category)) groups.set(b.category, []);
    groups.get(b.category).push(b);
  }
  body.innerHTML =
    '<div class="custom-bench-tools"><input class="custom-search" type="search" id="customSearch" placeholder="Search benchmarks…" aria-label="Search benchmarks" value="' +
    esc(customState.search) +
    '"><label class="custom-modified"><input type="checkbox" id="customModifiedOnly"' +
    (customState.modifiedOnly ? " checked" : "") +
    "> Modified only</label></div>" +
    '<div class="custom-bench-list" id="customBenchList">' +
    [...groups.entries()]
      .map(([cat, list]) => {
        return (
          '<div class="custom-bench-group" data-cat="' +
          esc(cat) +
          '"><div class="custom-bench-group-head"><span>' +
          esc(customCategoryLabel(cat)) +
          "</span><small>" +
          list.length +
          "</small></div>" +
          list
            .map((b) => {
              const v = customState.benchmark[b.id] ?? 1;
              const search = [
                b.name,
                b.id,
                b.source,
                ...b.categories,
              ]
                .join(" ")
                .toLowerCase();
              return (
                '<div class="custom-bench-row' +
                (v !== 1 ? " modified" : "") +
                '" data-id="' +
                esc(b.id) +
                '" data-search="' +
                esc(search) +
                '"><div class="custom-bench-info"><span class="custom-bench-name">' +
                identity(b) +
                "</span><small>" +
                esc(b.categories.map(customCategoryLabel).join(" · ") + (b.olderVersion ? " · ¼ base weight" : "")) +
                " · " +
                esc(b.source || "") +
                '</small></div><div class="custom-bench-control"><input class="custom-range' +
                (v !== 1 ? " modified" : "") +
                '" type="range" min="0" max="3" step="0.05" value="' +
                v +
                '" data-bench="' +
                esc(b.id) +
                '" aria-label="' +
                esc(b.name) +
                ' weight" aria-valuetext="' +
                customFormatWeight(v) +
                '"><output class="custom-val">' +
                customFormatWeight(v) +
                '</output><button type="button" class="custom-revert" data-revert-bench="' +
                esc(b.id) +
                '" aria-label="Reset ' +
                esc(b.name) +
                ' weight" title="Reset to 1.00×"' +
                (v === 1 ? " hidden" : "") +
                ">↺</button></div></div>"
              );
            })
            .join("") +
          "</div>"
        );
      })
      .join("") +
    '</div><div class="custom-bench-empty" id="customBenchEmpty" hidden>No benchmarks match these filters.</div>';
  customApplyBenchFilter();
}

function customDeltaText(delta, base) {
  if (base == null) return "New";
  if (Math.abs(delta) < 0.005) return "0.00";
  return (delta > 0 ? "+" : "") + delta.toFixed(2);
}

function customRenderResults() {
  const body = $("#customResultsBody");
  if (!body || !customLast) return;
  const { results, active, short, changed } = customLast;
  customUpdateChangedUi();
  const summary = $("#customResultSummary");
  if (summary)
    summary.textContent =
      (changed ? "Custom weighting" : "Default SI") +
      " · ranked models with at least 5 weighted results";
  const exp = $("#customExport");
  if (exp) exp.disabled = !results.length;
  if (!results.length) {
    body.innerHTML =
      '<div class="custom-empty"><strong>' +
      (active
        ? "No models have at least five weighted results."
        : "No weighted benchmarks.") +
      "</strong><p>" +
      (active
        ? "Add weight to more categories or benchmarks. A model needs five weighted benchmark results to enter the ranking."
        : "Move at least one category or benchmark weight above 0.00× to build a ranking.") +
      "</p></div>";
    return;
  }
  const top = results;
  const rows = top
    .map(
      (r, i) =>
        "<tr><td class=\"custom-rank-no\">" +
        String(i + 1).padStart(2, "0") +
        '</td><td class="custom-model-cell"><div class="custom-model">' +
        identity(r.m) +
        '</div></td><td class="custom-score">' +
        num(r.si, 2) +
        '</td><td class="custom-delta">' +
        customDeltaText(r.delta, r.m.si) +
        '</td><td class="custom-fits">' +
        r.n +
        "</td></tr>",
    )
    .join("");
  body.innerHTML =
    '<div class="custom-summary"><div class="custom-summary-leader"><small>Leader</small><div class="custom-leader-line">' +
    identity(results[0].m) +
    "<b>" +
    num(results[0].si, 2) +
    '</b></div></div><div class="custom-summary-metric"><small>Active benchmarks</small><b>' +
    active +
    '</b></div><div class="custom-summary-metric"><small>Ranked models</small><b>' +
    results.length +
    "</b></div></div>" +
    (short > customData.baseShort
      ? '<p class="custom-short">' +
        short +
        (short === 1 ? " model has" : " models have") +
        " fewer than five weighted results and are not ranked.</p>"
      : "") +
    '<div class="custom-rank-scroll"><table class="custom-rank-table"><thead><tr><th>#</th><th>Model</th><th class="num">Custom SI</th><th class="num">Δ vs SI</th><th class="num">Fits</th></tr></thead><tbody>' +
    rows +
    "</tbody></table></div>";
}

function customExport() {
  if (!customLast || !customLast.results.length) return;
  download(
    customLast.results.map((r, i) => ({
      rank: i + 1,
      id: r.m.id,
      name: r.m.name,
      lab: r.m.lab,
      customSI: Number(r.si.toFixed(4)),
      publishedSI: r.m.si == null ? "" : Number(r.m.si.toFixed(4)),
      change: r.delta == null ? "" : Number(r.delta.toFixed(4)),
      weightedFits: r.n,
    })),
  );
}

function custom() {
  customInit();
  customLast = customCompute();
  app.innerHTML =
    '<div class="custom-page"><div class="custom-head"><div><div class="eyebrow">Snapshot &nbsp; / &nbsp; ' +
    date(D.date) +
    '</div><h1>Custom index</h1><p>Reweight the Singularity Index by category or by individual benchmark. Your multipliers apply to the published weights after category and organization normalization.</p></div><div class="custom-head-actions"><small id="customChanged">Default SI</small><button type="button" id="customReset" disabled>Reset weights</button></div></div>' +
    '<div class="custom-layout"><section class="panel custom-controls" id="customControls" aria-label="Index weights"><div class="row custom-panel-head"><div><h2>Weights</h2><small>Published SI weight × category multiplier × benchmark multiplier</small></div><div class="segments" id="customScope" role="group" aria-label="Weight scope"><button type="button" class="on" data-scope="categories" aria-pressed="true">' +
    customData.categories.length +
    ' categories</button><button type="button" data-scope="benchmarks" aria-pressed="false">' +
    customData.included.length +
    " benchmarks</button></div></div><div id=\"customControlBody\"></div></section>" +
    '<section class="panel custom-results" aria-label="Custom ranking"><div class="row custom-panel-head"><div><h2>Custom ranking</h2><small id="customResultSummary"></small></div><button type="button" id="customExport">↓ Export CSV</button></div><div id="customResultsBody"></div></section></div>' +
    '<p class="custom-note">Custom SI uses the same fitted benchmark curves as the published index. Each benchmark counts once. For two categories we average their multipliers, then apply the individual benchmark multiplier. Older versions already include the quarter-weight adjustment. Models need at least five weighted benchmark results to appear in the ranking. This is an exploratory reweighting, not a new fit.</p></div>';
  customRenderControls();
  customRenderResults();
  const controls = $("#customControls");
  controls.addEventListener("input", (e) => {
    const t = e.target;
    if (t.matches("#customSearch")) {
      customState.search = t.value;
      customApplyBenchFilter();
      return;
    }
    if (t.matches("#customModifiedOnly")) {
      customState.modifiedOnly = t.checked;
      customApplyBenchFilter();
      return;
    }
    if (!t.matches(".custom-range")) return;
    const v = Number(t.value);
    if (t.dataset.cat) customState.category[t.dataset.cat] = v;
    else if (t.dataset.bench) customState.benchmark[t.dataset.bench] = v;
    else return;
    customWeightRow(t);
    const wrap = t.closest(".custom-cat, .custom-bench-row");
    if (wrap) wrap.classList.toggle("modified", v !== 1);
    customUpdateChangedUi();
    customSchedule();
  });
  controls.addEventListener("click", (e) => {
    const scope = e.target.closest("[data-scope]");
    if (scope) {
      customState.scope = scope.dataset.scope;
      customRenderControls();
      return;
    }
    const revert = e.target.closest(".custom-revert");
    if (!revert) return;
    if (revert.dataset.revertCat != null) {
      const cat = revert.dataset.revertCat;
      customState.category[cat] = 1;
      const input = controls.querySelector(
        '.custom-range[data-cat="' + CSS.escape(cat) + '"]',
      );
      if (input) {
        input.value = "1";
        customWeightRow(input);
        input.closest(".custom-cat")?.classList.remove("modified");
      }
    } else if (revert.dataset.revertBench != null) {
      const id = revert.dataset.revertBench;
      customState.benchmark[id] = 1;
      const input = controls.querySelector(
        '.custom-range[data-bench="' + CSS.escape(id) + '"]',
      );
      if (input) {
        input.value = "1";
        customWeightRow(input);
        input.closest(".custom-bench-row")?.classList.remove("modified");
      }
    }
    customUpdateChangedUi();
    customSchedule();
  });
  $("#customReset").onclick = () => {
    for (const [c] of customData.categories) customState.category[c] = 1;
    for (const b of customData.included) customState.benchmark[b.id] = 1;
    customState.modifiedOnly = false;
    customRenderControls();
    customUpdateChangedUi();
    customSchedule();
  };
  $("#customExport").onclick = customExport;
  customUpdateChangedUi();
}
