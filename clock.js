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
let clockData, clockTo = 2030;
const clockYear = (ms) => {
  const y = new Date(ms).getUTCFullYear(), a = Date.UTC(y, 0, 1);
  return y + (ms - a) / (Date.UTC(y + 1, 0, 1) - a);
};
const clockMonth = (ms) => new Date(ms).toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });
function clockFit(name, year) {
  const p = clockData.fits[name].p, u = year - clockData.x0, e = Math.exp;
  if (name === "Exponential") return p[0] + p[1] * e(p[2] * u);
  if (name === "Logistic") return p[0] + (p[1] - p[0]) / (1 + e(-p[2] * (u - p[3])));
  if (name === "Gompertz") return p[0] + (p[1] - p[0]) * e(-e(-p[2] * (u - p[3])));
  if (name === "Hyperbolic") return u < p[2] ? p[0] + p[1] / (p[2] - u) : Infinity;
  if (name === "Power law") return p[0] + p[1] * Math.max(0, u) ** p[2];
  return p.reduce((s, c) => s * u + c, 0);
}
const clockMean = (ms) => {
  const y = clockYear(ms), all = Object.keys(CLOCK_COLORS).map((k) => Math.min(400, clockFit(k, y)));
  return all.reduce((a, b) => a + b, 0) / all.length;
};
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
      clockData = await fetch("data/clock.json", { cache: "no-cache" }).then((r) => r.json());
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
  let width = 0;
  const watch = new ResizeObserver(() => {
    if (!chart.isConnected) return watch.disconnect();
    if (chart.clientWidth !== width) { width = chart.clientWidth; draw(); }
  });
  watch.observe(chart);
  const box = app.querySelector(".clock-value"), calm = matchMedia("(prefers-reduced-motion: reduce)");
  const years = app.querySelector(".clock-years"), left = [...app.querySelectorAll(".clock-left b")];
  let shown = 0;
  (function tick(t = 0) {
    if (!box.isConnected) return;
    if (!shown || !calm.matches || t - shown > 1000) {
      const t0 = Date.now();
      box.textContent = estimate(t0).toFixed(8);
      if (years) years.textContent = clockYears(goal - t0);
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
