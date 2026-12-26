// Custom index weighting. The published SI is recovered exactly when every
// category and benchmark multiplier is 1. Multipliers scale the standard
// quality weight; fitted benchmark curves stay fixed.
let customState = null;
let customData = null;
let customLast = null;
let customFrame = 0;

const customFormatWeight = (v) => (Math.round(v * 100) / 100).toFixed(2) + "×";
const customCategoryLabel = (c) =>
  c ? (c[0].toUpperCase() + c.slice(1)).replaceAll("-", " ").replace(/^Ai /, "AI ") : "";
// A category-only index needs fewer results per model than SI does. Same limit as
// CATEGORY_MIN in build.py, so model cards and this page agree.
const CATEGORY_MIN = 3;
const categoryIds = (cat) =>
  B.filter((b) => b.included && b.categories.includes(cat)).map((b) => b.id);
// Weights that make a preset. A category preset uses the sliders of the tab in view: in
// Categories that category is at 1x and the rest at 0x (`focus`, where a benchmark takes the
// higher of its categories' multipliers, so shared ones count in full), in Benchmarks its
// benchmarks are at 1x and the rest at 0x. Both give the same scores.
function customPresetWeights(key, focus) {
  const cat = key.startsWith("cat:") && key.slice(4), ids = new Set(presetIds(key));
  return {
    category: Object.fromEntries(Object.keys(customState.category).map((k) => [k, focus ? Number(k === cat) : 1])),
    benchmark: Object.fromEntries(Object.keys(customState.benchmark).map((k) => [k, focus ? 1 : Number(ids.has(k))])),
  };
}
// The preset on show, or null once any weight has been changed.
function customActivePreset() {
  const s = customState;
  if (!s?.preset) return null;
  const want = customPresetWeights(s.preset, s.focus);
  return ["category", "benchmark"].every((g) => Object.entries(s[g]).every(([k, v]) => v === want[g][k])) ? s.preset : null;
}
function customOnlyCategory() {
  const key = customActivePreset();
  return key?.startsWith("cat:") ? key.slice(4) : null;
}
function customSetPreset(key) {
  const s = customState;
  s.focus = key.startsWith("cat:") && s.scope === "categories";
  Object.assign(s, { preset: key }, customPresetWeights(key, s.focus));
}
const customSnapshot = () => {
  const s = customState;
  return {category:{...s.category},benchmark:{...s.benchmark},preset:s.preset,focus:s.focus,showOutside:s.showOutside};
};
const customTitle = () => {
  const cat = customOnlyCategory();
  return cat ? customCategoryLabel(cat) + "-only index" : null;
};
const customMinimum = () => (customOnlyCategory() ? CATEGORY_MIN : 5);
const presetIds = (key) =>
  key?.startsWith("cat:") ? categoryIds(key.slice(4)) : benchmarkPresets[key]?.ids;
