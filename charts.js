const chartKeys = {
  si: "SI",
  aeci: "AECI",
  eci: "ECI",
  oeci: "oECI",
};
function bounds(row, k) {
  return k === "aeci" ? [row.lo, row.hi] : [row[k + "Lo"], row[k + "Hi"]];
}
function slopeText(r) {
  return num(r.slope, 3) + (r.floorApplied ? "*" : "");
}
function ciText(row, k) {
  const [lo, hi] = bounds(row, k);
  return lo == null ? "CI unavailable" : num(lo, 2) + " – " + num(hi, 2);
}
function iconFile(row) {
  const host = row.url ? new URL(row.url, location.origin).hostname : "";
  const file = row.lab ? ICONS.labs[row.lab] : ICONS.benchmarks?.[row.id] || ICONS.sites[host];
  return file || "";
}
// Logos that only work as a full-color tile. Charts put them on a white inner disc instead of whitening them.
const tileIcons = new Set(["deepgram.svg", "joy-ai.svg", "lm-provers.png", "nanbeige.png", "microsoft.svg", "cohere.svg", "reson8.svg", "xiaomi.svg", "naver.svg", "sarvam.png", "opengvlab.png", "moonshot.svg"]);
function icon(row) {
  const host = row.url ? new URL(row.url, location.origin).hostname : "";
  const file = iconFile(row);
  if (!file)
    return '<span class="asset fallback" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 15v-4m6 4V4m6 11V8"/></svg></span>';
  return (
    '<span class="asset ' +
    (row.lab ? "lab" : "publisher") +
    '" title="' +
    esc(row.lab || row.source || host) +
    '"><img alt="" src="icons/' +
    esc(file) +
    '"></span>'
  );
}
// Lab ids are lowercase slugs. Show the names people know.
const LAB_LABELS = {openai:"OpenAI",deepseek:"DeepSeek",xai:"xAI",nvidia:"NVIDIA",bytedance:"ByteDance",minimax:"MiniMax",moonshot:"Moonshot AI",stepfun:"StepFun",ifm:"IFM","lg-ai-research":"LG AI Research",ibm:"IBM","agnes-ai":"Agnes AI",servicenow:"ServiceNow","liquid-ai":"Liquid AI",openbmb:"OpenBMB","nex-agi":"Nex AGI","sk-telecom":"SK Telecom",tii:"TII",ai9stars:"AI9Stars","joy-ai":"JoyAI",mbzuai:"MBZUAI","lm-provers":"LM Provers",ai21:"AI21",mistral:"Mistral AI",zhipu:"Zhipu AI",subquadratic:"Subquadratic"};
const labName = (id) =>
  LAB_LABELS[id] || String(id ?? "").split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
