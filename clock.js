// Clock tab: the top model's score plus the growth since its release, taken from the average of nine fits to
// record-setting Claude and OpenAI models. A fit above 400 counts as 400. Fits come from data/clock.json (clock.py).
const CLOCK_COLORS = {
  Hyperbolic: "#008a17", Exponential: "#00b894", Quadratic: "#f47230", "Power law": "#6a4ce2", Gompertz: "#ee7fac",
  "Linear, last 6 months": "#8a5a2b", "Linear, last 12 months": "#ec4647", Linear: "#257de0", Logistic: "#f2a600",
};
const CLOCK_LEVELS = [
  [150, "Useful coder"], [160, "Autonomous coding agent"], [165, "Can reverse engineer almost any binary"],
  [170, "Solved most open math problems"], [174, "Generally considered AGI"], [177, "Photorealistic 3D environments"],
  [180, "Vastly superior to human consensus at forecasting"], [190, "Hardest coding benchmarks end"],
  [193, "Hardest internal Anthropic benchmark"], [195, "Hardest biosecurity benchmarks end"],
  [199.25, "GameFeel RE Blind Hard"], [209.28, "GameFeel RE Blind Extra Hard"],
  [220, "Over 1 billion times more efficient than the smartest human"],
];
const CLOCK_LABS = { anthropic: ["Anthropic", "#d97757"], openai: ["OpenAI", "#10a37f"] };
const CLOCK_DAY = 864e5, CLOCK_END = Date.UTC(2031, 0, 1);
let clockData, clockTo = 2030, clockOpenTo = 2028, clockGapIn = "months";
const clockYear = (ms) => {
  const y = new Date(ms).getUTCFullYear(), a = Date.UTC(y, 0, 1);
  return y + (ms - a) / (Date.UTC(y + 1, 0, 1) - a);
};
const clockMonth = (ms) => new Date(ms).toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });
function clockFit(name, year, set = clockData) {
  const p = set.fits[name].p, u = year - set.x0, e = Math.exp;
  if (name === "Exponential") return p[0] + p[1] * e(p[2] * u);
  if (name === "Logistic") return p[0] + (p[1] - p[0]) / (1 + e(-p[2] * (u - p[3])));
  if (name === "Gompertz") return p[0] + (p[1] - p[0]) * e(-e(-p[2] * (u - p[3])));
  if (name === "Hyperbolic") return u < p[2] ? p[0] + p[1] / (p[2] - u) : Infinity;
  if (name === "Power law") return p[0] + p[1] * Math.max(0, u) ** p[2];
  return p.reduce((s, c) => s * u + c, 0);
}
const clockMean = (ms, set = clockData) => {
  const y = clockYear(ms), all = Object.keys(CLOCK_COLORS).map((k) => Math.min(400, clockFit(k, y, set)));
  return all.reduce((a, b) => a + b, 0) / all.length;
};
const clockLoad = async () => (clockData ||= await fetch("data/clock.json", { cache: "no-cache" }).then((r) => r.json()));
// The Clock on past dates, for the Overview chart. The two short fits only count inside the months they were fitted to.
function clockPast() {
  const best = M.filter((m) => m.ranked && m.n >= 20 && m.date).sort(by("si"))[0], base = best.si - clockMean(Date.parse(best.date));
  const last = clockYear(Date.parse(clockData.models.at(-1).date));
  return (ms) => {
    const y = clockYear(ms);
    // They come in over two months, so the line has no step where they join.
    const weight = (k) => { const since = k.includes("6 months") ? 0.5 : k.includes("12 months") ? 1 : 0; return since ? Math.max(0, Math.min(1, (y - last + since) * 6)) : 1; };
    let sum = 0, total = 0;
    for (const k of Object.keys(CLOCK_COLORS)) { const w = weight(k); sum += w * Math.min(400, clockFit(k, y)); total += w; }
    return base + sum / total;
  };
}
// First day on which f(ms) reaches a level, or null when that is after 2030.
function clockReach(f, level, from) {
  for (let t = from; t < CLOCK_END; t += CLOCK_DAY) if (f(t) >= level) return t;
  return null;
}
// The exact millisecond at which the clock reaches a level.
function clockMoment(f, level, from) {
  let hi = clockReach(f, level, from), lo = hi - CLOCK_DAY;
  if (hi === null || hi === from) return hi;
  while (hi - lo > 1) { const mid = Math.floor((lo + hi) / 2); if (f(mid) >= level) hi = mid; else lo = mid; }
  return hi;
}
// Years of 365.25 days. The tenth decimal is about 3 milliseconds.
const clockYears = (ms) => (Math.max(0, ms) / (365.25 * CLOCK_DAY)).toFixed(10);
function clockLeft(ms) {
  const c = Math.max(0, Math.floor(ms / 10)), two = (n) => String(n).padStart(2, "0"), s = Math.floor(c / 100);
  return [[Math.floor(s / 86400), "days"], [two(Math.floor(s / 3600) % 24), "hours"], [two(Math.floor(s / 60) % 60), "minutes"], [two(s % 60) + "." + two(c % 100), "seconds"]];
}
async function clockPage() {
  document.title = "Clock | Singularity Index";
  if (!clockData) {
    app.textContent = "Loading clock…";
    try {
      await clockLoad();
    } catch (e) {
      if (route === "clock") app.textContent = "Cannot load the clock data. " + e;
      return;
    }
    if (route !== "clock") return;
  }
  const best = M.filter((m) => m.ranked && m.n >= 20 && m.date).sort(by("si"))[0];
  const base = best.si - clockMean(Date.parse(best.date));
  const estimate = (ms) => Math.max(best.si, base + clockMean(ms));
  const now = Date.now(), value = estimate(now), day = estimate(now + CLOCK_DAY) - value;
  const goal = clockMoment(estimate, 220, now);
  const names = Object.keys(CLOCK_COLORS), recs = clockData.models;
  const key = (c) => `<i class="clock-key" style="background:${c}"></i>`;
  const score = (v) => (v === Infinity ? "No limit" : Math.round(v).toLocaleString("en-US"));
  const levels = CLOCK_LEVELS.map(([v, label]) => {
    const hit = recs.find((m) => m.si >= v);
    const when = hit ? null : clockReach(estimate, v, now);
    const cell = hit ? `${esc(hit.name)}, ${date(hit.date)}` : when ? `${clockMonth(when)} <small>in ${Math.ceil((when - now) / CLOCK_DAY).toLocaleString("en-US")} days</small>` : "After 2030";
    return `<tr class="${hit ? "" : "next"}"><td>${Math.round(v)}</td><td>${esc(label)}</td><td>${cell}</td></tr>`;
  }).join("");
  const last = {};
  const models = recs.map((m) => {
    const p = last[m.lab];
    last[m.lab] = m;
    return `<tr><td><a href="#models/${esc(m.id)}">${esc(m.name)}</a></td><td>${CLOCK_LABS[m.lab][0]}</td><td>${date(m.date)}</td><td>${m.si.toFixed(2)}</td><td>${p ? "+" + (m.si - p.si).toFixed(2) : ""}</td><td>${p ? Math.round((Date.parse(m.date) - Date.parse(p.date)) / CLOCK_DAY) : ""}</td></tr>`;
  }).reverse().join("");
  const first = Date.parse(recs[0].date);
  app.innerHTML = `<section class="clock"><h1>Estimated frontier SI right now</h1>
    <div class="clock-value" role="img" aria-label="${value.toFixed(2)} SI"></div>
    <p>The top model’s score plus the growth since its release, averaged from nine fits.</p>
    ${goal ? `<div class="clock-goal"><h2>Years left until SI 220</h2><div class="clock-years" role="timer" aria-live="off">${clockYears(goal - now)}</div><div class="clock-left">${clockLeft(goal - now).map(([v, l]) => `<div><b>${v}</b><small>${l}</small></div>`).join("")}</div>
    <small>${date(new Date(goal).toISOString().slice(0, 10))}, if the average of the fits holds. At 220: over 1 billion times more efficient than the smartest human.</small></div>` : ""}
    ${stats([
      [best.si.toFixed(2), esc(best.name)],
      ["+" + (value - best.si).toFixed(2), "Since " + date(best.date)],
      ["+" + day.toFixed(3), "SI per day"],
      [estimate(Date.UTC(2028, 0, 1) - 1).toFixed(0), "End of 2027"],
    ])}</section>
    <section class="panel clock-panel"><div class="row"><div><h2>The nine fits</h2><small>${recs.length} Claude and OpenAI models that beat their own lab’s previous best since 2025</small></div>
      <div class="segments">${[2027, 2028, 2030].map((y) => `<button data-to="${y}" class="${clockTo === y ? "on" : ""}">To ${y}</button>`).join("")}</div></div>
      <div class="clock-chart"></div>
      <div class="legend clock-legend"><span>${key("var(--ink)")}Clock</span>${names.map((k) => `<span>${key(CLOCK_COLORS[k])}${k}</span>`).join("")}</div></section>
    <div class="clock-grid">
      <section class="panel clock-panel"><div class="row"><div><h2>Where each fit goes</h2><small>Month each curve passes a level</small></div></div>
        <div class="news-table"><table><thead><tr><th>Fit</th><th>200</th><th>220</th><th>Dec 2030</th><th>Backtest error</th></tr></thead><tbody>
        ${names.map((k) => { const f = (t) => clockFit(k, clockYear(t)), r = (v) => { const t = clockReach(f, v, first); return t ? clockMonth(t) : "After 2030"; };
          return `<tr><td>${key(CLOCK_COLORS[k])}${k}</td><td>${r(200)}</td><td>${r(220)}</td><td>${score(f(CLOCK_END - CLOCK_DAY))}</td><td>${clockData.fits[k].back.toFixed(1)}</td></tr>`; }).join("")}
        </tbody></table></div>
        <p class="clock-note">Backtest: each curve refitted on models from before ${clockMonth(Date.parse(clockData.cut))}, then its typical miss on the later ones, in SI. Lower is better.</p></section>
      <section class="panel clock-panel"><div class="row"><div><h2>Capability levels</h2><small>Model that got there first, or when the clock will</small></div></div>
        <div class="news-table clock-levels"><table><thead><tr><th>SI</th><th>Level</th><th>Reached</th></tr></thead><tbody>${levels}</tbody></table></div>
        <p class="clock-note">What each level means is our own judgement.</p></section>
    </div>
    ${clockData.open ? clockOpenHtml(estimate, now) : ""}
    <section class="panel clock-panel"><div class="row"><div><h2>Models behind the fits</h2><small>Newest first. Gain and gap are measured from the same lab’s previous record.</small></div></div>
      <div class="news-table"><table><thead><tr><th>Model</th><th>Lab</th><th>Released</th><th>SI</th><th>Gain</th><th>Gap, days</th></tr></thead><tbody>${models}</tbody></table></div>
      <p class="clock-note">Everything after today is extrapolation. In the average, a fit above 400 SI counts as 400, so the clock line bends where a fit reaches that cap. <a href="#news/si-to-2030">Read the forecast post</a></p></section>`;
  const chart = app.querySelector(".clock-chart");
  const draw = () => clockChart(chart, estimate, now);
  app.querySelectorAll("[data-to]").forEach((b) => (b.onclick = () => {
    clockTo = +b.dataset.to;
    app.querySelectorAll("[data-to]").forEach((x) => x.classList.toggle("on", x === b));
    draw();
  }));
  const drawOpen = clockData.open ? clockOpenBind(estimate, now) : () => {};
  let width = 0;
  const watch = new ResizeObserver(() => {
    if (!chart.isConnected) return watch.disconnect();
    if (chart.clientWidth !== width) { width = chart.clientWidth; draw(); drawOpen(); }
  });
  watch.observe(chart);
  const box = app.querySelector(".clock-value"), calm = matchMedia("(prefers-reduced-motion: reduce)");
  const years = app.querySelector(".clock-years"), left = [...app.querySelectorAll(".clock-left b")];
  const behind = app.querySelector(".clock-behind"), open = behind && clockOpenModel();
  let shown = 0;
  (function tick(t = 0) {
    if (!box.isConnected) return;
    if (!shown || !calm.matches || t - shown > 1000) {
      const t0 = Date.now();
      box.textContent = estimate(t0).toFixed(8);
      if (years) years.textContent = clockYears(goal - t0);
      if (behind) behind.textContent = clockBehind(open, t0);
      if (left.length) clockLeft(goal - t0).forEach(([v], i) => { if (left[i].textContent !== String(v)) left[i].textContent = v; });
      shown = t || 1;
    }
    requestAnimationFrame(tick);
  })();
}
function clockChart(root, estimate, now) {
  const W = root.clientWidth, small = W < 640, H = small ? 400 : 620, L = 38, R = W - (small ? 8 : 178), T = 14, B = H - 30;
  const top = { 2027: 220, 2028: 260, 2030: 300 }[clockTo], low = 140, a = 2025.15, z = clockTo + 1;
  const X = (y) => L + ((y - a) / (z - a)) * (R - L), Y = (v) => B - ((v - low) / (top - low)) * (B - T);
  const names = Object.keys(CLOCK_COLORS), today = clockYear(now), ms = (y) => { const f = Math.floor(y), s = Date.UTC(f, 0, 1); return s + (y - f) * (Date.UTC(f + 1, 0, 1) - s); };
  const f = (k, y) => (k === "Clock" ? estimate(ms(y)) : clockFit(k, y)), stroke = (k) => CLOCK_COLORS[k] || "var(--ink)";
  const from = (k) => (k === "Clock" ? today : k.includes("6 months") ? Math.max(clockData.x0, lastX - 0.5) : k.includes("12 months") ? Math.max(clockData.x0, lastX - 1) : clockData.x0);
  const lastX = clockYear(Date.parse(clockData.models.at(-1).date));
  const line = (k) => {
    let d = "";
    for (let i = 0, s = from(k); i <= 400; i++) {
      const y = s + ((z - s) * i) / 400, v = f(k, y);
      if (v > top + 40) { d += `L${X(y).toFixed(1)} ${T - 40}`; break; }
      d += `${i ? "L" : "M"}${X(y).toFixed(1)} ${Y(v).toFixed(1)}`;
    }
    return `<path d="${d}" fill="none" stroke="${stroke(k)}" stroke-width="${k === "Clock" ? 2.6 : 1.7}" stroke-linejoin="round"/>`;
  };
  let s = `<rect x="${X(today)}" y="${T}" width="${R - X(today)}" height="${B - T}" fill="var(--ink)" opacity=".035"/>`;
  for (let v = low; v <= top; v += 20) s += `<text class="ax" x="${L - 8}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`;
  for (let y = 2025; y < z; y++) {
    if (y > a) s += `<line x1="${X(y)}" x2="${X(y)}" y1="${B}" y2="${B + 5}" stroke="var(--ink-3)"/>`;
    s += `<text class="ax" x="${(X(Math.max(y, a)) + X(y + 1)) / 2}" y="${B + 21}" text-anchor="middle">${y}</text>`;
  }
  for (const [v, label] of [[180, "Vastly superior forecasts"], [190, "Hardest coding benchmarks end"], [199.25, "GameFeel RE Blind Hard"], [209.28, "GameFeel RE Blind Extra Hard"], [220, "1 billion times more efficient"]]) {
    if (v >= top) continue;
    s += `<line x1="${L}" x2="${R}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--ink-3)" stroke-dasharray="5 5" opacity=".6"/>`;
    if (!small && Y(v) - T > 16) s += `<text class="lv" x="${L + 6}" y="${Y(v) - 5}">${Math.round(v)} ${label}</text>`;
  }
  s += `<line x1="${L}" x2="${R}" y1="${B}" y2="${B}" stroke="var(--ink-3)"/><line x1="${X(today)}" x2="${X(today)}" y1="${T}" y2="${B}" stroke="var(--ink-2)" stroke-dasharray="2 5"/><text class="ax" x="${X(today) + 7}" y="${B - 10}">Today</text>`;
  s += `<g clip-path="url(#clockClip)">${names.map(line).join("")}${line("Clock")}</g>`;
  s += clockData.models.map((m) => `<circle cx="${X(clockYear(Date.parse(m.date)))}" cy="${Y(m.si)}" r="${small ? 4 : 5.5}" fill="${CLOCK_LABS[m.lab][1]}" stroke="#fff" stroke-width="1.5"/>`).join("");
  if (!small) {
    // names sit at the right edge; curves that leave through the top are named there in the order they leave
    const all = [...names, "Clock"].map((k) => ({ k, v: f(k, z - 1e-4) })), over = all.filter((o) => o.v > top);
    over.forEach((o) => (o.t = clockReach((t) => f(o.k, clockYear(t)), top, now)));
    const list = [...over.sort((p, q) => p.t - q.t).map((o) => ({ ...o, y: T })), ...all.filter((o) => o.v <= top).sort((p, q) => q.v - p.v).map((o) => ({ ...o, y: Y(o.v) }))];
    let prev = T - 12;
    for (const o of list) {
      o.p = Math.max(o.y, prev + 17); prev = o.p;
      const over = o.v > top;
      s += `<path d="${over ? `M${R + 10} ${o.p}H${R + 24}` : `M${R + 2} ${o.y}L${R + 12} ${o.p}H${R + 24}`}" fill="none" stroke="${stroke(o.k)}" stroke-width="2"/><text class="nm" x="${R + 29}" y="${o.p + 4}"${o.k === "Clock" ? ' font-weight="700"' : ""}>${o.k.replace("Linear, last", "Last")} ${over ? top + "+" : Math.round(o.v)}</text>`;
    }
  }
  root.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="SI scores of ${clockData.models.length} models since 2025, nine fitted curves and the clock, extended to the end of ${clockTo}"><defs><clipPath id="clockClip"><rect x="${L}" y="${T}" width="${R - L}" height="${B - T}"/></clipPath></defs>${s}<line class="cross" y1="${T}" y2="${B}" stroke="var(--ink)" hidden/></svg><div class="clock-tip" hidden></div>`;
  const svg = root.firstChild, cross = svg.querySelector(".cross"), box = root.lastChild;
  const hide = () => { cross.setAttribute("hidden", ""); box.hidden = true; };
  svg.onpointerleave = hide;
  svg.onpointermove = svg.onpointerdown = (e) => {
    const r = svg.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
    if (px < L || px > R) return hide();
    const near = clockData.models.map((m) => ({ m, x: X(clockYear(Date.parse(m.date))), y: Y(m.si) })).map((o) => ({ ...o, d: Math.hypot(o.x - px, o.y - py) })).sort((p, q) => p.d - q.d)[0];
    let at = px, html;
    if (near.d < 16) {
      at = near.x;
      html = `<b>${esc(near.m.name)}</b><div><span>${date(near.m.date)}</span><span>${near.m.si.toFixed(2)}</span></div>`;
    } else {
      const y = a + ((px - L) / (R - L)) * (z - a);
      const rows = ["Clock", ...names].filter((k) => y >= from(k)).map((k) => ({ k, v: f(k, y) })).sort((p, q) => q.v - p.v);
      if (!rows.length) return hide();
      html = `<b>${clockMonth(ms(y))}</b>` + rows.map((o) => `<div><span><i class="clock-key" style="background:${stroke(o.k)}"></i>${o.k}</span><span>${o.v === Infinity ? "No limit" : o.v > 9999 ? "9,999+" : o.v.toFixed(1)}</span></div>`).join("");
    }
    cross.removeAttribute("hidden"); cross.setAttribute("x1", at); cross.setAttribute("x2", at);
    box.innerHTML = html; box.hidden = false;
    const bw = box.offsetWidth, x = at + 14 + bw > W ? at - 14 - bw : at + 14;
    box.style.left = Math.max(0, x) + "px";
    box.style.top = Math.max(0, Math.min(H - box.offsetHeight, py - box.offsetHeight / 2)) + "px";
  };
}

// ---- Open weights against the frontier ----
// Frontier here means the best ranked model from any lab. Open weights use the best ranked open model from any lab,
// and their projection runs the same nine fits on the open models that set a new open-weight high (clockData.open).
const CLOCK_MONTH = 30.4375 * CLOCK_DAY, CLOCK_FRONT = "#3d4450", CLOCK_OPEN = "#2457d6";
let clockOpenCache;
function clockOpenModel() {
  if (clockOpenCache) return clockOpenCache;
  const at = (m) => Date.parse(m.date), end = Date.parse(D.date), start = Date.parse(clockData.models[0].date);
  const all = M.filter((m) => m.ranked && m.si != null && m.date && at(m) <= end && !m.id.startsWith("research-"))
    .sort((a, b) => at(a) - at(b) || b.si - a.si);
  const records = (list) => { let top = -Infinity; return list.filter((m) => m.si > top && ((top = m.si), true)); };
  const open = records(all.filter((m) => m.open === true)), closed = records(all.filter((m) => m.open !== true)), front = records(all);
  const best = (list, t) => list.findLast((m) => at(m) <= t);
  const points = (t) => best(front, t).si - best(open, t).si;
  // How long ago the frontier first had the score the best open model has now.
  const lag = (t) => { const s = best(open, t).si, hit = closed.find((m) => m.si >= s); return hit && at(hit) <= t ? t - at(hit) : 0; };
  // The closed model that first had the score the best open model has now. The live counter runs from its release.
  const passed = closed.find((m) => m.si >= best(open, end).si);
  const base = best(open, end), grown = base.si - clockMean(at(base), clockData.open);
  const estimate = (t) => Math.max(base.si, grown + clockMean(t, clockData.open));
  const mean = (f, a, b) => { let s = 0, n = 0; for (let t = a; t <= b; t += CLOCK_DAY) { s += f(t); n++; } return s / n; };
  const periods = [["Jul to Dec 2025", Date.UTC(2025, 6, 1), Date.UTC(2025, 11, 31)], ["Jan to Jun 2026", Date.UTC(2026, 0, 1), Date.UTC(2026, 5, 30)], ["Since Jul 2026", Date.UTC(2026, 6, 1), end]]
    .map(([name, a, b]) => ({ name, months: mean(lag, a, b) / CLOCK_MONTH, si: mean(points, a, b) }));
  return (clockOpenCache = { passed, at, start, end, open, front, best, points, lag, base, estimate, periods });
}
// The nine fits without the highest and the lowest, moved the same way as the average.
function clockSpread(t, set, shift) {
  const y = clockYear(t), v = Object.keys(CLOCK_COLORS).map((k) => Math.min(400, clockFit(k, y, set))).sort((a, b) => a - b);
  return [v[1] + shift, v[7] + shift];
}
// Months of 30.4375 days. The ninth decimal is about 3 milliseconds.
const clockBehind = (o, ms) => (Math.max(0, ms - o.at(o.passed)) / CLOCK_MONTH).toFixed(9);
function clockOpenHtml(estimate, now) {
  const o = clockOpenModel(), [, p1, p2] = o.periods, d = (a, b) => (a < b ? "less" : "more");
  const levels = [170, 180, 200, 220].map((v) => {
    const f = o.best(o.front, o.end).si >= v ? o.at(o.front.find((m) => m.si >= v)) : clockReach(estimate, v, now), w = clockReach(o.estimate, v, now);
    return `<tr><td>Reaches SI ${v}</td><td>${f ? clockMonth(f) : "After 2030"}</td><td>${w ? clockMonth(w) : "After 2030"}</td><td>${f && w ? Math.round((w - f) / CLOCK_MONTH) + " months" : ""}</td></tr>`;
  }).join("");
  const ends = [2026, 2027, 2028].map((y) => { const t = Date.UTC(y + 1, 0, 1) - 1, a = estimate(t), b = o.estimate(t); return `<tr><td>SI at end of ${y}</td><td>${a.toFixed(0)}</td><td>${b.toFixed(0)}</td><td>${(a - b).toFixed(0)} SI</td></tr>`; }).join("");
  const rows = o.open.filter((m) => o.at(m) >= o.start).map((m) => {
    const t = o.at(m), f = o.best(o.front, t);
    return `<tr><td><a href="#models/${esc(m.id)}">${esc(m.name)}</a></td><td>${date(m.date)}</td><td>${m.si.toFixed(2)}</td><td>${esc(f.name)}</td><td>${(f.si - m.si).toFixed(1)}</td><td>${(o.lag(t) / CLOCK_MONTH).toFixed(1)}</td></tr>`;
  }).reverse().join("");
  return `<section class="clock-open"><h2>Open weights vs. the frontier</h2>
    ${o.passed ? `<h3>Months behind the frontier right now</h3><div class="clock-behind" role="timer" aria-live="off">${clockBehind(o, now)}</div>
    <p>Counted from ${date(o.passed.date)}, when ${esc(o.passed.name)} became the first closed model to match ${esc(o.base.name)}, today’s best open-weight model. It drops when a better open model is released.</p>` : ""}
    <p>Today’s best model is ${o.points(o.end).toFixed(1)} SI ahead.</p></section>
    <section class="panel clock-panel"><div class="row"><div><h2>Where each is heading</h2><small>The same nine fits, run on ${clockData.open.models.length} open models that set a new open-weight high since 2025</small></div>
      <div class="segments">${[2027, 2028, 2030].map((y) => `<button data-open-to="${y}" class="${clockOpenTo === y ? "on" : ""}">To ${y}</button>`).join("")}</div></div>
      <div class="clock-chart" id="clockOpenChart"></div>
      <div class="legend clock-open-key"><span><i class="clock-key" style="background:${CLOCK_FRONT}"></i>Frontier</span><span><i class="clock-key" style="background:${CLOCK_OPEN}"></i>Open weights</span><span><i class="clock-band"></i>Range of the fits, without the highest and lowest</span></div></section>
    <section class="panel clock-panel"><div class="row"><div><h2>How far behind open weights are</h2><small id="clockGapNote"></small></div>
      <div class="segments"><button data-gap="months" class="${clockGapIn === "months" ? "on" : ""}">Months</button><button data-gap="si" class="${clockGapIn === "si" ? "on" : ""}">SI points</button></div></div>
      <div class="clock-chart" id="clockGapChart"></div>
      <div class="clock-periods">${o.periods.map((p) => `<div><small>${p.name}</small><b>${p.months.toFixed(1)} months</b><span>${p.si.toFixed(1)} SI behind on average</span></div>`).join("")}</div>
      <p class="clock-note">Since July, open weights have trailed by ${d(p2.months, p1.months) === "less" ? "fewer" : "more"} months ${(p2.months < p1.months) === (p2.si < p1.si) ? "and" : "but"} ${d(p2.si, p1.si) === "less" ? "fewer" : "more"} SI points than in the first half of 2026.${p2.months < p1.months && p2.si > p1.si ? " Both are true because the frontier now gains more SI per month." : ""} Until December 2025 the open side rests on one model, ${esc(o.best(o.open, o.start).name)}, so that stretch is less certain.</p></section>
    <div class="clock-grid">
      <section class="panel clock-panel"><div class="row"><div><h2>When they get there</h2><small>Average of the nine fits for each</small></div></div>
        <div class="news-table"><table><thead><tr><th>Milestone</th><th>Frontier</th><th>Open weights</th><th>Behind</th></tr></thead><tbody>${levels}${ends}</tbody></table></div>
        <p class="clock-note">A projection, not a promise. It assumes open labs keep releasing their best weights.</p></section>
      <section class="panel clock-panel"><div class="row"><div><h2>Open-weight records</h2><small>Gap to the best model on each release day</small></div></div>
        <div class="news-table clock-records"><table><thead><tr><th>Model</th><th>Released</th><th>SI</th><th>Best then</th><th>SI behind</th><th>Months</th></tr></thead><tbody>${rows}</tbody></table></div></section>
    </div>`;
}
function clockOpenBind(estimate, now) {
  const main = app.querySelector("#clockOpenChart"), gap = app.querySelector("#clockGapChart");
  const draw = () => { clockOpenChart(main, estimate, now); clockGapChart(gap); };
  const bind = (attr, set) => app.querySelectorAll(`[${attr}]`).forEach((b) => (b.onclick = () => {
    set(b.getAttribute(attr));
    app.querySelectorAll(`[${attr}]`).forEach((x) => x.classList.toggle("on", x === b));
    draw();
  }));
  bind("data-open-to", (v) => (clockOpenTo = +v));
  bind("data-gap", (v) => (clockGapIn = v));
  return draw;
}
// Pointer readout shared by both open-weight charts. read(ms) returns the box HTML.
function clockHover(root, { L, R, H, W, toMs, read }) {
  const svg = root.firstChild, cross = svg.querySelector(".cross"), box = root.lastChild;
  const hide = () => { cross.setAttribute("hidden", ""); box.hidden = true; };
  svg.onpointerleave = hide;
  svg.onpointermove = svg.onpointerdown = (e) => {
    const r = svg.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
    if (px < L || px > R) return hide();
    cross.removeAttribute("hidden"); cross.setAttribute("x1", px); cross.setAttribute("x2", px);
    box.innerHTML = read(toMs(px)); box.hidden = false;
    const bw = box.offsetWidth, x = px + 14 + bw > W ? px - 14 - bw : px + 14;
    box.style.left = Math.max(0, x) + "px";
    box.style.top = Math.max(0, Math.min(H - box.offsetHeight, py - box.offsetHeight / 2)) + "px";
  };
}
const clockSvg = (W, H, T, B, label, s) => `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">${s}<line class="cross" y1="${T}" y2="${B}" stroke="var(--ink-3)" hidden/></svg><div class="clock-tip" hidden></div>`;
function clockOpenChart(root, estimate, now) {
  const o = clockOpenModel(), W = root.clientWidth, small = W < 640, H = small ? 340 : 460, L = 38, R = W - (small ? 12 : 150), T = 14, B = H - 30;
  const low = 140, top = { 2027: 220, 2028: 260, 2030: 340 }[clockOpenTo], a = o.start - 20 * CLOCK_DAY, z = Date.UTC(clockOpenTo + 1, 0, 1);
  const X = (t) => L + ((t - a) / (z - a)) * (R - L), Y = (v) => B - ((v - low) / (top - low)) * (B - T);
  const sets = [
    { name: "Frontier", color: CLOCK_FRONT, list: o.front, f: estimate, data: clockData },
    { name: "Open weights", color: CLOCK_OPEN, list: o.open, f: o.estimate, data: clockData.open },
  ];
  let s = `<defs><clipPath id="clockOpenClip"><rect x="${L}" y="${T}" width="${R - L}" height="${B - T}"/></clipPath></defs><rect x="${X(now)}" y="${T}" width="${R - X(now)}" height="${B - T}" fill="var(--ink)" opacity=".025"/>`;
  const step = top - low > 130 ? 40 : 20;
  for (let v = low; v <= top; v += step) s += `<line x1="${L}" x2="${R}" y1="${Y(v)}" y2="${Y(v)}" stroke="#e8eaee"/><text class="ax" x="${L - 8}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`;
  for (let y = 2025; y <= clockOpenTo; y++) {
    const from = Math.max(a, Date.UTC(y, 0, 1)), to = Date.UTC(y + 1, 0, 1);
    if (y > 2025) s += `<line x1="${X(from)}" x2="${X(from)}" y1="${B}" y2="${B + 5}" stroke="var(--ink-3)"/>`;
    s += `<text class="ax" x="${(X(from) + X(to)) / 2}" y="${B + 21}" text-anchor="middle">${y}</text>`;
  }
  s += `<line x1="${X(now)}" x2="${X(now)}" y1="${T}" y2="${B}" stroke="var(--ink-2)" stroke-dasharray="2 5"/><text class="ax" x="${X(now) + 7}" y="${B - 10}">Today</text><g clip-path="url(#clockOpenClip)">`;
  const names = [];
  for (const g of sets) {
    const shift = g.f(z - 1) - clockMean(z - 1, g.data), hi = [], lo = [];
    let line = "";
    for (let i = 0; i <= 160; i++) {
      const t = now + ((z - 1 - now) * i) / 160, v = g.f(t), [p, q] = clockSpread(t, g.data, shift);
      line += `${i ? "L" : "M"}${X(t).toFixed(1)} ${Y(v).toFixed(1)}`;
      hi.push(`${X(t).toFixed(1)} ${Y(q).toFixed(1)}`);
      lo.unshift(`${X(t).toFixed(1)} ${Y(p).toFixed(1)}`);
    }
    let path = `M${X(Math.max(a, o.at(g.list[0])))} ${Y(o.best(g.list, Math.max(o.start, a)).si)}`;
    for (const m of g.list.filter((m) => o.at(m) > o.start)) path += `H${X(o.at(m)).toFixed(1)}V${Y(m.si).toFixed(1)}`;
    s += `<path d="M${hi.join("L")}L${lo.join("L")}Z" fill="${g.color}" opacity=".09"/><path d="${path}H${X(now).toFixed(1)}" fill="none" stroke="${g.color}" stroke-width="2"/><path d="${line}" fill="none" stroke="${g.color}" stroke-width="2.2" stroke-dasharray="6 5"/>`;
    s += g.list.filter((m) => o.at(m) >= o.start).map((m) => `<circle cx="${X(o.at(m)).toFixed(1)}" cy="${Y(m.si).toFixed(1)}" r="${small ? 2.8 : 3.6}" fill="${g.color}" stroke="#fff" stroke-width="1.2"/>`).join("");
    names.push({ g, v: g.f(z - 1) });
  }
  s += "</g>";
  if (!small) for (const { g, v } of names) s += `<text class="nm" x="${R + 10}" y="${Y(Math.min(v, top)) + 4}" style="fill:${g.color}" font-weight="600">${g.name} ${Math.round(v)}</text>`;
  root.innerHTML = clockSvg(W, H, T, B, `Best frontier and best open-weight SI since April 2025, projected to the end of ${clockOpenTo}`, s);
  clockHover(root, { L, R, H, W, toMs: (px) => a + ((px - L) / (R - L)) * (z - a), read: (t) => {
    const past = t <= now, row = (g) => { const m = past ? o.best(g.list, t) : null; return [g, past ? m?.si : g.f(t), m?.name]; };
    const r = sets.map(row), gap = r[0][1] != null && r[1][1] != null ? r[0][1] - r[1][1] : null;
    return `<b>${past ? date(new Date(t).toISOString().slice(0, 10)) : clockMonth(t)}</b>` + r.map(([g, v, n]) => `<div><span><i class="clock-key" style="background:${g.color}"></i>${n ? esc(n) : g.name}</span><span>${v == null ? "" : v.toFixed(1)}</span></div>`).join("") + (gap == null ? "" : `<div><span>Gap</span><span>${gap.toFixed(1)} SI</span></div>`);
  } });
}
function clockGapChart(root) {
  const o = clockOpenModel(), W = root.clientWidth, small = W < 640, H = small ? 300 : 380, L = 38, R = W - (small ? 14 : 96), T = 34, B = H - 30, inMonths = clockGapIn === "months";
  app.querySelector("#clockGapNote").textContent = inMonths ? "Months since the frontier first had the best open model’s score" : "SI points between the best model and the best open model";
  const f = inMonths ? (t) => o.lag(t) / CLOCK_MONTH : o.points, days = [];
  for (let t = o.start; t <= o.end; t += CLOCK_DAY) days.push([t, f(t)]);
  const top = Math.ceil((Math.max(...days.map((d) => d[1])) + 0.5) / 2) * 2, X = (t) => L + ((t - o.start) / (o.end - o.start)) * (R - L), Y = (v) => B - (v / top) * (B - T);
  let s = `<defs><filter id="clock-white" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 1 0"/></filter><clipPath id="clock-tile"><circle r="${small ? 5 : 6.5}"/></clipPath></defs>`;
  for (let v = 0; v <= top; v += top > 8 ? 4 : 2) s += `<line x1="${L}" x2="${R}" y1="${Y(v)}" y2="${Y(v)}" stroke="#e8eaee"/><text class="ax" x="${L - 8}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`;
  const first = new Date(o.start);
  for (let i = 1; ; i++) {
    const t = Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + i * (small ? 6 : 3), 1);
    if (t > o.end) break;
    s += `<line x1="${X(t)}" x2="${X(t)}" y1="${B}" y2="${B + 5}" stroke="var(--ink-3)"/><text class="ax" x="${Math.min(X(t), R - 26)}" y="${B + 21}" text-anchor="middle">${clockMonth(t)}</text>`;
  }
  let d = "";
  days.forEach(([t, v], i) => { d += i && Math.abs(v - days[i - 1][1]) > 0.2 ? `H${X(t).toFixed(1)}V${Y(v).toFixed(1)}` : `${i ? "L" : "M"}${X(t).toFixed(1)} ${Y(v).toFixed(1)}`; });
  s += `<path d="${d}L${X(o.end).toFixed(1)} ${B}L${X(o.start).toFixed(1)} ${B}Z" fill="${CLOCK_FRONT}" opacity=".06"/><path d="${d}" fill="none" stroke="${CLOCK_FRONT}" stroke-width="2" stroke-linejoin="round"/>`;
  // Each open-weight record, in the same style as the overview chart. A name sits right above or below its own icon
  // (the newest one may sit to its right), clear of every other icon and name, and off the line where possible.
  const rad = small ? 7.5 : 10;
  const marks = o.open.filter((m) => o.at(m) >= o.start).map((m) => ({ m, x: X(o.at(m)), y: Y(f(o.at(m))) }));
  const path = [];
  days.forEach(([t, v], i) => {
    const p = i ? days[i - 1][1] : v, n = Math.max(1, Math.ceil(Math.abs(Y(v) - Y(p)) / 4));
    for (let k = 1; k <= n; k++) path.push([X(t), Y(p + ((v - p) * k) / n)]);
  });
  const hits = (a, b, pad) => a[0] < b[2] + pad && a[2] > b[0] - pad && a[1] < b[3] + pad && a[3] > b[1] - pad;
  const named = [];
  let text = "";
  for (const k of marks.slice().sort((a, b) => b.x - a.x)) {
    const w = k.m.name.length * 6.7 + 4, up = k.y - rad - 7, down = k.y + rad + 15;
    const spots = [[k.x - w / 2, down], [k.x - w / 2, up], [k.x + rad - w, up], [k.x - rad, down], [k.x - rad, up], [k.x + rad - w, down]];
    if (k.m === marks.at(-1).m && !small) spots.unshift([k.x + rad + 6, k.y + 4]);
    let best = null;
    spots.forEach(([x, y], n) => {
      const box = [x, y - 11, x + w, y + 3];
      if (x < L + 2 || x + w > W - 2 || box[1] < 2 || box[3] > B - 2) return;
      if (named.some((q) => hits(box, q, 4)) || marks.some((q) => q !== k && hits(box, [q.x - rad, q.y - rad, q.x + rad, q.y + rad], 5))) return;
      const cost = path.filter(([a, b]) => a > box[0] - 2 && a < box[2] + 2 && b > box[1] - 2 && b < box[3] + 2).length + n * 0.5;
      if (!best || cost < best.cost) best = { x, y, box, cost };
    });
    if (!best) continue;
    named.push(best.box);
    text += `<text class="rec" x="${(best.x + w / 2).toFixed(1)}" y="${best.y.toFixed(1)}" text-anchor="middle">${esc(k.m.name)}</text>`;
  }
  s += marks.map(({ m, x, y }) => {
    const file = iconFile(m), tile = tileIcons.has(file), n = tile ? 2 * (rad - 2.5) : rad * 1.25;
    return `<g class="mk" data-id="${esc(m.id)}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><circle r="${rad}" fill="${barColor(m)}" stroke="#3d4450"/>${!file || tile ? `<circle r="${file ? rad - 2.5 : 3}" fill="#fff"/>` : ""}${file ? `<image href="icons/${esc(file)}" x="${-n / 2}" y="${-n / 2}" width="${n}" height="${n}" ${tile ? 'clip-path="url(#clock-tile)"' : 'filter="url(#clock-white)"'}/>` : ""}</g>`;
  }).join("") + text;
  root.innerHTML = clockSvg(W, H, T, B, `How far the best open-weight model trails the frontier in ${inMonths ? "months" : "SI points"}, April 2025 to today`, s);
  clockHover(root, { L, R, H, W, toMs: (px) => o.start + ((px - L) / (R - L)) * (o.end - o.start), read: (t) => {
    const day = Math.floor(t / CLOCK_DAY) * CLOCK_DAY, a = o.best(o.front, day) || o.best(o.front, o.start), b = o.best(o.open, day);
    const q = Math.max(o.start, day);
    return `<b>${date(new Date(q).toISOString().slice(0, 10))}</b><div><span>${esc(a.name)}</span><span>${a.si.toFixed(1)}</span></div><div><span>${esc(b.name)}</span><span>${b.si.toFixed(1)}</span></div><div><span>Behind</span><span>${o.points(q).toFixed(1)} SI, ${(o.lag(q) / CLOCK_MONTH).toFixed(1)} months</span></div>`;
  } });
}