function customApplyPreset(key) {
  const s = customState;
  s.backup = customSnapshot();
  Object.assign(s,{showOutside:false,search:"",modifiedOnly:false,cleared:false});
  customSetPreset(key);
}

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
    scales: displayScales(),
    baseShort: models.filter((x) => x.rows.length < 5).length,
  };
  customState = {
    scope: "categories",
    bars: false,
    price: false,
    priceFull: false,
    // Price view axes, as typed in its Y min and X max fields.
    priceYmin: "",
    priceXmax: "",
    priceScaleKey: "si",
    // Price coverage: minimum number of measured price sources (0 includes fully estimated).
    priceCost: 0,
    top: 25,
    scale: "si",
    openOnly: false,
    peak: 68,
    rate: 2,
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
    const own = b.categories.map((c) => customState.category[c]);
    const v =
      (customState.focus ? Math.max(...own) : own.reduce((sum, x) => sum + x, 0) / own.length) *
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
  const minimum = customMinimum();
  for (const item of customData.models) {
    let count = 0;
    for (const r of item.rows) if (mult[r.i] > 0) count++;
    if (count < minimum || (minimum < 5 && !item.m.ranked)) {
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
  customSyncPreset();
}

function customSchedule() {
  if (customFrame) return;
  customFrame = requestAnimationFrame(() => {
    customFrame = 0;
    customLast = customCompute();
    customRenderResults();
  });
}

const benchmarkPresets = {
  aa: {
    title: "AA v5.1",
    url: "https://artificialanalysis.ai/evaluations/artificial-analysis-intelligence-index",
    ids: ["aa-hle-diamond","aa-frontierphysics","aa-gdp-pdf-v1.1","terminalbench-4.1","frontiercode-2.0-main"],
    note: "SI uses the original FrontierCode 2.0 results. Briefcase, AutomationBench-AA, the combined Omniscience score and Terminal-Bench-Science lack matching eligible SI scores."
  },
  vals: {
    title: "Vals v2.3",
    url: "https://www.vals.ai/benchmarks/vals_index",
    ids: ["vals-finance-agent-v2.1","vals-excel-modeling-v1.1","terminalbench-4.1","vals-code-migration-v1.1","vals-vibe-code-v1-1-1","vals-legal-research","vals-harvey-legal-agent","vals-tax-agent"],
    note: "SI uses its available Legal Research, Harvey and Code Migration results. Versions and task subsets may differ."
  }
};
function presetToolbar() {
  const s = customState, key = customActivePreset(), p = benchmarkPresets[key];
  const cat = customOnlyCategory();
  const option = (value, text, on) => `<option value="${esc(value)}"${on ? " selected" : ""}>${esc(text)}</option>`;
  const outside = s.preset && s.scope === "benchmarks"
    ? `<label><input id="showOutside" type="checkbox" ${s.showOutside?"checked":""}> Show other benchmarks</label>` : "";
  const start = s.preset?.startsWith("cat:") ? customCategoryLabel(s.preset.slice(4)) + "-only" : benchmarkPresets[s.preset]?.title;
  const changed = customChangedCount();
  return `<strong>Presets</strong><div>
    <select id="customCategoryPreset" aria-label="Category preset">${
      changed && !cat ? `<option value="custom" selected disabled>${p ? esc(p.title) : "Custom weights"}</option>` : ""}${
      option("", "All categories", !changed)}${
      customData.categories.map(([c]) => c).sort().map((c) => option(c, customCategoryLabel(c), c === cat)).join("")}</select>
    ${Object.entries(benchmarkPresets).map(([id,item]) =>
      `<button type="button" data-preset="${id}" aria-pressed="${key===id}">${item.title}</button>`).join("")}
    </div><small>${cat ? `Only ${esc(customCategoryLabel(cat))} benchmarks count. Models need at least ${CATEGORY_MIN} of them.` :
      p ? `<a href="${p.url}" target="_blank" rel="noopener">Index components ↗</a> · ${p.note}` :
      start && changed ? `Started from ${esc(start)}, then edited.` :
      "Pick a category or an index to count only its benchmarks."}${outside}
      Presets use SI scoring and keep your display scale.</small>`;
}
// Sliders change weights without redrawing the controls, so bring the preset row and the
// link in line with them.
let customToolbarHtml = "";
function customSyncPreset() {
  const bar = $("#customControlBody .si-presets");
  if (!bar) return;
  const html = presetToolbar();
  if (html !== customToolbarHtml || !bar.firstChild) bar.innerHTML = customToolbarHtml = html;
  const cat = customOnlyCategory(), hash = "#custom" + (cat ? "/" + cat : "");
  if (location.hash !== hash) history.replaceState(null, "", location.pathname + location.search + hash);
}
function customApplyBenchFilter() {
  const rows = document.querySelectorAll("#customBenchList .custom-bench-row");
  const q = customState.search.trim().toLowerCase();
  let visible = 0;
  rows.forEach((row) => {
    const preset = presetIds(customState.preset);
    const match =
      (!preset || customState.showOutside || preset.includes(row.dataset.weightId)) &&
      (!q || row.dataset.search.includes(q)) &&
      (!customState.modifiedOnly ||
        customState.benchmark[row.dataset.weightId] !== 1);
    row.hidden = !match;
    if (match) visible++;
  });
  document
    .querySelectorAll("#customBenchList .custom-bench-group")
    .forEach((group) => {
      group.hidden = !group.querySelector(".custom-bench-row:not([hidden])");
    });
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
      '<div class="si-presets"></div><div class="custom-cat-grid">' +
      customData.categories
        .map(([cat, count]) => {
          const v = customState.category[cat];
          const on = categoryIds(cat).filter((id) => customState.benchmark[id] > 0).length;
          // An index preset leaves some categories without benchmarks; their sliders do nothing.
          if (!on && customState.preset) return "";
          return (
            '<div class="custom-cat' +
            (v !== 1 ? " modified" : "") +
            '" data-cat="' +
            esc(cat) +
            '"><div class="custom-cat-head"><div class="custom-cat-title"><strong>' +
            esc(customCategoryLabel(cat)) +
            "</strong><small>" +
            (on < count ? on + " of " : "") + count +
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
    customSyncPreset();
    return;
  }
  const groups = new Map();
  for (const b of customData.benchSorted) {
    if (!groups.has(b.category)) groups.set(b.category, []);
    groups.get(b.category).push(b);
  }
  body.innerHTML =
    '<div class="si-presets"></div><div class="custom-bench-tools"><input class="custom-search" type="search" id="customSearch" placeholder="Search benchmarks…" aria-label="Search benchmarks" value="' +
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
              const search = [b.name, b.id, b.source, ...b.categories]
                .join(" ")
                .toLowerCase();
              return (
                '<div class="custom-bench-row' +
                (v !== 1 ? " modified" : "") +
                '" data-weight-id="' +
                esc(b.id) +
                '" data-search="' +
                esc(search) +
                '"><div class="custom-bench-info"><button type="button" class="custom-bench-name" data-id="' + esc(b.id) + '">' +
                identity(b) +
                "</button><small>" +
                esc(
                  b.categories.map(customCategoryLabel).join(" · ") +
                    (b.olderVersion ? " · ¼ base weight" : ""),
                ) +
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
  customSyncPreset();
}

function customDeltaText(delta, base) {
  if (base == null) return "New";
  if (Math.abs(delta) < 0.005) return "0.00";
  return (delta > 0 ? "+" : "") + delta.toFixed(2);
}

// Fit reference points per SI using shared ranked models. Keep calibration
// independent of the current selection so scores remain comparable across mixes.
function referenceScale(id, name) {
  const values = D.scores[id] || {};
  const pairs = M.filter(
    (m) => m.ranked && m.si >= 150 && Number.isFinite(values[m.id]),
  ).map((m) => [m.si, 100 * values[m.id]]);
  const mean = (i) => pairs.reduce((s, p) => s + p[i], 0) / pairs.length;
  const x = mean(0),
    y = mean(1);
  const slope =
    pairs.reduce((s, p) => s + (p[0] - x) * (p[1] - y), 0) /
    pairs.reduce((s, p) => s + (p[0] - x) ** 2, 0);
  const pivot = y + slope * (150 - x);
  if (pairs.length < 5 || !(slope > 0 && pivot > 0)) return null;
  return {
    name,
    slope,
    count: pairs.length,
    convert: (v) =>
      v >= 150
        ? pivot + slope * (v - 150)
        : pivot * Math.exp(((v - 150) * slope) / pivot),
  };
}

function displayScales() {
  return Object.fromEntries(
    Object.entries({
      si: { name: "Custom SI", convert: (v) => v },
      aa: referenceScale("aa-intelligence-index-v5.1", "AA-style"),
      vals: referenceScale("vals-index-v2", "Vals-style"),
    }).filter(([, v]) => v),
  );
}

function manualDisplayScale(s, leader) {
  return {
    name: "Custom points",
    convert: (v) => s.peak + (v - leader) * s.rate,
  };
}

function customScale() {
  return customState.scale === "manual"
    ? manualDisplayScale(customState, customLast.results[0]?.si ?? 0)
    : customData.scales[customState.scale];
}

function customVisible() {
  return customLast.results.filter((r) => !customState.openOnly || r.m.open);
}

// Full screen button icons, as on the Pareto page.
const MIX_FS_ICONS = [
  '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4"/></svg>',
  '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 2v4H2M14 6h-4V2M10 14v-4h4M2 10h4v4"/></svg>',
];
const mixExpandLabel = (on) =>
  MIX_FS_ICONS[on ? 1 : 0] + "<span>" + (on ? "Exit full screen" : "Full screen") + "</span>";

function customTools() {
  const s = customState;
  const scales = customData.scales;
  const tools = $("#customTools");
  tools.innerHTML =
    '<div class="mix-row"><div class="segments"><button id="mixTable">Table</button><button id="mixBars">Bars</button><button id="mixPrice">Price</button></div>' +
    '<button type="button" id="mixExpand" aria-expanded="false"></button><label class="mix-check"><input id="mixOpen" type="checkbox"> Open weights</label></div>' +
    '<div class="mix-row"><label>Scale <select id="mixScale">' +
    Object.entries({ ...scales, manual: { name: "Custom points" } })
      .map(([id, v]) => '<option value="' + id + '">' + v.name + "</option>")
      .join("") +
    '</select></label><label id="mixLimit">Top <select id="mixTop">' +
    BAR_TOP_OPTIONS.map((n) => "<option>" + n + "</option>").join("") +
    "</select></label></div>" +
    '<div class="mix-row" id="mixManual"><label>Leader <input id="mixPeak" type="number" step="any"></label><label>Points per SI <input id="mixRate" type="number" min="0.01" step="any"></label></div><small id="mixHelp"></small>';
  $("#mixScale").value = s.scale;
  $("#mixTop").value = s.top;
  $("#mixOpen").checked = s.openOnly;
  $("#mixPeak").value = s.peak;
  $("#mixRate").value = s.rate;
  $("#mixScale").onchange = (e) => {
    s.scale = e.target.value;
    customRenderResults();
  };
  $("#mixTop").onchange = (e) => {
    s.top = Number(e.target.value);
    customRenderResults();
  };
  $("#mixOpen").onchange = (e) => {
    s.openOnly = e.target.checked;
    customRenderResults();
  };
  for (const [id, k] of [
    ["#mixPeak", "peak"],
    ["#mixRate", "rate"],
  ]) {
    const field = $(id);
    field.oninput = () => {
      if (field.value !== "" && field.validity.valid) {
        s[k] = field.valueAsNumber;
        customRenderResults();
      }
    };
    field.onblur = () => {
      field.value = s[k];
    };
  }
  const panel = tools.closest(".custom-results");
  function expand(on) {
    panel.classList.toggle("mix-full", on);
    for (const el of document.querySelectorAll(
      ".custom-head,.custom-controls,.custom-note",
    ))
      el.inert = on;
    panel.scrollTop = 0;
    // Full screen sits in the toolbar; Exit full screen moves to the panel head's top-right
    // corner, beside Export CSV, and back again on exit.
    const btn = $("#mixExpand");
    if (on) panel.querySelector(".mix-head-buttons").append(btn);
    else tools.querySelector(".mix-row").insertBefore(btn, $("#mixOpen").closest("label"));
    btn.innerHTML = mixExpandLabel(on);
    $("#mixExpand").setAttribute("aria-expanded", String(on));
    if (on && !s.price) s.bars = true;
    customRenderResults();
    $("#mixExpand").focus({ preventScroll: true });
  }
  $("#mixExpand").innerHTML = mixExpandLabel(panel.classList.contains("mix-full"));
  $("#mixQuick").onclick = () => expand(true);
  $("#mixTable").onclick = () => {
    s.bars = false;
    s.price = false;
    customRenderResults();
  };
  $("#mixBars").onclick = () => {
    s.bars = true;
    s.price = false;
    customRenderResults();
  };
  $("#mixPrice").onclick = () => {
    s.bars = false;
    s.price = true;
    customRenderResults();
  };
  $("#mixExpand").onclick = () => expand(!panel.classList.contains("mix-full"));
  panel.onkeydown = (e) => {
    if (!panel.classList.contains("mix-full")) return;
    if (
      e.key === "Escape" &&
      !e.defaultPrevented &&
      !document.querySelector("dialog[open]")
    )
      expand(false);
  };
  function zeroScope() {
    // Neutralize the other layer, so a single slider can re-enable a result.
    for (const k of Object.keys(s.category))
      s.category[k] = s.scope === "categories" ? 0 : 1;
    for (const k of Object.keys(s.benchmark))
      s.benchmark[k] = s.scope === "benchmarks" ? 0 : 1;
    s.preset = null;
    s.focus = false;
    s.modifiedOnly = false;
    customRenderControls();
    customSchedule();
  }
  $("#mixClear").onclick = () => {
    s.backup = customSnapshot();
    s.cleared = true;
    zeroScope();
  };
  $("#mixUndo").onclick = () => {
    s.cleared = false;
    Object.assign(s, s.backup);
    s.backup = null;
    if (customOnlyCategory()) customSetPreset(s.preset);
    customRenderControls();
    customSchedule();
  };
  return zeroScope;
}

function customScaleLabel(scale) {
  const key = customState.scale;
  const title = customTitle() || "Custom Singularity Index";
  if (key === "si") return title;
  return (
    title + ", " +
    (key === "manual" ? "manual scale" : scale.name)
  );
}

function customRenderResults() {
  const body = $("#customResultsBody");
  if (!body || !customLast) return;
  const { active, short, changed } = customLast;
  const results = customVisible(),
    scale = customScale(),
    s = customState;
  const label = customScaleLabel(scale);
  $("#customTools .ccDock")?.remove();
  document.querySelector(".custom-results h2").textContent = s.price
    ? (customTitle() ? customTitle() + ": cost vs capability" : "Custom cost vs capability")
    : s.bars
      ? customTitle() || "Custom ranking"
      : label;
  document.querySelector(".custom-head h1").textContent = customTitle() || "Custom index";
  const score = scale.convert;
  $("#mixUndo").hidden = !s.backup;
  $("#mixClear").disabled = !!s.cleared;
  $("#mixManual").hidden = s.scale !== "manual";
  $("#mixLimit").hidden = !s.bars;
  for (const [id, on] of [
    ["#mixTable", !s.bars && !s.price],
    ["#mixBars", s.bars],
    ["#mixPrice", s.price],
  ]) {
    $(id).classList.toggle("on", on);
    $(id).setAttribute("aria-pressed", String(on));
  }
  $("#mixHelp").textContent = displayScaleHint(s.scale, scale);
  if (s.openOnly && !results.length && customLast.results.length) {
    $("#customExport").disabled = true;
    $("#customResultSummary").textContent = "Open weights";
    body.innerHTML =
      '<div class="custom-empty">No open-weight models qualify. Try turning off the filter.</div>';
    return;
  }
  customUpdateChangedUi();
  const summary = $("#customResultSummary");
  if (summary)
    summary.textContent =
      (changed ? "Custom weighting" : "Default SI") +
      " · ranked models with at least " + customMinimum() + " weighted results";
  const exp = $("#customExport");
  if (exp) exp.disabled = !results.length;
  if (!results.length) {
    body.innerHTML =
      '<div class="custom-empty"><strong>' +
      (active
        ? "No models have at least " + customMinimum() + " weighted results."
        : "No weighted benchmarks.") +
      "</strong><p>" +
      (active
        ? "Add more categories or benchmarks to reach five results per model."
        : "Raise a category or select at least five benchmarks. Reset weights restores the published mix.") +
      "</p></div>";
    return;
  }
  if (s.price) {
    customPriceView(body, results, scale);
    return;
  }
  if (s.bars) {
    const rows = results
      .slice(0, s.top)
      .map((r) => ({ ...r.m, si: score(r.si) }));
    body.innerHTML = vertical(rows, "si", "", "mix-" + s.scale, {
      metricLabel: label,
      openOnly: s.openOnly,
      meta: active + " benchmarks · " + results.length + " models",
    });
    if (body.closest(".mix-full"))
      dockChartTools($("#customTools"), body.querySelector("si-columns"), true, $("#mixManual"));
    return;
  }
  const top = results;
  const rows = top
    .map(
      (r, i) =>
        '<tr><td class="custom-rank-no">' +
        String(i + 1).padStart(2, "0") +
        '</td><td class="custom-model-cell"><div class="custom-model">' +
        identity(r.m) +
        '</div></td><td class="custom-score">' +
        num(score(r.si), 2) +
        '</td><td class="custom-delta">' +
        customDeltaText(score(r.si) - score(r.m.si), r.m.si) +
        '</td><td class="custom-fits">' +
        r.n +
        "</td></tr>",
    )
    .join("");
  body.innerHTML =
    '<div class="custom-summary"><div class="custom-summary-leader"><small>Leader</small><div class="custom-leader-line">' +
    identity(results[0].m) +
    "<b>" +
    num(score(results[0].si), 2) +
    '</b></div></div><div class="custom-summary-metric"><small>Active benchmarks</small><b>' +
    active +
    '</b></div><div class="custom-summary-metric"><small>Ranked models</small><b>' +
    results.length +
    "</b></div></div>" +
    (customMinimum() === 5 && short > customData.baseShort
      ? '<p class="custom-short">' +
        short +
        (short === 1 ? " model has" : " models have") +
        " fewer than five weighted results and are not ranked.</p>"
      : "") +
    '<div class="custom-rank-scroll"><table class="custom-rank-table"><thead><tr><th>#</th><th>Model</th><th class="num">' +
    "Score" +
    '</th><th class="num" title="Difference from published SI on this scale">Δ vs SI</th><th class="num">Fits</th></tr></thead><tbody>' +
    rows +
    "</tbody></table></div>";
}

// Price view: custom score against price per task, drawn by the Pareto page's paretoPlot().
// Each point is one reasoning effort of a ranked model. Its benchmark results at that effort
// (efforts.json values) are rescored with the current weights through customInverse, so with
// default weights the points match the Pareto page. Prices come from the same data and do not
// change with the weights; only the score axis does.
let customPriceToken = 0;
function customPriceView(body, results, scale) {
  const token = ++customPriceToken;
  if (!body.querySelector(".mix-pareto"))
    body.innerHTML = '<div class="custom-empty">Loading prices…</div>';
  loadEfforts()
    .then((data) => {
      if (token !== customPriceToken || !body.isConnected) return;
      customPriceDraw(body, results, scale, data);
    })
    .catch(() => {
      if (token === customPriceToken)
        body.innerHTML = '<div class="custom-empty">Could not load price data. Please reload.</div>';
    });
}

function customPriceDraw(body, results, scale, data) {
  const s = customState;
  const { mult } = customMultipliers();
  const index = (customData.index ||= new Map(customData.included.map((b, i) => [b.id, i])));
  const score = scale.convert;
  const unit = s.scale === "si" ? "SI" : s.scale === "manual" ? "points" : scale.name;
  const points = [];
  let unpriced = 0;
  for (const r of results) {
    const info = data.models[r.m.id];
    const before = points.length;
    if (info) {
      const add = (e, p, si) => {
        const point = { ...p, m: r.m, e, si, y: score(si), estimated: e === "standard" || p.observed.length < Object.keys(p.values).length };
        if (subPricing !== "api") Object.assign(point, subscriptionPrice(subsidyFor(data, subPricing), point));
        points.push(point);
      };
      for (const [e, p] of Object.entries(info.profiles)) {
        const rows = [];
        let active = 0;
        for (const [k, v] of Object.entries(p.values)) {
          const i = index.get(k);
          if (i == null) continue;
          const b = customData.included[i];
          rows.push({ i, d: b.eci, a: b.slope, p: v, w: b.siWeight });
          if (mult[i] > 0) active++;
        }
        if (active < customMinimum()) continue;
        const si = customInverse(rows, mult);
        if (si != null) add(e, p, si);
      }
      if (!Object.keys(info.profiles).length || info.usd)
        add("standard", { ...info, observed: [], values: {} }, r.si);
    }
    // Price coverage as on the Pareto page; the default includes fully estimated prices.
    const priced = points.slice(before).filter((p) => p.usd > 0 && p.measured.filter(Boolean).length >= s.priceCost);
    points.length = before;
    points.push(...priced);
    if (!priced.length) unpriced++;
  }
  if (!points.length) {
    body.innerHTML = '<div class="custom-empty">No priced models match these weights.</div>';
    return;
  }
  const front = paretoFront(points);
  // A typed Y min belongs to one scale, as on the Pareto page.
  if (s.priceScaleKey !== s.scale) {
    s.priceScaleKey = s.scale;
    s.priceYmin = "";
  }
  // The chart shell is built once and kept across weight changes, so a field being typed in
  // keeps its focus.
  if (!body.querySelector(".mix-pareto")) {
    body.innerHTML =
      '<div class="mix-pareto"><div class="mix-pareto-head"><span id="mixPriceCount" aria-live="polite"></span>' +
      '<span class="mix-pareto-actions"><select id="mixPriceCost" aria-label="Price coverage"><option value="0">Include fully estimated</option><option value="1">1+ reported prices</option><option value="3">All 3 prices reported</option></select>' +
      '<select id="mixPriceSub" aria-label="Pricing">' + pricingOptions(subPricing) + "</select></span></div>" +
      '<div id="pt-plot" class="mix-pareto-plot"></div><div class="pt-x" id="mixPriceX"></div>' +
      '<div class="pt-axes mix-pareto-axes" aria-label="Axis range">' +
      '<label>Y min <input id="mixPriceYmin" type="number" step="1" placeholder="Auto" aria-label="Minimum Y axis value"></label>' +
      '<label>X max ($) <input id="mixPriceXmax" type="number" min="0.002" step="any" placeholder="Auto" aria-label="Maximum USD per task"></label>' +
      '<button type="button" id="mixPriceRange" class="pt-range-btn">Full range</button></div>' +
      '<p id="mixPriceFocus" class="mix-pareto-focus"></p><p id="mixPriceNote" class="mix-pareto-note"></p></div>';
    customPriceWire(body);
  }
  const plot = body.querySelector("#pt-plot");
  const yminInput = body.querySelector("#mixPriceYmin"),
    xmaxInput = body.querySelector("#mixPriceXmax");
  if (yminInput.value !== s.priceYmin) yminInput.value = s.priceYmin;
  if (xmaxInput.value !== s.priceXmax) xmaxInput.value = s.priceXmax;
  syncPricingMenu(body.querySelector("#mixPriceSub"));
  body.querySelector("#mixPriceCost").value = String(s.priceCost);
  body.querySelector("#mixPriceX").textContent =
    "Geometric mean USD per task" + pricingSuffix(subPricing) + " · log scale";
  body.querySelector("#mixPriceNote").textContent =
    "Each point is a reasoning effort, rescored with these weights. " +
    "Prices come from the Pareto page (geometric mean of Vals, AA and GameFeel per task) and do not change with the weights. Icons off the frontier are more transparent the more of their three prices are estimated." +
    (subPricing !== "api" ? " Subscription prices divide them by each lab's subsidy for that plan, as on the Pareto page." : "");
  const focusEl = body.querySelector("#mixPriceFocus");
  const line = (p, name) =>
    `${name} · ${effortLabel(p.e)} · ${num(p.y, 2)} ${unit} · ${dollars(p.usd)}/task${pricingSuffix(subPricing)}${p.estimated || p.basis !== "Measured" ? " · Estimate" : ""}`;
  const tip = (p) => line(p, esc(p.m.name));
  customPriceRedraw = () => {
    if (!plot.isConnected) return;
    const r = paretoPlot(plot, {
      shown: points,
      front,
      key: "y",
      // In full screen the chart fills the free height, like the Pareto page's full screen.
      isFull: !!plot.closest(".mix-full"),
      fullY: s.priceFull,
      xmax: s.priceXmax,
      ymin: s.priceYmin,
      // Same defaults as the Pareto page: $14 per task and 150 SI on the selected scale.
      defaultCut: Math.floor(score(150)),
      tip,
      focus: (p) => (focusEl.textContent = p ? line(p, p.m.name) : ""),
      open: (p) => inspect(p.m.id, p.e),
    });
    customPriceSize = [plot.clientWidth, plot.clientHeight];
    xmaxInput.placeholder = `Auto $${r.autoMaxLabel}`;
    yminInput.placeholder = s.priceFull ? String(Math.floor(r.rawMin - 1)) : String(r.autoYmin);
    body.querySelector("#mixPriceRange").textContent = r.isOverridden ? "Reset axes" : "Full range";
    const parts = [
      `${r.inRange.length}${r.inRange.length < points.length ? " of " + points.length : ""} plotted`,
      `${r.frontInRange} on the frontier`,
    ];
    if (r.belowCount) parts.push(`${r.belowCount} below ${num(r.ymin, 0)} ${unit}`);
    if (r.aboveXCount) parts.push(`${r.aboveXCount} above $${Number((10 ** r.hi).toPrecision(2))}`);
    if (unpriced) parts.push(`${unpriced} ranked ${unpriced === 1 ? "model" : "models"} without a price`);
    body.querySelector("#mixPriceCount").textContent = parts.join(" · ");
  };
  customPriceRedraw();
}

let customPriceRedraw = null,
  customPriceSize = [0, 0];
// Handlers for the price view's own controls, attached once per chart shell. Axis edits only
// redraw the plot; the subscription toggle reprices every point.
function customPriceWire(body) {
  const s = customState;
  const plot = body.querySelector("#pt-plot");
  const yminInput = body.querySelector("#mixPriceYmin"),
    xmaxInput = body.querySelector("#mixPriceXmax");
  const redraw = () => customPriceRedraw && customPriceRedraw();
  body.querySelector("#mixPriceSub").onchange = (e) => setSubPricing(e.target.value);
  body.querySelector("#mixPriceCost").onchange = (e) => {
    s.priceCost = Number(e.target.value);
    customRenderResults();
  };
  yminInput.oninput = () => {
    s.priceYmin = yminInput.value;
    s.priceFull = false;
    redraw();
  };
  xmaxInput.oninput = () => {
    s.priceXmax = xmaxInput.value;
    redraw();
  };
  body.querySelector("#mixPriceRange").onclick = () => {
    if (s.priceFull || s.priceYmin.trim() || s.priceXmax.trim()) {
      s.priceFull = false;
      s.priceYmin = yminInput.value = "";
      s.priceXmax = xmaxInput.value = "";
    } else {
      s.priceFull = true;
    }
    redraw();
  };
  // Redraw when the chart's box changes: its width always, its height in full screen.
  const observer = new ResizeObserver(() => {
    if (!plot.isConnected) return observer.disconnect();
    const full = !!plot.closest(".mix-full");
    if (plot.clientWidth !== customPriceSize[0] || (full && plot.clientHeight !== customPriceSize[1]))
      redraw();
  });
  observer.observe(plot);
}

function customExport() {
  if (!customLast || !customLast.results.length) return;
  const scale = customScale();
  download(
    customVisible().map((r, i) => ({
      rank: i + 1,
      id: r.m.id,
      name: r.m.name,
      lab: r.m.lab,
      scale: customScaleLabel(scale),
      displayScore: Number(scale.convert(r.si).toFixed(4)),
      displayDelta:
        r.m.si == null
          ? ""
          : Number((scale.convert(r.si) - scale.convert(r.m.si)).toFixed(4)),
      customSI: Number(r.si.toFixed(4)),
      publishedSI: r.m.si == null ? "" : Number(r.m.si.toFixed(4)),
      change: r.delta == null ? "" : Number(r.delta.toFixed(4)),
      weightedFits: r.n,
    })),
  );
}

// #custom/coding opens the Coding-only index, so model cards and shared links land on it.
function custom(category) {
  customInit();
  if (category && customData.categories.some(([c]) => c === category)) {
    // A link lands on the list of benchmarks behind the index.
    if (customOnlyCategory() !== category) customState.scope = "benchmarks";
    customApplyPreset("cat:" + category);
  }
  customLast = customCompute();
  app.innerHTML =
    '<div class="custom-page"><div class="custom-head"><div><div class="eyebrow">Snapshot &nbsp; / &nbsp; ' +
    date(D.date) +
    '</div><h1>Custom index</h1><p>Reweight the Singularity Index by category or by individual benchmark. Your multipliers apply to the published weights after category and organization normalization.</p></div><div class="custom-head-actions"><button id="mixQuick">Full-screen chart</button><small id="customChanged">Default SI</small><button id="mixUndo" hidden>Undo</button><button id="mixClear" title="Zero the selected group and reset the other group to 1×">Clear all · 0×</button><button type="button" id="customReset" disabled>Reset weights</button></div></div>' +
    '<div class="custom-layout"><section class="panel custom-controls" id="customControls" aria-label="Index weights"><div class="row custom-panel-head"><div><h2>Weights</h2><small>Published SI weight × category multiplier × benchmark multiplier</small></div><div class="segments" id="customScope" role="group" aria-label="Weight scope"><button type="button" class="on" data-scope="categories" aria-pressed="true">' +
    customData.categories.length +
    ' categories</button><button type="button" data-scope="benchmarks" aria-pressed="false">' +
    customData.included.length +
    ' benchmarks</button></div></div><div id="customControlBody"></div></section>' +
    '<section class="panel custom-results" aria-label="Custom ranking"><div class="row custom-panel-head"><div><h2>Custom ranking</h2><small id="customResultSummary"></small></div><div class="mix-head-buttons"><button type="button" id="customExport">↓ Export CSV</button></div></div><div id="customTools"></div><div id="customResultsBody"></div></section></div>' +
    '<p class="custom-note">Custom SI uses the same fitted benchmark curves as the published index. Each benchmark counts once. For two categories we average their multipliers (or take the higher one after picking a category preset in the Categories tab), then apply the individual benchmark multiplier. Older versions already include the quarter-weight adjustment. Models need at least five weighted benchmark results to appear in the ranking, or three for a category-only index. This is an exploratory reweighting, not a new fit.</p></div>';
  const clearScope = customTools();
  customRenderControls();
  customRenderResults();
  const controls = $("#customControls");
  controls.addEventListener("input", (e) => {
    const t = e.target;
    if (t.matches("#showOutside")) {
      customState.showOutside = t.checked;
      customApplyBenchFilter();
      return;
    }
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
    customState.cleared = false;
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
  controls.addEventListener("change", (e) => {
    if (e.target.id !== "customCategoryPreset") return;
    if (e.target.value) {
      customApplyPreset("cat:" + e.target.value);
      customRenderControls();
      customUpdateChangedUi();
      customSchedule();
    } else $("#customReset").click();
    // The menu was redrawn: keep keyboard focus on it.
    requestAnimationFrame(() => $("#customCategoryPreset")?.closest(".dd")?.querySelector(".dd-b")?.focus({ preventScroll: true }));
  });
  controls.addEventListener("click", (e) => {
    const key = e.target.closest("[data-preset]")?.dataset.preset;
    if (key) {
      customApplyPreset(key);
      customRenderControls();
      customUpdateChangedUi();
      customSchedule();
      return;
    }
    const scope = e.target.closest("[data-scope]");
    if (scope) {
      customState.scope = scope.dataset.scope;
      if (customState.cleared) return clearScope();
      if (customOnlyCategory()) customSetPreset(customState.preset);
      customRenderControls();
      customUpdateChangedUi();
      return;
    }
    const revert = e.target.closest(".custom-revert");
    if (!revert) return;
    customState.cleared = false;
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
    customState.cleared = false;
    customState.backup = customSnapshot();
    for (const [c] of customData.categories) customState.category[c] = 1;
    for (const b of customData.included) customState.benchmark[b.id] = 1;
    customState.preset = null;
    customState.focus = false;
    customState.modifiedOnly = false;
    customRenderControls();
    customUpdateChangedUi();
    customSchedule();
  };
  $("#customExport").onclick = customExport;
  customUpdateChangedUi();
}

function displayScaleHint(key, scale) {
  return scale.count
    ? (key === "aa" ? "Artificial Analysis v5.1" : "Vals Index v2") +
        " approximation from " +
        scale.count +
        " shared models at SI 150+. Each SI point adds " +
        scale.slope.toFixed(2) +
        " points above 150. Below 150 the scale tapers toward zero. Rankings stay the same."
    : key === "manual"
      ? "The overall leader sets the reference. Positive slopes preserve model order."
      : "";
}
const modelDisplay = { scale: "si", peak: 68, rate: 2 };

function modelBarView(shown, options) {
  const panel = $("#results");
  const s = modelDisplay;
  const scales = displayScales();
  panel.innerHTML =
    '<div id="modelDisplay" class="mix-row"><label>Scale <select id="modelScale">' +
    Object.entries({ ...scales, manual: { name: "Manual scale" } })
      .map(
        ([id, v]) =>
          '<option value="' +
          id +
          '">' +
          (id === "si" ? "Singularity Index" : v.name) +
          "</option>",
      )
      .join("") +
    '</select></label><div class="mix-row" id="modelManual"><label>Leader <input id="modelPeak" type="number" step="any"></label><label>Points per SI <input id="modelRate" type="number" min="0.01" step="any"></label></div><button id="modelExpand"></button></div><small id="modelScaleHelp"></small><div id="modelPlot"></div>';
  const expand = $("#modelExpand");
  function setFull(on) {
    panel.classList.toggle("mix-full", on);
    expand.textContent = on ? "Exit full screen" : "Full screen";
    expand.setAttribute("aria-expanded", String(on));
    dockChartTools($("#modelDisplay"), panel.querySelector("si-columns"), on, expand);
  }
  setFull(panel.classList.contains("mix-full"));
  expand.onclick = () => setFull(!panel.classList.contains("mix-full"));
  const draw = () => {
    const manual = s.scale === "manual";
    const scale = manual
      ? manualDisplayScale(
          s,
          Math.max(...M.filter((m) => m.ranked).map((m) => m.si)),
        )
      : scales[s.scale];
    const label =
      "Singularity Index" +
      (s.scale === "si" ? "" : ", " + (manual ? "manual scale" : scale.name));
    $("#modelManual").hidden = !manual;
    $("#modelScaleHelp").textContent = displayScaleHint(s.scale, scale);
    const rows = shown.map((m) => ({ ...m, si: scale.convert(m.si) }));
    $("#modelDisplay .ccDock")?.remove();
    $("#modelPlot").innerHTML = vertical(rows, "si", "", "models-" + s.scale, {
      ...options,
      metricLabel: s.scale === "si" ? undefined : label,
      openOnly: document.getElementById("scope").selectedIndex === 2,
    });
    if (panel.classList.contains("mix-full"))
      dockChartTools($("#modelDisplay"), panel.querySelector("si-columns"), true, expand);
    $("#topN").onchange = (e) => {
      barTop = Number(e.target.value);
      update();
    };
    $("#export").onclick = () =>
      download(
        s.scale === "si"
          ? filtered
          : filtered.map((m) => ({
              ...m,
              displayScale: label,
              displayScore:
                m.si == null ? "" : Number(scale.convert(m.si).toFixed(4)),
            })),
      );
  };
  $("#modelScale").value = s.scale;
  $("#modelScale").onchange = (e) => {
    s.scale = e.target.value;
    draw();
  };
  for (const [id, key] of [
    ["#modelPeak", "peak"],
    ["#modelRate", "rate"],
  ]) {
    const field = $(id);
    field.value = s[key];
    field.oninput = () => {
      if (field.value !== "" && field.validity.valid) {
        s[key] = field.valueAsNumber;
        draw();
      }
    };
    field.onblur = () => {
      field.value = s[key];
    };
  }
  draw();
}

document.addEventListener("keydown", (e) => {
  if (
    e.key === "Escape" &&
    !e.defaultPrevented &&
    !document.querySelector("dialog[open]")
  ) {
    const button = $("#results.mix-full #modelExpand");
    if (button) {
      button.click();
      button.focus({ preventScroll: true });
    }
  }
});
