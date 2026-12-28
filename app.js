const $ = (q) => document.querySelector(q),
  app = $("#app"),
  modal = $("#detail"),
  tip = $("#tip");
const esc = (v) =>
  String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const num = (v, n = 1) => (v == null ? "—" : v.toFixed(n)),
  sign = (v, n = 1) => (v == null ? "—" : (v > 0 ? "+" : "") + num(v, n));
// Decimals for a benchmark's percentage scores. Extra Hard scores sit so close to zero that they need three.
const SCORE_DIGITS = { "blind-extra-hard": 3, "blind-hard": 2, "wokbench-v0.1": 2, "ssa-bench-blind": 2, "ssa-bench-assisted": 2 };
const scoreDigits = (id) => SCORE_DIGITS[id] || 1;
const date = (v) =>
  new Date(v + "T00:00:00Z").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
const stats = (ls) =>
  '<div class="stats">' +
  ls
    .map(([v, l]) => "<div><b>" + v + "</b><small>" + l + "</small></div>")
    .join("") +
  "</div>";
const intro = (title, desc, ls) =>
  '<div class="row intro"><div><div class="eyebrow">Snapshot &nbsp; / &nbsp; ' +
  date(D.date) +
  "</div><h1>" +
  title +
  "</h1><p>" +
  desc +
  "</p></div>" +
  stats(ls) +
  "</div>";
const logo = (m) => identity(m);
const by = (k) => (a, b) => (b[k] ?? -Infinity) - (a[k] ?? -Infinity);
let D,
  M,
  B,
  map,
  route,
  range = 12,
  page,
  sort,
  dir,
  filtered,
  isModel;
const params = new URLSearchParams(location.search);
if (params.has("theme")) {
  params.delete("theme");
  history.replaceState(
    null,
    "",
    location.pathname + (params.size ? "?" + params : "") + location.hash,
  );
}
fetch("data/index.json?v=dec28b", { cache: "no-cache" })
  .then((r) => r.json())
  .then((data) => {
    D = data;
    // Benchmark SI is a flat translation of ECI. The constant is the mean
    // SI - anchor ECI over every model that has both values.
    for (const b of [...D.benchmarks, ...(D.alternates || [])]) {
      if (b.eci == null) continue;
      b.si = b.eci + D.siOffset;
      if (b.eciLo != null) {
        b.siLo = b.eciLo + D.siOffset;
        b.siHi = b.eciHi + D.siOffset;
      }
    }
    M = D.models.sort(by("si"));
    B = D.benchmarks.sort(by("si"));
    map = new Map([...M, ...B].map((x) => [x.id, x]));
    window.onhashchange = render;
    render();
  })
  .catch((e) => {
    app.textContent = "Cannot load local dataset. " + e;
    console.error(e);
  });
const defaultTitle = document.title;
function render() {
  document.title = defaultTitle;
  modal.close();
  // Page names are case-insensitive: #Support opens #support. Only the page name is
  // lowercased, so anything after a slash (news ids) keeps its case.
  const [page, ...rest] = location.hash.slice(1).split("/");
  if (page && page !== page.toLowerCase())
    history.replaceState(null, "", location.pathname + location.search + "#" + [page.toLowerCase(), ...rest].join("/"));
  route = location.hash.slice(1) || "overview";
  app.classList.remove("sizes");
  const selected = page === "models" && map.get(rest[0])?.lab ? rest[0] : null;
  if (selected) route = "models";
  if (route.startsWith("sizes/")) route = "sizes";
  if (route === "method/sizes") route = "method";
  if (route.startsWith("news/")) route = "news";
  if (page === "custom") route = "custom";
  document
    .querySelectorAll("nav a")
    .forEach((a) => a.classList.toggle("active", a.hash === "#" + route));
  if (route === "overview") overview();
  else if (route === "pareto") pareto();
  else if (route === "sizes") sizes();
  else if (route === "clock") clockPage();
  else if (route === "custom") custom(rest[0]);
  else if (route === "api") developers();
  else if (route === "method") method();
  else if (route === "in-house") inHouse();
  else if (route === "news") renderNews(location.hash.split("/")[1]);
  else if (route === "help") helpProject();
  else if (route === "support") supportPage();
  else directory();
  if (selected) {
    $("#scope").selectedIndex = 5;
    $("#search").value = selected;
    update();
    inspect(selected);
  }
  scrollTo(0, 0);
}
let homeSort = "si",
  homeDir = -1;
let homeChart = false,
  homeMetric = "si",
  dirChart = false,
  dirMetric = "si",
  barTop = 15;
let homeSet = 0,
  homePage = 0;
function overview() {
  let leaders = M.filter((m) => m.ranked && m.n >= 20),
    rec = B.filter((b) => b.recommended);
  app.innerHTML =
    intro(
      "Capability frontier",
      "Singularity Index (SI) by model release date.",
      [
        [M.filter((m) => m.ranked).length, "Ranked models"],
        [B.filter((t) => t.included).length, "SI benchmarks"],
        [D.total.toLocaleString("en-US"), "Observations"],
      ],
    ) +
    '<div class="grid"><section class="panel"><div class="row"><div><h2>Singularity Index</h2><small id="trendCaption">20+ results · Top three at each release date</small></div><div class="segments">' +
    [
      [6, "6M"],
      [12, "1Y"],
      [24, "2Y"],
      [0, "All"],
    ]
      .map(
        ([n, l]) =>
          '<button data-range="' +
          n +
          '" class="' +
          (range === n ? "on" : "") +
          '">' +
          l +
          "</button>",
      )
      .join("") +
    '</div></div><div class="chart"><svg id="plot" role="img" aria-label="Model SI by release date with a quadratic trend"></svg></div><div class="legend"><span><i class="line"></i><b id="trendRate">Top-three trend</b></span><span><i class="ciKey"></i>90% CI</span><span><i class="rec"></i>New high at release</span><span><i class="dot shut"></i>Closed weights</span><span><i class="dot openw"></i>Open weights</span><span id="unknownKey"><i class="dot unk"></i>Unknown</span></div></section>' +
    '<section class="panel board"><div class="row"><div><h2>Leading models</h2><small>20+ benchmarks</small></div><a class="link" href="#models">All models →</a></div><div class="leaders">' +
    leaders
      .slice(0, 7)
      .map(
        (m, i) =>
          '<button class="top' + (i ? "" : " lead") + '" data-id="' +
          m.id +
          '">' +
          (i ? "<small>" + (i + 1) + "</small>" + logo(m)
             : identity(m, labName(m.lab) + " · " + date(m.date))) +
          "<b>" +
          num(m.si, 2) +
          "</b></button>",
      )
      .join("") +
    "</div></section></div>" +
    '<section class="panel"><div class="row"><div><h2>Benchmark difficulty</h2><small>Estimated capability at 50% performance</small></div><div class="actions">' +
    switcher("homeView") +
    '<select id="homeScope"  aria-label="Benchmark set"><option>SI benchmarks</option><option>Priors Recommended</option><option>Direct sources</option></select><a href="#benchmarks" class="link">All benchmarks →</a></div></div><div id="homeRows">' +
    table(rec, false, true) +
    "</div></section>";
  dossierLayout(leaders);
  const scope = document.getElementById("homeScope");
  scope.selectedIndex = homeSet;
  bindSwitch("homeView", (on) => {
    homeChart = on;
    homeTable();
  });
  function homeTable() {
    const rows = [
      B.filter((b) => b.included),
      rec,
      B.filter((b) => b.directSource),
    ][homeSet]
      .slice()
      .sort(compareRows(homeSort, homeDir));
    const start = homePage * 10;
    const footer =
      rows.length <= 10
        ? ""
        : '<div class="pager row"><small>' +
          (start + 1) +
          "–" +
          Math.min(start + 10, rows.length) +
          " of " +
          rows.length +
          '</small><div class="actions"><button id="backHome" ' +
          (start === 0 ? "disabled" : "") +
          '>Previous</button><button id="nextHome" ' +
          (start + 10 >= rows.length ? "disabled" : "") +
          ">Next</button></div></div>";
    const target = document.getElementById("homeRows");
    target.innerHTML =
      (homeChart
        ? (homeChart === "bars" ? vertical : forest)(
            rows.slice(start, start + 10),
            homeMetric,
            "homeMetric",
          )
        : table(rows.slice(start, start + 10), false, true)) +
      footer +
      (homeChart ? "" : floorNote(rows));
    target.querySelectorAll("[data-home-sort]").forEach(
      (btn) =>
        (btn.onclick = () => {
          const k = btn.dataset.homeSort;
          homeDir = homeSort === k ? -homeDir : k === "name" ? 1 : -1;
          homeSort = k;
          homePage = 0;
          homeTable();
        }),
    );
    if (homeChart || target.querySelector("#homeMetric"))
      document.getElementById("homeMetric").onchange = (e) => {
        homeMetric = e.target.value;
        homeSort = homeMetric;
        homeDir = -1;
        homePage = 0;
        homeTable();
      };
    if (footer) {
      document.getElementById("backHome").onclick = () => {
        homePage--;
        homeTable();
      };
      document.getElementById("nextHome").onclick = () => {
        homePage++;
        homeTable();
      };
    }
  }
  scope.onchange = () => {
    homeSet = scope.selectedIndex;
    homePage = 0;
    homeTable();
  };
  if (homeChart)
    document
      .getElementById("homeView")
      .children[homeChart === "bars" ? 1 : 2].click();
  else homeTable();
  chart();
}
const line = (x, y, u, v, color = "var(--line)") =>
  '<line x1="' +
  x +
  '" y1="' +
  y +
  '" x2="' +
  u +
  '" y2="' +
  v +
  '" stroke="' +
  color +
  '"/>';