function identity(r, sub = "") {
  if (r.status) sub = [sub, r.status].filter(Boolean).join(" · ");
  const cats = !r.lab && r.categories;
  return (
    '<span class="person">' +
    icon(r) +
    '<span class="itemName">' +
    esc(r.name) +
    (sub ? "<small" + (cats ? ' class="cats"' : "") + ">" + esc(sub) + "</small>" : "") +
    "</span></span>"
  );
}
// One observation per distinct eligible release day, including same-day ties.
function topThreeSeries(pts, start) {
  const all = pts.slice().sort((a, b) => a.date.localeCompare(b.date));
  let leaders = [],
    observations = [];
  for (let i = 0; i < all.length; i++) {
    const m = all[i];
    leaders.push(m);
    leaders.sort(by("si"));
    leaders.length = Math.min(3, leaders.length);
    if (
      all[i + 1]?.date === m.date ||
      leaders.length < 3 ||
      Date.parse(m.date) < start
    )
      continue;
    observations.push({
      date: m.date,
      si: leaders.reduce((v, r) => v + r.si, 0) / 3,
      leaders: leaders.slice(),
    });
  }
  return observations;
}
function quadratic(series, time, anchor) {
  // Constrained least squares in elapsed time from the anchor.
  if (anchor && series.length >= 2) {
    const t0 = time(anchor);
    let xx=0, xxx=0, xxxx=0, xy=0, xxy=0;
    for (const row of series) {
      const x=time(row)-t0, y=row.si-anchor.si;
      xx+=x*x; xxx+=x**3; xxxx+=x**4; xy+=x*y; xxy+=x*x*y;
    }
    if (!xx) return null;
    const det=xx*xxxx-xxx*xxx;
    const a=det>1e-12*xx*xxxx ? (xx*xxy-xxx*xy)/det : 0;
    const b=(xy-a*xxx)/xx;
    return {fit:t=>anchor.si+(t-t0)*(b+a*(t-t0)),rate:t=>b+2*a*(t-t0)};
  }
  if (series.length < 2) return null;
  const avg = (f) => series.reduce((s, m) => s + f(m), 0) / series.length;
  const cx = avg(time),
    cy = avg((m) => m.si),
    u = (m) => time(m) - cx;
  const v = avg((m) => u(m) ** 2),
    third = avg((m) => u(m) ** 3),
    fourth = avg((m) => u(m) ** 4) - v * v;
  const xy = avg((m) => u(m) * (m.si - cy)),
    xxy = avg((m) => u(m) ** 2 * (m.si - cy));
  const det = v * fourth - third ** 2;
  const a = series.length > 2 && det > 1e-16 ? (v * xxy - third * xy) / det : 0;
  const b = (xy - a * third) / v;
  return {
    fit: (t) => cy + b * (t - cx) + a * ((t - cx) ** 2 - v),
    rate: (t) => b + 2 * a * (t - cx),
  };
}
function plotTrend() {
  const el = $("#plot");
  if (!el) return;
  const w = el.clientWidth,
    h = el.clientHeight,
    end = Date.parse(D.date),
    day = 86400000;
  const pts = M.map(m => m.id==="gpt-ada" && !m.date
    ? {...m,date:m.addedAt?.slice(0,10),previewPoint:true} : m).filter(
    (m) => (m.n >= 20 || m.previewPoint) && m.si != null && m.date && Date.parse(m.date) <= end,
  );
  const start = range
    ? end - range * 30.44 * day
    : Math.min(...pts.map((m) => Date.parse(m.date)));
  const visible = pts.filter((m) => Date.parse(m.date) >= start).sort(by("si"));
  if (!visible.length) {
    el.innerHTML = txt(40, 40, "No dated models in this range");
    return;
  }
  const years = (end - start) / day / 365.25;
  const time = (m) => (Date.parse(m.date) - start) / (end - start);
  const series = topThreeSeries(pts, start);
  const anchor = visible.find(m=>m.id==="claude-opus-5.6");
  const trend = quadratic(series, time, anchor);
  $("#trendCaption").textContent = "Top three · 20+ results" +
    (anchor ? " · Fit through Opus 5.6" : "") +
    (visible.some(m=>m.previewPoint) ? " · GPT-Ada preview included on listing date" : "");
  const t0 = series.length ? time(series[0]) : 0,
    t1 = series.length ? time(series.at(-1)) : 1;
  const samples = trend
    ? Array.from({ length: 121 }, (_, i) => t0 + ((t1 - t0) * i) / 120)
    : [];
  const fitted = samples.map((t) => trend.fit(t));
  const min = Math.min(...fitted, ...visible.map((m) => m.siLo ?? m.si));
  const max = Math.max(...fitted, ...visible.map((m) => m.siHi ?? m.si));
  const step =
    [2, 5, 10, 15, 20, 25, 30, 50, 100].find((s) => (max - min) / s <= 6) ||
    100;
  const low = Math.floor((min - 1) / step) * step,
    high = Math.ceil((max + 1) / step) * step;
  const x = (t) => 40 + (w - 60) * t,
    y = (v) => 16 + ((h - 52) * (high - v)) / (high - low);
  const pointX=m=>x(time(m))-(m.previewPoint && anchor?.date===m.date ? 13 : 0);
  let g = "";
  for (let v = high; v >= low; v -= step)
    g += line(x(0), y(v), x(1), y(v)) + txt(30, y(v) + 4, v, "end");
  const ticks = w < 450 ? 3 : Math.min(10, Math.floor(w / 100));
  for (let i = 0; i <= ticks; i++) {
    const t = i / ticks,
      month = new Date(start + t * (end - start)).toLocaleDateString("en-US", {
        month: "short",
        year: "2-digit",
        timeZone: "UTC",
      });
    g += txt(
      x(t),
      h - 9,
      month,
      i === 0 ? "start" : i === ticks ? "end" : "middle",
    );
  }
  for (const m of visible) {
    if (m.siLo == null) continue;
    const u = pointX(m),
      a = y(m.siLo),
      b = y(m.siHi);
    g +=
      '<path class="whisker" d="M' +
      u +
      " " +
      a +
      "V" +
      b +
      " M" +
      (u - 3) +
      " " +
      a +
      "h6 M" +
      (u - 3) +
      " " +
      b +
      'h6"/>';
  }
  if (trend)
    g +=
      '<path class="regression" fill="none" d="' +
      samples
        .map((t, i) => (i ? "L" : "M") + x(t) + " " + y(trend.fit(t)))
        .join(" ") +
      '"/>';
  // Models that beat every earlier ranked model on their release date carry their lab's logo.
  const records = new Set();
  let peak = -Infinity;
  const released = M.filter((m) => m.ranked && m.si != null && m.date && Date.parse(m.date) <= end).sort((a, b) => a.date.localeCompare(b.date) || b.si - a.si);
  for (const m of released) if (m.si > peak) { peak = m.si; records.add(m.id); }
  const small = w < 470, R = small ? 7.5 : 10;
  const dots = visible.filter((m) => !records.has(m.id) && !m.previewPoint).reverse();
  const marks = visible.filter((m) => records.has(m.id) || m.previewPoint).sort((a, b) => !!b.previewPoint - !!a.previewPoint || a.si - b.si);
  for (const m of dots)
    g += '<circle class="point ' + (m.open == null ? "unk" : m.open ? "openw" : "shut") + '" data-id="' + esc(m.id) +
      '" cx="' + pointX(m) + '" cy="' + y(m.si) + '" r="' + (small ? 3.2 : 4.3) + '"/>';
  // Names go beside their logo, released models first, newest first, and are left out where they would overlap.
  const taken = marks.map((m) => [pointX(m) - R, y(m.si) - R, pointX(m) + R, y(m.si) + R]);
  for (const m of dots) taken.push([pointX(m) - 4, y(m.si) - 4, pointX(m) + 4, y(m.si) + 4]);
  let names = "";
  for (const m of marks.slice().sort((a, b) => !!a.previewPoint - !!b.previewPoint || b.date.localeCompare(a.date) || b.si - a.si)) {
    const cx = pointX(m), cy = y(m.si), width = m.name.length * 6.9 + 4;
    const spots = [[cx - width / 2, cy - R - 7], [cx - R - 5 - width, cy + 4], [cx - R - width + 14, cy - R - 7], [cx + R + 5, cy + 4]];
    const spot = spots.find(([a, base]) => {
      const box = [a, base - 12, a + width, base + 4];
      return a > 34 && a + width < w - 4 && base > 12 && !taken.some((t) => box[0] < t[2] + 2 && box[2] > t[0] - 2 && box[1] < t[3] && box[3] > t[1]);
    });
    if (!spot) continue;
    taken.push([spot[0], spot[1] - 12, spot[0] + width, spot[1] + 4]);
    names += '<text class="recName" x="' + (spot[0] + width / 2) + '" y="' + spot[1] + '" text-anchor="middle">' + esc(m.name) + "</text>";
  }
  for (const m of marks) {
    const cx = pointX(m), cy = y(m.si), file = iconFile(m), tile = tileIcons.has(file);
    const size = tile ? 2 * (R - 3) : R * 1.25;
    if (cx !== x(time(m))) g += line(cx, cy, x(time(m)), cy);
    // Same look as the Pareto chart: white logo on a disc in the lab's color.
    g += '<g class="point" data-id="' + esc(m.id) + '" transform="translate(' + cx.toFixed(2) + " " + cy.toFixed(2) + ')"><circle r="' + R + '" style="fill:' + barColor(m) + '"/>' +
      (!file || tile ? '<circle class="inner" r="' + (file ? R - 3 : 3) + '"/>' : "") +
      (file ? '<image href="icons/' + esc(file) + '" x="' + -size / 2 + '" y="' + -size / 2 + '" width="' + size + '" height="' + size + '"' + (tile ? ' clip-path="url(#ov-clip)"' : ' filter="url(#ov-white)"') + "/>" : "") + "</g>";
  }
  g = '<defs><clipPath id="ov-clip"><circle r="' + (R - 3) + '"/></clipPath><filter id="ov-white" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 1 0"/></filter></defs>' + g;
  g += names;
  $("#unknownKey").hidden = !dots.some((m) => m.open == null);
  el.innerHTML = g;
  $("#trendRate").textContent = trend
    ? "Top 3 · " +
      sign(trend.rate(t0) / years) +
      " → " +
      sign(trend.rate(t1) / years) +
      " SI/year"
    : "Trend unavailable";
  $("#trendRate").title =
    "Fitted growth rate at the first and last eligible release dates in view";
  el.setAttribute(
    "aria-label",
    "SI by release date for " +
      visible.length +
      " models. Quadratic trend of the top three available models " +
      $("#trendRate").textContent +
      ". Error bars show 90% confidence intervals.",
  );
}
function switcher(id) {
  return (
    '<div class="segments viewSwitch" id="' +
    id +
    '"><button class="on" aria-pressed="true"><svg viewBox="0 0 16 16"><path d="M2 3h12M2 8h12M2 13h12"/></svg>Table</button><button data-bars aria-pressed="false"><svg viewBox="0 0 16 16"><path d="M3 14V8 M8 14V2 M13 14V5"/></svg>Bars</button><button aria-pressed="false"><svg viewBox="0 0 16 16"><path d="M2 4H12 M5 8H14 M2 12H9"/></svg>Intervals</button></div>'
  );
}
function bindSwitch(id, fn) {
  const box = document.getElementById(id);
  box.onclick = (e) => {
    const button = e.target.closest("button");
    if (!button) return;
    for (const item of box.children) {
      item.classList.toggle("on", item === button);
      item.setAttribute("aria-pressed", String(item === button));
    }
    fn(
      button === box.firstElementChild
        ? false
        : button.hasAttribute("data-bars")
          ? "bars"
          : "chart",
    );
  };
}
function forest(rows, key, selectId = "") {
  const scored = rows.filter((r) => r[key] != null);
  const options = rows[0]?.lab
    ? chartKeys.core
      ? ["si", "core"]
      : ["si"]
    : ["si", "aeci", "eci", "oeci"];
  const choose = selectId && options.length > 1
    ? '<select id="' +
      selectId +
      '" aria-label="Chart metric">' +
      options
        .map(
          (k) =>
            '<option value="' +
            k +
            '" ' +
            (key === k ? "selected" : "") +
            ">" +
            chartKeys[k] +
            "</option>",
        )
        .join("") +
      "</select>"
    : "";
  const title =
    '<div class="row plotTitle"><div><h3>' +
    chartKeys[key] +
    " estimates</h3><small>Dots show estimates. Bars show 90% " +
    (rows[0]?.lab
      ? "bootstrap CIs"
      : "simulation intervals") +
    ".</small></div>" +
    choose +
    "</div>";
  if (!scored.length)
    return (
      title +
      '<div class="empty">No ' +
      chartKeys[key] +
      " estimates on this page.</div>"
    );
  const all = scored
    .flatMap((r) => [r[key], ...bounds(r, key)])
    .filter(Number.isFinite);
  const min = Math.min(...all),
    max = Math.max(...all);
  const step =
    [0.5, 1, 2, 5, 10, 20, 25, 50, 100, 200, 500].find(
      (v) => v * 5 >= max - min,
    ) || Math.ceil((max - min) / 5);
  const low = Math.floor(min / step) * step - step * 0.25,
    high = Math.ceil(max / step) * step + step * 0.25;
  const pos = (v) => (100 * (v - low)) / (high - low);
  const axis = Array.from(
    { length: 5 },
    (_, i) =>
      '<small style="left:' +
      i * 25 +
      '%">' +
      num(low + ((high - low) * i) / 4, 1) +
      "</small>",
  ).join("");
  const body = rows
    .map((r) => {
      const [lo, hi] = bounds(r, key),
        estimate = r[key];
      const bar =
        lo == null
          ? ""
          : '<i class="interval" style="left:' +
            pos(lo) +
            "%;width:" +
            (pos(hi) - pos(lo)) +
            '%"></i>';
      return (
        '<button class="estimate" data-id="' +
        esc(r.id) +
        '">' +
        identity(r) +
        '<span class="rail">' +
        bar +
        (estimate == null
          ? ""
          : '<i class="pin" style="left:' + pos(estimate) + '%"></i>') +
        '</span><span class="reading"><b>' +
        num(estimate, 2) +
        "</b><small>" +
        (estimate == null ? "No estimate" : ciText(r, key)) +
        "</small></span></button>"
      );
    })
    .join("");
  return (
    '<div class="forest">' +
    title +
    '<div class="estimate axis"><span>' +
    (rows[0].lab ? "Model" : "Benchmark") +
    "</span><div>" +
    axis +
    "</div><span>Estimate · 90%</span></div>" +
    body +
    "</div>"
  );
}
function methodGraphic() {
  return (
    '<div class="methodFigure"><div class="eyebrow">Weighted SI · example</div>' +
    pairedView(
      M.filter((m) => m.ranked && m.n >= 20).slice(0, 5),
      "si",
      "method",
    ) +
    "</div>"
  );
}