const txt = (x, y, t, align = "start") =>
  '<text x="' +
  x +
  '" y="' +
  y +
  '" text-anchor="' +
  align +
  '">' +
  esc(t) +
  "</text>";
function chart() {
  plotTrend();
}
window.addEventListener("resize", chart);
app.onmousemove = (e) => {
  let id = e.target.closest(".point")?.dataset.id;
  tip.hidden = !id;
  if (id) {
    let m = map.get(id);
    tip.innerHTML =
      esc(m.name) +
      " · " +
      num(m.si, 2) +
      " SI<br>" +
      (m.date ? date(m.date) : "Unreleased") +
      " · " +
      m.n +
      " results<br>90% CI · " +
      ciText(m, "si");
    tip.style.left =
      Math.min(innerWidth - tip.offsetWidth - 8, e.clientX + 12) + "px";
    tip.style.top = Math.max(8, e.clientY - tip.offsetHeight - 14) + "px";
  }
};
app.onmouseleave = () => (tip.hidden = true);
const badge = (b) =>
  b.recommended
    ? "Recommended"
    : b.included
      ? "Fitted"
      : b.eci || b.exploratory
        ? "Exploratory"
        : "Unfitted";
function compareRows(k, d) {
  return (a, b) =>
    a[k] == null
      ? b[k] == null
        ? 0
        : 1
      : b[k] == null
        ? -1
        : d *
          (typeof a[k] === "string" ? a[k].localeCompare(b[k]) : a[k] - b[k]);
}
function table(rows, model, home = false) {
  const key = home ? homeMetric : dirMetric;
  const keys = model
    ? chartKeys.core
      ? ["si", "core"]
      : ["si"]
    : ["si", "aeci", "eci", "oeci"];
  const fields = model
    ? [
        ["anchor", "ECI"],
        ["delta", "Δ SI"],
        ["n", "Fits"],
        ["date", "Release"],
        ["lab", "Lab"],
      ]
    : [
        ["slope", "Slope"],
        ["n", "Anchors"],
        ["quality", "Quality"],
        ["source", "Source"],
      ];
  const cols = [
    ["name", model ? "Model" : "Benchmark"],
    [key, chartKeys[key]],
    [key === "aeci" ? "lo" : key + "Lo", "90% low"],
    [key === "aeci" ? "hi" : key + "Hi", "90% high"],
    ...keys.filter((k) => k !== key).map((k) => [k, chartKeys[k]]),
    ...fields,
  ];
  const sortKey = home ? homeSort : sort,
    order = home ? homeDir : dir;
  const select =
    model && !chartKeys.core
      ? ""
      : '<label class="ciPicker">90% bounds for <select aria-label="Interval metric" id="' +
        (home ? "homeMetric" : "dirMetric") +
        '">' +
        keys
          .map(
            (k) =>
              '<option value="' +
              k +
              '" ' +
              (k === key ? "selected" : "") +
              ">" +
              chartKeys[k] +
              "</option>",
          )
          .join("") +
        "</select></label>";
  function cell(r, k) {
    if (k === "name")
      return identity(r, model || home ? "" : [badge(r) === "Fitted" ? "" : badge(r), ...r.categories.map(customCategoryLabel), r.olderVersion ? "Older version" : ""].filter(Boolean).join(" · "));
    if (k === "source")
      return r.directSource
        ? '<a class="tag" href="' +
            esc(r.url) +
            '" target="_blank" rel="noopener">' +
            esc(r.source) +
            " ↗</a>"
        : '<span class="tag">' + esc(r.source) + "</span>";
    if (k === "slope")
      return (
        "<span" +
        (r.floorApplied
          ? ' title="Original slope ' + num(r.rawSlope, 4) + '"'
          : "") +
        ">" +
        slopeText(r) +
        "</span>"
      );
    if (k === "date") return r.date ? date(r.date) : "—";
    if (k === "lab") return esc(labName(r.lab));
    if (k === "delta") return sign(r.delta);
    if (["quality", "n", "lab", "date"].includes(k)) return esc(r[k] ?? "—");
    const value =
      ((k === "eci" || k === "si") && r.proxy ? "≈" : "") + num(r[k], 2);
    if (k !== key) return value;
    const [lo, hi] = [r[cols[2][0]], r[cols[3][0]]];
    return "<strong>" + value + "</strong>" + (lo == null ? "" : '<span class="rangeUnder">' + num(lo, 1) + " to " + num(hi, 1) + "</span>");
  }
  return (
    select +
    '<div class="scroll"><table class="mainTable"><thead><tr>' +
    cols
      .map(
        ([k, label]) =>
          '<th aria-sort="' +
          (sortKey === k
            ? order === 1
              ? "ascending"
              : "descending"
            : "none") +
          '"><button ' +
          (home ? "data-home-sort" : "data-sort") +
          '="' +
          k +
          '">' +
          label +
          (sortKey === k ? (order === 1 ? " ↑" : " ↓") : "") +
          "</button></th>",
      )
      .join("") +
    "</tr></thead><tbody>" +
    rows
      .map(
        (r) =>
          '<tr tabindex="0" data-id="' +
          esc(r.id) +
          '">' +
          cols
            .map(
              ([k], j) =>
                '<td class="' +
                (j === 2 || j === 3 ? "bound" : "") +
                '">' +
                cell(r, k) +
                "</td>",
            )
            .join("") +
          "</tr>",
      )
      .join("") +
    "</tbody></table></div>"
  );
}
const FLOOR_NOTE =
  '<p class="footnote">* Fitted slope reached the 0.075 floor. Difficulty and intervals use a fixed slope of 0.075.</p>';
const floorNote = (rows) =>
  rows.some((r) => r.floorApplied) ? FLOOR_NOTE : "";
function directory() {
  isModel = route === "models";
  dirChart = false;
  dirMetric = "si";
  page = 0;
  sort = dirMetric;
  dir = -1;
  const list = isModel ? M : B;
  let filters = isModel
    ? [
        "Ranked · 5+ fits",
        "20+ fits",
        "Open weights",
        "Provisional · 1–4 fits",
        "No SI",
        "All models",
      ]
    : [
        "Used in SI",
        "Quality above 60 + direct sources",
        "Quality above 60 · all",
        "Priors Recommended",
        "Direct sources",
        "All estimates",
        "Unfitted",
        "All benchmarks",
      ];
  app.innerHTML =
    intro(
      isModel ? "Model rankings" : "Benchmark difficulty",
      isModel
        ? "Single models only. OpenAI Pro models, swarms and ensembles are excluded. Δ SI is the change from anchor ECI."
        : "Higher scores mean harder tests. Older versions start at ¼ weight. Hiding them only filters this view and its CSV.",
      isModel
        ? [
            [M.length, "All models"],
            [M.filter((m) => m.ranked).length, "Ranked"],
          ]
        : [
            [B.length, "All entries"],
            [B.filter((b) => b.included).length, "Used in SI"],
          ],
    ) +
    '<div class="tools"><input type="search" id="search" placeholder="Search ' +
    route +
    '…" aria-label="Search"><select aria-label="Coverage" id="scope">' +
    filters.map((v) => "<option>" + v + "</option>").join("") +
    '</select><select id="group" aria-label="Group"><option value="">All ' +
    (isModel ? "labs" : "categories") +
    "</option>" +
    [...new Set(list.flatMap((r) => isModel ? [r.lab] : r.categories))]
      .sort()
      .map((v) => '<option value="' + esc(v) + '">' + esc(isModel ? labName(v) : customCategoryLabel(v)) + "</option>")
      .join("") +
    "</select>" +
    (isModel ? "" : '<button id="hideOlder" type="button" role="switch" aria-checked="' +
      (params.get("latest") === "1") +
      '" title="Hide superseded releases in this view and its CSV. Published SI scores stay unchanged.">Hide older versions</button>') +
    switcher("directoryView") +
    '<button id="export">↓ Export CSV</button></div><section class="panel" id="results"></section>';
  if (!isModel) $("#hideOlder").onclick = (e) => {
    const hide = params.get("latest") !== "1";
    if (hide) params.set("latest", "1");
    else params.delete("latest");
    e.currentTarget.setAttribute("aria-checked", String(hide));
    history.replaceState(null, "", "?" + params + location.hash);
    page = 0;
    update();
  };
  $("#search").oninput = () => {
    if ($("#search").value) {
      $("#scope").selectedIndex = filters.length - 1;
      window.ddSync && window.ddSync($("#scope"));
    }
    page = 0;
    update();
  };
  $("#scope").onchange = $("#group").onchange = () => {
    page = 0;
    update();
  };
  bindSwitch("directoryView", (on) => {
    dirChart = on;
    if (on) params.set("view", on);
    else params.delete("view");
    history.replaceState(null, "", "?" + params + location.hash);
    update();
  });
  if (params.get("view") === "bars") $("#directoryView").children[1].click();
  else if (params.get("view") === "chart")
    $("#directoryView").lastElementChild.click();
  else update();
}
// A feed can aggregate many publishers, and one publisher can have several feeds.
// Reserve both the reporting site and known original lab for third-party runs.
const benchmarkCreators = {
  "aa-harvey-lab-aa": "harvey.ai",
  "vals-harvey-legal-agent": "harvey.ai",
  "aa-gdp-pdf": "surgehq.ai",
  "aa-gdp-pdf-v1.1": "surgehq.ai",
  "aa-frontierphysics": "benchflow.ai",
};
function benchmarkPublisher(b) {
  if (!/^https?:/.test(b.url)) return b.source.toLowerCase();
  const url = new URL(b.url);
  // Shared hosting services are not benchmark organizations.
  if (["github.com", "huggingface.co"].includes(url.hostname))
    return url.hostname + "/" + url.pathname.split("/")[1].toLowerCase();
  return url.hostname.replace(/^(www|labs|benchmarks|gdpx)\./, "");
}
function organizationLeaders(ranked) {
  const seen = new Set();
  return ranked.filter((b) => {
    const publisher = benchmarkPublisher(b);
    const creator = benchmarkCreators[b.id] || publisher;
    if (seen.has(creator) || seen.has(publisher)) return false;
    seen.add(creator);
    seen.add(publisher);
    return true;
  });
}
function update() {
  let q = $("#search").value.toLowerCase(),
    group = $("#group").value,
    i = $("#scope").selectedIndex;
  filtered = (isModel ? M : B).filter(
    (r) =>
      (!group || (isModel ? r.lab === group : r.categories.includes(group))) &&
      (isModel || params.get("latest") !== "1" || !r.olderVersion) &&
      [r.name, r.id, r.id === "gemini-4-helium" ? "Gemini Helium gemini-helium" : "", r.lab, r.source, ...(r.categories || [])].join(" ").toLowerCase().includes(q) &&
      (isModel
        ? [
            r.ranked,
            r.si && r.n >= 20,
            r.open && r.ranked,
            r.si && !r.ranked,
            !r.si,
            true,
          ]
        : [
            r.included,
            (r.highQuality || r.directSource || r.recommended) && r.eci,
            r.quality > 60,
            r.recommended,
            r.directSource,
            r.eci,
            !r.eci,
            true,
          ])[i],
  );
  filtered.sort(compareRows(sort, dir));
  const uniqueLabs = !isModel && dirChart === "bars" && params.get("labs") === "1";
  let n = filtered.length;
  if (!isModel || dirChart !== "bars" || !n) $("#results").classList.remove("mix-full");
  $("#export").onclick = () => download(filtered);
  if (!n) {
    $("#results").innerHTML =
      '<div class="empty">No results match these filters.</div>';
  } else if (dirChart === "bars") {
    // The top bar view shows the leading N by the charted metric, with its
    // result count and all its adjustments in the same top row.
    const ranked = filtered.filter((r) => r[dirMetric] != null)
      .sort(compareRows(dirMetric, -1));
    const pool = uniqueLabs ? organizationLeaders(ranked) : ranked;
    const shown = pool.slice(0, barTop);
    if (uniqueLabs) $("#export").onclick = () => download(shown);
    const options = {
      meta: uniqueLabs ? pool.length + " organizations" : n + " results",
      topNId: "topN",
      topN: barTop,
      uniqueLabs: isModel ? undefined : uniqueLabs,
    };
    if (isModel && shown.length) modelBarView(shown, options);
    else $("#results").innerHTML = vertical(shown, dirMetric, "dirMetric", "dirMetric", options);
  } else {
    const start = page * 25;
    $("#results").innerHTML =
      '<div class="row pad"><small>' +
      n +
      " results</small></div>" +
      (dirChart
        ? forest(filtered.slice(start, start + 25), dirMetric, "dirMetric")
        : table(filtered.slice(start, start + 25), isModel)) +
      '<div class="pager row"><small>' +
      (start + 1) +
      "–" +
      Math.min(start + 25, n) +
      " of " +
      n +
      '</small><div class="actions"><button data-page="-1" ' +
      (page ? "" : "disabled") +
      '>Previous</button><button data-page="1" ' +
      ((page + 1) * 25 >= n ? "disabled" : "") +
      ">Next</button></div></div>" +
      (isModel || dirChart ? "" : floorNote(filtered));
  }
  if ($("#uniqueLabs"))
    $("#uniqueLabs").onclick = () => {
      if (uniqueLabs) params.delete("labs");
      else params.set("labs", "1");
      history.replaceState(null, "", "?" + params + location.hash);
      update();
      $("#uniqueLabs").focus({ preventScroll: true });
    };
  if (!isModel && $("#topN"))
    $("#topN").onchange = (e) => {
      barTop = Math.min(40, +e.target.value);
      update();
    };
  if ($("#dirMetric"))
    $("#dirMetric").onchange = (e) => {
      dirMetric = e.target.value;
      sort = dirMetric;
      dir = -1;
      page = 0;
      update();
    };
  $("#export").disabled = !n;
}
function downloadName(file) {
  return ["models.csv", "benchmarks.csv"].includes(file) ? "si_" + file : file;
}
function download(rows) {
  let cols = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  let csv = [cols, ...rows.map((r) => cols.map((k) => r[k]))]
    .map((row) =>
      row
        .map((v) => '"' + String(v ?? "").replaceAll('"', '""') + '"')
        .join(","),
    )
    .join("\n");
  let a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  a.download = downloadName(route + ".csv");
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function curve(b, points) {
  const scores = points.filter(([m]) => m.anchor);
  if (!scores.length) return "";
  const low =
      Math.floor(
        Math.min(...scores.map(([m]) => m.anchor), b.eciLo ?? b.eci) / 10,
      ) *
        10 -
      5,
    high =
      Math.ceil(
        Math.max(...scores.map(([m]) => m.anchor), b.eciHi ?? b.eci) / 10,
      ) *
        10 +
      5;
  let x = (c) => 46 + (570 * (c - low)) / (high - low),
    y = (p) => 202 - 184 * p;
  let g = "";
  for (let i = 0; i <= 4; i++)
    g +=
      line(46, y(i / 4), 616, y(i / 4)) +
      txt(38, y(i / 4) + 4, 25 * i + "%", "end") +
      txt(
        x(low + ((high - low) * i) / 4),
        222,
        num(low + ((high - low) * i) / 4, 0),
        "middle",
      );
  g += line(x(b.eci), 18, x(b.eci), 202, "var(--sub)");
  if (b.eciLo != null)
    g +=
      '<path stroke="var(--accent)" stroke-width="2.5" d="M' +
      x(b.eciLo) +
      " 110 H" +
      x(b.eciHi) +
      " M" +
      x(b.eciLo) +
      " 103v14 M" +
      x(b.eciHi) +
      ' 103v14"/>';
  let path = Array.from({ length: 161 }, (_, i) => {
    let c = low + (i * (high - low)) / 160;
    return (i ? "L" : "M") + x(c) + " " + y(predict(b, c));
  }).join(" ");
  g +=
    '<path d="' +
    path +
    '" stroke="var(--accent)" stroke-width="2.5" fill="none"/>';
  for (let [m, p] of scores)
    g +=
      '<circle fill="var(--accent)" opacity=".6" r="4" cx="' +
      x(m.anchor) +
      '" cy="' +
      y(p) +
      '"><title>' +
      esc(m.name) +
      " · " +
      num(p * 100, scoreDigits(b.id)) +
      "%</title></circle>";
  return (
    '<svg class="fit" viewBox="0 0 640 236" aria-label="Score against anchor ECI">' +
    g +
    '</svg><div class="fit-axis">Anchor ECI</div>' +
    '<div class="fit-key"><span>● Best score</span><span>╱ Expected score</span>' +
    '<span>│ 50% midpoint</span>' +
    (b.eciLo != null ? '<span>├─┤ 90% interval</span>' : '') +
    '</div>'
  );
}
function benchmarkNotes(r) {
  if (r.eci == null) return "<p>" + esc(r.reason) + "</p>";
  const source = r.directSource && {
    "aa-harvey-lab-aa": "Only OpenAI models were used for the fit.",
    "blind-hard": "The fit uses 37 results, including three Fable runs. Each dot shows the best score per model.",
    "frontiercode-2.0-main": "Cognition provided the fit. Priors supplied additional scores.",
    "bg-remote-labor-index": "Mypriors supplied additional model scores.",
  }[r.id];
  const details = [
    r.id === "swe-sweep" && "Best eligible score per model across leaderboard and provider runs. Harnesses vary. Neon uses mini-SWE because the provider harness supports subagent fan-out.",
    source,
    r.included && "Base " + num(r.baseWeight, 4) + " × category " + num(r.categoryFactor, 4) +
      " × organization " + num(r.organizationFactor, 4) + " (" + r.organization + ").",
    r.floorApplied && "We raised the slope from " + num(r.rawSlope, 4) + " to 0.075 and recalculated the midpoint and intervals.",
    r.proxy && "Estimated ECI = AECI − 5.125.",
    r.draws && r.n + " anchors · " + r.draws + " simulations · RMSE " + num(r.rmse) + " pp",
    "SI = ECI " + (D.siOffset < 0 ? "− " : "+ ") + num(Math.abs(D.siOffset), 2) +
      ". The adjustment is the average difference across " + D.siOffsetN + " models.",
  ].filter(Boolean);
  return (
    '<div class="fit-summary"><dl>' +
    '<div><dt>SI weight</dt><dd>' + (r.included ? num(r.siWeight, 4) + "×" : "Excluded") + '</dd></div>' +
    (r.lo != null && r.hi != null ? '<div><dt>AECI 90% range</dt><dd>' + num(r.lo) + "–" + num(r.hi) + '</dd></div>' : '') +
    '</dl>' +
    (!r.included ? '<div>' + esc(r.reason || (r.n < 8 ? "Not counted in SI. A benchmark needs at least eight matched models." : "Does not meet SI quality criteria.")) + '</div>' : '') +
    (r.outside ? '<div>The 50% midpoint falls outside the tested ECI range.</div>' : '') +
    '<details><summary>Fit details</summary>' +
    details.map(text => "<div>" + esc(text) + "</div>").join("") +
    '</details></div>'
  );
}
function predict(b, c) {
  return 1 / (1 + Math.exp(-b.slope * (c - b.eci)));
}
// Match solver.inverse: global integer search followed by a 0.01 refinement.
function contributions(pts, si) {
  const result = new Map();
  if (si == null || pts.length < 2) return result;
  const loss = ([b, score], c) => b.siWeight * (predict(b, c) - score) ** 2;
  const grid = Array.from({length:301}, (_, c) =>
    pts.reduce((sum, row) => sum + loss(row, c), 0));
  for (const row of pts) {
    const rest = pts.filter(other => other !== row);
    let center = 0, best = Infinity;
    for (let c = 0; c <= 300; c++) {
      const error = grid[c] - loss(row, c);
      if (error < best) { best = error; center = c; }
    }
    if (center === 0 || center === 300) continue;
    best = Infinity;
    let without;
    for (let i = -100; i <= 100; i++) {
      const c = center + i / 100;
      const error = rest.reduce((sum, item) => sum + loss(item, c), 0);
      if (error < best) { best = error; without = c; }
    }
    result.set(row[0].id, Math.round((si - without) * 100) / 100);
  }
  return result;
}

// One line per category with at least CATEGORY_MIN results: SI from those benchmarks alone.
function categoryMenu(r) {
  const own = Object.entries(D.categoryScores?.[r.id] || {}).sort((a, b) => b[1][0] - a[1][0]);
  const host = modal.querySelector("#categoryMenu");
  if (!own.length || !host) return;
  const field = {};
  for (const row of Object.values(D.categoryScores))
    for (const c of Object.keys(row)) field[c] = (field[c] || 0) + 1;
  host.innerHTML = '<div><label for="cardCategory">Performance by category</label><select id="cardCategory" aria-label="Performance by category">' +
    '<option value="">All categories · ' + num(r.si, 2) + '</option>' +
    own.map(([c, [si, , rank]]) => '<option value="' + esc(c) + '">' + esc(customCategoryLabel(c)) + ' · ' + num(si, 2) + ' · #' + rank + '</option>').join("") +
    '</select></div><small aria-live="polite"></small>';
  const select = host.querySelector("select"), line = host.querySelector("small");
  const show = () => {
    const c = select.value, row = D.categoryScores[r.id][c];
    line.innerHTML = row
      ? '<b>' + num(row[0], 2) + ' SI</b> from ' + esc(customCategoryLabel(c)) + ' alone · #' + row[2] + ' of ' + field[c] + ' · ' + row[1] + ' results · ' +
        sign(row[0] - r.si, 1) + ' vs. overall · <a href="#custom/' + esc(c) + '">See ranking</a>'
      : 'SI from one category’s benchmarks alone. Picking one also filters the results below.';
    for (const tr of modal.querySelectorAll(".score-detail tbody tr"))
      tr.hidden = !!c && !map.get(tr.dataset.id).categories.includes(c);
  };
  select.onchange = show;
  show();
}

function bindScoreSort(table, values) {
  const body = table.tBodies[0];
  const rows = [...body.rows];
  for (const button of table.querySelectorAll("[data-score-sort]")) {
    button.onclick = () => {
      const th = button.parentElement;
      const asc = th.getAttribute("aria-sort") === "descending";
      for (const header of table.querySelectorAll("[aria-sort]")) header.removeAttribute("aria-sort");
      th.setAttribute("aria-sort", asc ? "ascending" : "descending");
      const value = row => button.dataset.scoreSort === "weight"
        ? map.get(row.dataset.id).siWeight : values.get(row.dataset.id);
      rows.sort((a,b) => {
        const x = value(a), y = value(b);
        return x == null || y == null ? Number(x == null) - Number(y == null)
          : asc ? x - y : y - x;
      });
      body.append(...rows);
    };
  }
}

function inspect(id, effort = "standard") {
  let r = map.get(id),
    model = !!r.lab;
  const profile = model && effortData?.models[id]?.profiles[effort];
  const anchor = r.anchor;
  if (profile) {
    r = {...r, si:profile.si, siLo:null, siHi:null, n:Object.keys(profile.values).length};
  }
  let pts = profile ? B.filter(b=>profile.values[b.id]!=null).map(b=>[b,profile.values[b.id]]) : model
    ? B.filter((b) => b.included && D.scores[b.id]?.[id] != null).map((b) => [
        b,
        D.scores[b.id][id],
      ])
    : Object.entries(D.scores[id] || {})
        .map(([k, p]) => [map.get(k), p])
        .sort((a, b) => b[1] - a[1]);
  const impacts = model && contributions(pts, r.si);
  let desc = model
    ? esc(labName(r.lab)) + (r.open ? " · Open-weight" : "") +
      " · " +
      (r.access ? esc(r.access) : r.date ? date(r.date) : "Release unknown") +
      " · " +
      (r.ranked
        ? "Ranked"
        : r.si
          ? "Provisional, fewer than five fits"
          : "Insufficient evidence for SI")
    : esc(r.categories.map(customCategoryLabel).join(" · ")) + "<br>" +
      (r.olderVersion ? "<strong>Older version</strong> · " +
        (r.included ? "¼ base weight · " : "") + "Replaced by " +
        esc(map.get(r.supersededBy)?.name || r.supersededBy) + "<br>" : "") +
      esc(r.description) +
      (r.quality != null
        ? " · " + esc(r.qualitySource) + " quality " + r.quality + "/100"
        : "");
  let metrics = model
    ? [
        [num(r.si, 2), "SI"],
        [num(r.anchor, 2), "Anchor ECI"],
        [r.n, "Fits"],
        [
          r.siLo == null || r.siHi == null ? "—" : num(r.siHi - r.siLo, 2),
          "90% CI width",
        ],
      ]
    : [
        [num(r.si), "SI"],
        [num(r.aeci), "AECI"],
        [(r.proxy ? "≈" : "") + num(r.eci), "ECI"],
        [num(r.oeci), "oECI"],
        [num(r.slope, 3), "Slope"],
      ];
  if (profile) {
    metrics = [
      [num(r.si,2), profile.observed.length===r.n?"SI":"Est. SI"],
      [num(anchor==null?null:anchor+profile.delta,2),anchor==null?"ECI unavailable":profile.best?"Anchor ECI":"Est. ECI"],
      [num(profile.aeci,2),"Est. AECI"],
      [num(displayScales().aa?.convert(r.si),1),"AA-style SI"],
    ];
  }
  const notes = profile ? '<p>Measured scores come first. Missing ones are estimated from how much scores usually drop at this effort. <a href="#pareto">How estimates work</a></p>' : model
    ? "<p>SI contribution shows how much a benchmark raises (+) or lowers (−) this model’s SI.</p>"
    : benchmarkNotes(r);
  const proxyRow = v => (model ? r : v).estimateNote && (model ? v : r).id === "harvey-lab-2.0";
  const costPanel = r.costResults ? '<details><summary>Scores and cost per task</summary>' +
    '<p>Harvey LAB 2.0 shows Elo ± standard error. Values marked ≈ were read off charts and are approximate.</p>' +
    r.costResults.map(([key, effort, value, price, se], i, all) =>
      (key !== all[i-1]?.[0] ? '<h3>' + esc(map.get(key)?.name || key) + '</h3>' : '') +
      '<div class="row" style="border-top:1px solid var(--line);padding:8px 0"><span>' +
      (se ? value + ' ± ' + se : (effort ? esc(effort) + ' · ' : '') + '≈' + value + '%') +
      '</span><strong>' + (se ? '$' : '≈$') + price.toFixed(price < .1 ? 3 : 2) + '</strong></div>'
    ).join('') + '</details>' : '';
  // Reported results that have no row in the table below, because their benchmark does not count toward SI.
  const extra = r.reportedResults
    ? r.reportedResults.filter(({benchmark}) => !(map.get(benchmark)?.included && D.scores[benchmark]?.[id] != null))
        .map(({label, unit, value}) => [label, unit === "percent" ? value + "%" : value])
    : Object.entries(r.additionalResults || {})
        .map(([name, value]) => [name, num(value, 1) + (r.id === "gemini-4-helium" && !name.startsWith("AA Index") ? "%" : "")]);
  const extras = extra.length ? '<details><summary>' + extra.length + ' more result' + (extra.length === 1 ? '' : 's') + ' not counted in SI</summary>' +
    '<p>These are not in the results table below' + (r.id === "gemini-4-helium" || r.reportedResults ? '' : '. AA Max') + '.</p>' +
    extra.map(([name, value]) => '<div class="row" style="border-top:1px solid var(--line);padding:9px 0"><span>' + esc(name) + '</span><strong>' + value + '</strong></div>').join('') +
    '</details>' : "";
  modal.innerHTML =
    '<div class="dialogScroll"><div class="pad"><div class="row"><div><div class="eyebrow">' +
    (model ? "Model" : badge(r)) +
    "</div><h2>" +
    identity(r) +
    '</h2></div><button class="close" aria-label="Close">×</button></div><p>' +
    desc +
    "</p>" +
    (model && r.si!=null ? '<div id="effortMenu"></div>' : '') +
    stats(metrics) +
    '<div id="sizeLine"></div>' +
    (profile ? "" : model
      ? r.si != null
        ? forest([r], "si")
        : ""
      : r.eci
        ? curve(r, pts)
        : "") +
    (id === 'research-opusnext' || id === 'research-sonnetnext'
      ? '<p>Earlier checkpoint, previously listed as ' + (id === 'research-opusnext' ? 'Opus-Next' : 'Sonnet-Next') + '. Its results are separate from the later 5.6 model.</p>' : '') +
    (model && !profile && r.si != null ? '<div id="categoryMenu"></div>' : '') +
    notes + extras + costPanel +
    (id === "gpt-ada" ? '<p>The anchor of ' + num(r.anchor, 1) + ' averages two reports: OpenAI’s OECI of 176.9 (moved onto the ECI scale) and Epoch’s provisional ECI of 178. The size estimate assumes GPT-Ada shares GPT-6.3 Astra’s base model and launches on 30 December 2026. Neither is confirmed.</p><p><a href="https://openai.com/index/voyager/">Voyager</a> · <a href="https://deploymentsafety.openai.com/gpt-ada">System card</a> · <a href="data/gpt-ada.csv" download>All collected results (CSV)</a></p>' : '') +
    '<div class="actions">' +
    (r.rows
      ? '<a class="button" download href="data/raw/' +
        encodeURIComponent(id) +
        '.csv">↓ ' +
        r.rows +
        " raw rows</a>"
      : "") +
    (r.url?.startsWith("https://")
      ? '<a class="button" target="_blank" rel="noopener" href="' +
        esc(r.url) +
        '">' +
        esc(r.source) +
        " ↗</a>"
      : "") +
    (pts.length ? '<button id="points">↓ Scores CSV</button>' : "") +
    "</div></div>" +
    (pts.length
      ? '<div class="scroll"><table class="score-detail"><thead><tr><th>' +
        (model ? "Benchmark" : "Model") +
        "</th>" +
        (model ? '<th><button data-score-sort="impact">SI contribution</button></th><th><button data-score-sort="weight">SI weight</button></th>' : "") +
        "<th>Normalized</th><th>Expected</th><th>Gap (pp)</th></tr></thead><tbody>" +
        pts
          .map(([v, p]) => {
            let b = model ? v : r,
              c = model ? r.si : v.anchor,
              expected = c != null && b.eci ? predict(b, c) : null;
            return (
              '<tr tabindex="0" data-id="' +
              v.id +
              '"><td>' +
              identity(v) +
              "</td>" +
              (model ? '<td data-label="SI contribution">' + (impacts.has(v.id) ? (impacts.get(v.id) > 0 ? "+" : "") + num(impacts.get(v.id), 2) : "—") + '</td><td data-label="SI weight">' + num(v.siWeight, 4) + "×</td>" : "") +
              '<td data-label="Normalized">' +
              (!proxyRow(v) && profile ? (profile.observed.includes(v.id) ? '<small class="pt-observed">Measured</small> ' : '<small class="pt-est">Est.</small> ') : '') +
              num(100 * p, scoreDigits(b.id)) +
              '%' +
              (proxyRow(v) ? '<br><small class="pt-est">estimated</small>' : '') +
              '</td><td data-label="Expected">' +
              (expected == null ? "—" : num(100 * expected, b.id === "blind-extra-hard" ? 3 : 1) + "%") +
              '</td><td data-label="Gap (pp)">' +
              sign(expected == null ? null : 100 * (p - expected), b.id === "blind-extra-hard" ? 3 : 1) +
              "</td></tr>"
            );
          })
          .join("") +
        "</tbody></table></div>"
      : "") +
    "</div>";
  modal.querySelector(".close").onclick = () => modal.close();
  if (pts.length)
    $("#points").onclick = () =>
      download(
        pts.map(([v, p]) => ({
          id: v.id,
          name: v.name,
          normalized: p,
          ...(proxyRow(v) ? {estimate: "Elo proxy"} : {}),
          ...(profile ? {effort,status:profile.observed.includes(v.id)?"measured":"estimated"} : {}),
          siWeight: (model ? v : r).siWeight,
          ...(model ? {siContribution: impacts.get(v.id) ?? ""} : {}),
        })),
      );
  if (model && r.si && !profile) {
    modal
      .querySelector(":scope > .dialogScroll > .pad > .actions")
      .insertAdjacentHTML(
        "afterbegin",
        '<button id="compare">Compare models</button>',
      );
    document.querySelector("#compare").onclick = () =>
      compare(id, M.find((m) => m.ranked && m.id !== id).id);
  }
  if (!model && pts.length) addBenchmarkCharts(r, pts);
  if (model && pts.length) bindScoreSort(modal.querySelector(".score-detail"), impacts);
  if (model && r.si!=null) effortMenu(id,effort);
  if (model && !profile && r.si!=null) categoryMenu(r);
  fillSizeLine(id, model);
  if (model) addEstimator(r);
  if (!modal.open) modal.showModal();
  modal.querySelector(".dialogScroll").scrollTop = 0;
}
document.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && e.target.matches("tr[data-id]"))
    inspect(e.target.dataset.id);
});
document.addEventListener("click", (e) => {
  if (e.target.closest("a.tag")) return;
  let target = e.target.closest(
    "[data-id],[data-sort],[data-range],[data-page]",
  );
  if (!target) return;
  let d = target.dataset;
  tip.hidden = true;
  if (d.id) {
    e.preventDefault();
    inspect(d.id);
  }
  if (d.range) {
    range = +d.range;
    overview();
  }
  if (d.sort) {
    dir = sort === d.sort ? -dir : d.sort === "name" ? 1 : -1;
    sort = d.sort;
    page = 0;
    update();
  }
  if (d.page) {
    page += +d.page;
    update();
    $(".tools").scrollIntoView();
  }
});
function exact(items, label = "Exact rules") {
  return '<details class="exact"><summary>' + label + "</summary><ul>" + items.map((t) => "<li>" + t + "</li>").join("") + "</ul></details>";
}
function method() {
  if (location.hash === "#method/sizes") {
    app.innerHTML = `<article class="panel pad method"><a href="#method">← All methodologies</a>${sizeMethodHtml()}</article>`;
    return;
  }
  app.innerHTML =
    '<article class="panel pad method"><div class="eyebrow">Methods &amp; data · ' +
    date(D.date) +
    '</div><h1>How SI works</h1><a class="sz-jump" href="#method/sizes">Jump to model size estimates · V2 ↓</a>' +
    "<p>Singularity Index (SI) turns many benchmark results into one capability score per model. A higher SI means a more capable model.</p>" +
    '<ol class="steps"><li><strong>Rate each benchmark.</strong> We work out how hard it is from models whose capability is already known.</li>' +
    "<li><strong>Set its weight.</strong> Better benchmarks count more. Crowded topics and publishers count less.</li>" +
    "<li><strong>Score each model.</strong> SI is the score that best matches all of its results together.</li>" +
    "<li><strong>Show the uncertainty.</strong> The 90% range shows how much SI moves when the mix of benchmarks changes.</li></ol>" +
    "<p>Each section below starts with a short explanation. Open “Exact rules” for the full detail.</p>" +
    "<h2>01 &nbsp; How hard is each benchmark?</h2>" +
    "<p>We start from models with a known capability score, mostly Epoch’s ECI. Comparing those with their benchmark results gives each benchmark a difficulty and a slope. A model at a benchmark’s difficulty is expected to score 50%. The steeper the slope, the faster scores change around that point.</p>" +
    '<p class="num">Expected score = 1 / (1 + exp(−slope × (ECI − difficulty)))</p>' +
    exact([
      'Known scores (anchors) come from archived Epoch ECI and supplied values. The <a href="https://mypriors.com/benchmarks">Mypriors directory</a> and snapshot fill the gaps.',
      "If OpenAI (OECI) or Anthropic (AECI) reports its own index for a model, we move it onto the ECI scale and average it with the ECI. We use the newest version of each. The move is the mean gap on models that report both, so their average anchor stays the same.",
      "Scores taken directly from a benchmark’s own site take priority.",
      "For most fits we keep each model’s best observed effort and leave out Priors estimates and assumed top efforts.",
      "Percentages and bounded scores are scaled to 0–1. Lower-is-better metrics are reversed.",
      "A fit needs at least five matched models. Difficulty and slope are fitted by least squares.",
      "If the weighted median slope is below 0.075, we refit every bootstrap draw at exactly 0.075 and recompute the difficulty, weights and intervals. The original slope stays in the benchmark details.",
      "New fits for recommended benchmarks and those rated above 60 use 4,000 bootstrap draws. Other exploratory fits use 256.",
      "Checkpoints in a Next family share a five-point standard deviation.",
      "Draws are weighted by exp(−0.05 × squared error / (2 × 0.018²)). We report weighted medians.",
      "The 90% ranges are conditional simulation ranges. Weak or extrapolated slopes can give extreme midpoints.",
    ]) +
    "<h2>02 &nbsp; What are SI, ECI, AECI and oECI?</h2>" +
    "<p>They are scales for the same idea. ECI is Epoch’s. AECI and oECI approximate the scales Anthropic and OpenAI use. Benchmark SI is ECI plus a fixed " + num(D.siOffset, 2) + ", so benchmarks and models can be read on one scale.</p>" +
    exact([
      "Benchmark SI adds the mean SI − ECI difference across the " + D.siOffsetN + " models that have both. Intervals move by the same amount. It changes the display and is not a new fit.",
      "AECI adds a sampled offset of 1.5, 2.2, 5.8 or 11 points plus 1.5 points of Gaussian noise. It keeps the original calibration even after Remote Labor Index was revised.",
      "oECI uses the mean difference (" + num(D.offset, 3) +
        ') across GPT-5, 5.5, 6 Astra, 6.2 Astra, 6.2 Sol and 6.3 Astra from OpenAI’s <a href="https://deploymentsafety.openai.com/gpt-6-2-astra-sol/evaluations-used-to-assess-high-ai-self-improvement-capabilities">6.2</a> and <a href="https://deploymentsafety.openai.com/gpt-6-3-astra/agentic-safe-completions">6.3 system cards</a>. It is uncertain beyond those models.',
      "Neither lab issued these benchmark estimates.",
      "GameFeel RE Blind Hard, SWE-Sweep, Harvey LAB-AA, Remote Labor Index and FrontierCode 2.0 use the same custom-slope approach with results from the benchmark websites.",
      "Two missing ECI midpoints use AECI minus 5.125 and are marked ≈.",
      "For duplicate releases we prefer a non-AA provider and remove mirrors. FrontierCode 2.0 uses Cognition alone, including for the recommended slot. The other rows stay in the downloads.",
    ]) +
    "<h2>03 &nbsp; How much does each benchmark count?</h2>" +
    "<p>Quality matters most: a benchmark rated 75/100 counts about half as much as one rated 100. We then lower the weight of crowded categories and publishers, so ten similar tests can’t outvote everything else.</p>" +
    '<p class="num">SI weight = (quality / 100)<sup>2.5</sup> × version factor × category factor × organization factor</p>' +
    exact([
      "<strong>Quality.</strong> Divide the rating by 100 and raise it to the power 2.5. A 75/100 benchmark starts at 0.4871, a 100/100 benchmark at 1.0.",
      "<strong>Older versions</strong> get a quarter of that weight, or 0.1218 in this example.",
      "<strong>Category factor.</strong> Add up the base weights in a category and raise the total to the power −0.25. A benchmark with two categories counts fully in both totals and uses the average of the two factors. It still enters the fit once.",
      "<strong>Organization factor.</strong> The same step again, by publisher. We group by publisher domain, by account on shared hosts and by source name for local files. Harvey and Surge are grouped by creator. Our own benchmarks count as one In-house organization.",
      "At either step, a group with 16 times the weight gets half the multiplier. After each step all weights are rescaled to keep the original total. The benchmark CSV includes both factors.",
    ]) +
    "<h2>04 &nbsp; How does a model get its score?</h2>" +
    "<p>We find the SI that comes closest to all of the model’s results at once, using the weights above. A model needs five counted results to be ranked and 20 to appear on the overview.</p>" +
    exact([
      "We minimize weighted squared errors over the model’s available results. Weights are the same for every model and benchmark curves stay fixed.",
      "We scan 0–300 and refine to 0.01 points. A best fit at the edge of that range is withheld.",
      "Rankings never fill in missing scores. The experimental Pareto tab and the effort views label their estimates.",
      "OpenAI models ending in Pro and labeled multi-agent systems, swarms and ensembles are left out of fits and rankings. Their results stay in the raw exports.",
    ], "Exact rules for models") +
    exact([
      "Recommended benchmarks and direct sources count. Every other benchmark has to pass all the checks below.",
      "A quality score strictly above 60 for the chosen source, and a percentage or zero-based bounded scale.",
      "At least eight anchors, a slope from 0.075 to below 1, and a fit error (RMSE) below 25 percentage points.",
      "A midpoint between 0 and 260, and an AECI interval narrower than 100.",
      "We leave out usage and select aggregate indices. AA-Omniscience v1.1 non-hallucination is included despite a fit error above 25 points.",
      "AA-style scores use the v5.1 composite for display only.",
    ], "Which benchmarks count") +
    exact([
      "The curve is a quadratic fitted to the mean SI of the three best models available on each release date. Each date counts once.",
      "It passes through Opus 5.6 when that model is in view.",
      "GPT-Ada is the one exception to the 20-result rule. Its preview enters on its listing date, with its marker moved slightly so both points stay visible.",
      "Earlier releases stay eligible as the window moves.",
      "The two yearly rates describe the start and end of the curve. They are not a forecast.",
    ], "The curve on the overview") +
    "<h2>05 &nbsp; What do the 90% ranges mean?</h2>" +
    "<p>We recompute each model’s SI 2,000 times with a different random mix of its benchmarks. The range covers the middle 90% of those scores. Similar benchmarks tend to move together, so the true uncertainty can be larger.</p>" +
    exact([
      "Benchmarks are drawn with replacement. Their weights and curves stay fixed, so the range is conditional on the fitted curves.",
      "Models with fewer than five results, or with a range limited by the edge of the scale, have no error bar.",
      "Benchmark ranges show weighted 5th–95th percentiles from the fit simulations. oECI keeps its translation fixed. If a source gives no interval, we show the point alone.",
    ]) +
    sizeMethodHtml() +
    methodGraphic() +
    "<h2>How stable are the scores?</h2>" +
    "<p>We removed one benchmark category at a time and refitted. <strong>70 of 91 models</strong> with at least 20 results never moved by a full SI point. The largest move was 4.25 points.</p>" +
    exact([
      "This used the 16 December 2026 snapshot. Removing a category also removes tests that share a second category. Curves and normalized weights stayed fixed.",
      "The median of each model’s largest shift was 0.69 points.",
      "Fable 5.2 scored 172.34 across 111 benchmarks. Dropping each one in turn gave 172.06 to 172.50, a largest change of 0.28 points.",
    ], "Test details") +
    "<h2>How do SI’s ranges compare?</h2>" +
    '<p>Same model, same stated coverage, each on its own index’s scale. Widths are in parentheses.</p>' +
    "<div class=\"si-compare\"><table aria-label=\"Published uncertainty intervals and SI bootstrap intervals\"><thead><tr><th>Model and coverage</th><th>Other index</th><th>Singularity Index</th></tr></thead><tbody>\n<tr><td>Fable 5.2, 90%</td><td><a href=\"https://epoch.ai/eci?tab=leaderboard\">Epoch ECI</a><br>169.46–176.52 (7.06)</td><td>171.55–173.05 (1.50)</td></tr>\n<tr><td>Opus 5.5, 95%</td><td><a href=\"https://assets.claude.com/27d60918d218125e7504bc7354c4b4626ec56b11.pdf#page=37\">Anthropic AECI</a><br>Local 173.47–176.40 (2.93)<br>Global 170.33–180.29 (9.96)</td><td>167.60–169.20 (1.60)</td></tr>\n<tr><td>GPT-6.3 Astra, 90%</td><td><a href=\"https://deploymentsafety.openai.com/gpt-6-3-astra/capabilities-on-tracked-categories\">OpenAI OECI</a><br>168.50–173.50 (5.00)</td><td>172.50–174.40 (1.90)</td></tr>\n</tbody></table></div>" +
    "<p>SI’s ranges are narrower here, but that alone doesn’t make it more accurate. Each index measures uncertainty differently.</p>" +
    exact([
      "SI varies which benchmarks contribute and keeps their curves fixed. Related tests can move together and make its intervals too narrow.",
      "Epoch reports Bayesian credible intervals. Anthropic separates local and global uncertainty. OpenAI resamples task groups.",
    ], "Why they differ") +
    "<h2>Can SI keep up with fast progress?</h2>" +
    "<p>Yes, as long as harder tests exist. When a model gets close to 100% on one test, harder ones still separate it from its peers. Fable 5.2 scored at least 90% on 12 benchmarks and below 50% on 47.</p>" +
    exact([
      "The average SI of the top three eligible models rose 8.14 points in the six months to 16 June 2026 and 11.89 points in the next six months.",
      "This applies the December scores to past release dates. It doesn’t measure how quickly other indices update.",
    ], "Measured pace") +
    "<h2>What SI can’t tell you</h2>" +
    "<p>SI describes published results. It is not an independent check of them. Related benchmark versions can overlap, models that are tested more often have more chances at a best score, and anchor models help calibrate the benchmarks that score them.</p>" +
    '<h2>Data downloads</h2><p>Most data comes from <a href="https://mypriors.com/api/snapshot">Mypriors</a> and individual benchmark websites. Each benchmark links to its original source when available. Individual anchor estimates for unreleased research checkpoints are omitted from public downloads.</p>' +
    exact([
      'LatchBio results come from <a href="https://benchmarks.bio/results/">benchmarks.bio</a>. V0 and V1 are separate releases, each provisionally rated 75/100. Access-specific LSVP runs stay in the raw files only.',
      'WOKBench v0.1 results come from <a href="https://github.com/kodasdream/wokbench">its public repository</a>. Its owner rating is 61/100 because the benchmark is still early in development.',
      'Includes modified data from <a href="https://epoch.ai/benchmarks">Epoch AI, Capabilities &amp; benchmarking</a> under <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.',
    ], "Source notes") +
    '<div class="actions">' +
    [
      "models.csv",
      "benchmarks.csv",
      "sources.csv",
      "scores.csv",
      "observations.csv",
      "raw.zip",
      "index.json",
    ]
      .map(
        (f) => {
          const name = downloadName(f);
          return '<a download="' + name + '" class="button" href="data/' + f + '">↓ ' + name + "</a>";
        },
      )
      .join("") +
    "</div></article>";
}
function dossierLayout(leaders) {
  const header = $(".intro"),
    ranks = $(".board");
  // Move the leaderboard beside the masthead so the trend chart gets the full row.
  const hero = document.createElement("div");
  hero.className = "dossier-hero";
  header.before(hero);
  hero.append(header, ranks);
  header.classList.remove("row");
  if (leaders.length > 1) {
    const sub = ranks.querySelector(".row small");
    if (sub)
      sub.textContent =
        "20+ benchmarks · " +
        num(leaders[0].si - leaders[1].si, 2) +
        " SI lead";
  }
}
function compare(left, right) {
  const a = map.get(left),
    b = map.get(right);
  const eligible = M.filter((m) => m.si != null && m.id !== left);
  const rows = B.filter(
    (t) =>
      t.included &&
      D.scores[t.id]?.[left] != null &&
      D.scores[t.id]?.[right] != null,
  );
  const gap = (t) => 100 * (D.scores[t.id][left] - D.scores[t.id][right]);
  rows.sort((a, b) => Math.abs(gap(b)) - Math.abs(gap(a)));
  modal.innerHTML =
    '<div class="dialogScroll"><div class="pad"><div class="row"><h2>Compare models</h2><button class="close" aria-label="Close">×</button></div><div class="tools">' +
    logo(a) +
    ' vs <select aria-label="Comparison model" id="other">' +
    eligible
      .map(
        (m) =>
          '<option value="' +
          m.id +
          '" ' +
          (m === b ? "selected" : "") +
          ">" +
          esc(m.name) +
          "</option>",
      )
      .join("") +
    "</select></div>" +
    stats([
      [num(a.si, 2), esc(a.name) + " SI"],
      [num(b.si, 2), esc(b.name) + " SI"],
      [rows.length, "Shared fits"],
    ]) +
    "<p>SI uses each model’s full coverage. The table compares normalized scores on shared tests, ordered by largest absolute gap.</p></div>" +
    pairedView([a, b], "si", "compare") +
    (rows.length
      ? '<div class="scroll"><table><thead><tr><th>Benchmark</th><th>' +
        esc(a.name) +
        "</th><th>" +
        esc(b.name) +
        "</th><th>Gap (pp)</th></tr></thead><tbody>" +
        rows
          .map(
            (t) =>
              '<tr tabindex="0" data-id="' +
              t.id +
              '"><td>' +
              identity(t) +
              "</td><td>" +
              num(100 * D.scores[t.id][left], scoreDigits(t.id)) +
              "%</td><td>" +
              num(100 * D.scores[t.id][right], scoreDigits(t.id)) +
              "%</td><td>" +
              sign(gap(t)) +
              "</td></tr>",
          )
          .join("") +
        "</tbody></table></div>"
      : '<div class="empty">No shared results.</div>') +
    "</div>";
  $("#other").onchange = (e) => compare(left, e.target.value);
  modal.querySelector(".close").onclick = () => modal.close();
  modal.querySelector(".dialogScroll").scrollTop = 0;
}
