// Scaling tab: a hypothetical limit on SI for a given model size, how close each model is to it,
// and the Clock forecasts held under that limit while the largest model grows by at most 4x a year.
// Limit: SI 150 at 1B, +20 for every 10x. Only models with more than SCALE_MIN_FITS fits count for closeness.
const SCALE_AT_1B = 150, SCALE_PER_10X = 20, SCALE_GROWTH = 4, SCALE_MIN_FITS = 5, SCALE_REAL_10SI = 15;
const SCALE_CLOCK = "#17191f", SCALE_EXP = "#00906f", SCALE_LIMIT = "#c2412d";
let scaleSet = "all", scaleTo = 2029;
const scaleLimit = (size) => SCALE_AT_1B + SCALE_PER_10X * Math.log10(size);
// What a frontier model of another size would score: 10 SI more or less for every 15x in size, against the best model.
const scaleShift = (size, from) => (10 * Math.log(size / from)) / Math.log(SCALE_REAL_10SI);
const scaleTimes = (v) => (v >= 10 ? Math.round(v) : v.toFixed(1)) + "×";
const scaleTrillion = (b) => (b >= 1e4 ? Math.round(b / 1000).toLocaleString("en-US") + "T" : fmtSize(b));

async function scalingPage() {
  document.title = "Scaling | Singularity Index";
  app.innerHTML = "<p>Loading scaling data…</p>";
  try {
    const [, c] = await Promise.all([loadSizes(), clockData || fetch("data/clock.json", { cache: "no-cache" }).then((r) => r.json())]);
    clockData = c;
  } catch {
    if (route === "scaling") app.textContent = "Could not load the scaling data. Please reload.";
    return;
  }
  if (route !== "scaling") return;
  const rows = sizeData.models.map((s) => ({ s, m: map.get(s.id) })).filter((x) => x.m && x.m.si != null && x.s.size)
    .map((x) => ({ ...x, size: x.s.size, si: x.m.si, est: x.s.basis === "estimate", limit: scaleLimit(x.s.size), gap: scaleLimit(x.s.size) - x.m.si }));
  const ranked = rows.filter((x) => x.m.ranked && x.m.n > SCALE_MIN_FITS).sort((a, b) => a.gap - b.gap);
  const near = ranked[0], tested = ranked.find((x) => x.m.n >= 20), over = ranked.filter((x) => x.gap < 0).length;
  const classes = [["Under 10B", 0, 10], ["10B to 100B", 10, 100], ["100B to 1T", 100, 1000], ["Over 1T", 1000, Infinity]]
    .map(([label, a, b]) => ({ label, x: ranked.find((x) => x.size >= a && x.size < b) })).filter((c) => c.x);
  const f = scaleForecast(ranked);
  const size = (x) => (x.est ? "~" : "") + fmtSize(x.size);
  const link = (x) => `<a href="#models/${esc(x.m.id)}">${esc(x.m.name)}</a>`;
  const day = (t) => (t ? clockMonth(t) : "After 2030");
  const key = (c, dash) => `<svg class="scale-key" width="22" height="8" aria-hidden="true"><path d="M1 4H21" stroke="${c}" stroke-width="2.4" ${dash ? 'stroke-dasharray="4 3"' : ""}/></svg>`;
  const ends = [0, 1, 2, 3, 4].map((i) => new Date(f.now).getUTCFullYear() + i).filter((y) => y <= 2030).map((y) => {
    const t = Date.UTC(y + 1, 0, 1) - 1;
    return `<tr><td>${y}</td><td>~${scaleTrillion(f.size(t))}</td><td>${f.limit(t).toFixed(0)}</td><td>${f.clock(t).toFixed(0)}</td><td>${f.freeClock(t).toFixed(0)}</td><td>${f.exp(t).toFixed(0)}</td><td>${Math.round(f.freeExp(t)).toLocaleString("en-US")}</td></tr>`;
  }).join("");
  const levels = [180, 190, 200, 220, 240].map((v) =>
    `<tr><td>${v}</td>${[f.clock, f.freeClock, f.exp, f.freeExp].map((g) => `<td>${day(clockReach(g, v, f.now))}</td>`).join("")}</tr>`).join("");
  const split = `<thead><tr><th></th>HEAD<th colspan="2">SI clock</th><th colspan="2">Exponential</th></tr>`;

  app.innerHTML = `${intro("Scaling", "How much capability could a model of a given size ever hold? This page tests one hypothesis against every model whose size is known or estimated.", [[near.gap.toFixed(1), "SI below the limit, closest"], [rows.length, "Models"]])}
  <section class="panel clock-panel"><div class="row"><div><h2>Capability against size</h2><small>Hypothetical limit: SI ${SCALE_AT_1B} at 1B parameters, +${SCALE_PER_10X} for every 10× in size</small></div>
    <div class="segments">${[["all", "All"], ["known", "Known sizes"], ["open", "Open weights"]].map(([k, l]) => `<button data-scale-set="${k}" class="${scaleSet === k ? "on" : ""}">${l}</button>`).join("")}</div></div>
    <div class="clock-chart" id="scaleDensity"></div>
    <div class="legend scale-legend"><span>${key(SCALE_LIMIT)}Hypothetical limit</span><span><i class="scale-dot"></i>Known size</span><span><i class="scale-dot est"></i>Estimated size</span></div>
    <p class="clock-note">${link(near)} is the closest model to the limit, ${near.gap.toFixed(1)} SI below it at ${size(near)} parameters. Its SI rests on ${near.m.n} fits (90% range ${near.m.siLo.toFixed(0)} to ${near.m.siHi.toFixed(0)}).${tested && tested !== near ? ` Among models with 20 or more fits, ${link(tested)} is closest at ${tested.gap.toFixed(1)}.` : ""} ${over ? `${over} ${over === 1 ? "model is" : "models are"} above the limit.` : "None is above the limit."}</p>
    <p class="clock-note">Point at any size to see when its limit saturates: the month a new frontier model of that size could reach it.</p></section>
  <div class="clock-grid">
    <section class="panel clock-panel"><div class="row"><div><h2>Closest to the limit</h2><small>Models with more than ${SCALE_MIN_FITS} fits</small></div></div>
      <div class="news-table scale-models"><table><thead><tr><th>Model</th><th>Size</th><th>SI</th><th>Limit</th><th>Below</th></tr></thead><tbody>
      ${ranked.slice(0, 10).map((x) => `<tr><td>${link(x)}</td><td>${size(x)}</td><td>${x.si.toFixed(1)}</td><td>${x.limit.toFixed(1)}</td><td><b>${x.gap.toFixed(1)}</b></td></tr>`).join("")}</tbody></table></div></section>
    <section class="panel clock-panel"><div class="row"><div><h2>Closest at each size</h2><small>Models with more than ${SCALE_MIN_FITS} fits</small></div></div>
      <div class="news-table scale-classes"><table><thead><tr><th>Size</th><th>Model</th><th>SI</th><th>Below</th><th>Could shrink</th></tr></thead><tbody>
      ${classes.map(({ label, x }) => `<tr><td>${label}</td><td>${link(x)}</td><td>${x.si.toFixed(1)}</td><td><b>${x.gap.toFixed(1)}</b></td><td>${scaleTimes(10 ** (x.gap / SCALE_PER_10X))}</td></tr>`).join("")}</tbody></table></div>
      <p class="clock-note">Could shrink: how many times smaller a model with the same SI would be if it sat exactly on the limit.</p></section>
  </div>
  <section class="scale-live"><h2>Progress with a size limit</h2>
    <p>The largest model can grow at most ${SCALE_GROWTH}× a year, so the limit rises ${(SCALE_PER_10X * Math.log10(SCALE_GROWTH)).toFixed(0)} SI a year. It starts from ${esc(f.big.m.name)}, the largest model so far at ${f.big.est ? "an estimated " : ""}${fmtSize(f.big.size)}. Neither forecast can go above it.</p>
    <div class="scale-clocks"><div><small>SI clock, size-limited</small><b id="scaleClock"></b></div><div><small>Exponential, size-limited</small><b id="scaleExp"></b></div><div><small>Highest possible SI today</small><b id="scaleCap"></b></div></div></section>
  <section class="panel clock-panel"><div class="row"><div><h2>Forecast under the limit</h2><small>${f.hit ? `The exponential reaches the limit in ${clockMonth(f.hit)}` : "The exponential stays below the limit until 2031"}</small></div>
    <div class="segments">${[2028, 2029, 2030].map((y) => `<button data-scale-to="${y}" class="${scaleTo === y ? "on" : ""}">To ${y}</button>`).join("")}</div></div>
    <div class="clock-chart" id="scaleForecast"></div>
    <div class="legend scale-legend"><span>${key(SCALE_LIMIT)}Limit for the largest model</span><span>${key(SCALE_CLOCK)}SI clock</span><span>${key(SCALE_EXP)}Exponential</span><span>${key("#7d8390", 1)}Without the limit</span></div></section>
  <div class="clock-grid">
    <section class="panel clock-panel"><div class="row"><div><h2>End of each year</h2><small>SI with the limit, and without it</small></div></div>
      <div class="news-table scale-split"><table>${split.replace("HEAD", "<th></th><th></th>")}<tr><th>Year</th><th>Largest</th><th>Limit</th><th>With</th><th>Without</th><th>With</th><th>Without</th></tr></thead><tbody>${ends}</tbody></table></div></section>
    <section class="panel clock-panel"><div class="row"><div><h2>When each level arrives</h2><small>With the limit, and without it</small></div></div>
      <div class="news-table scale-split scale-levels"><table>${split.replace("HEAD", "")}<tr><th>SI</th><th>With</th><th>Without</th><th>With</th><th>Without</th></tr></thead><tbody>${levels}</tbody></table></div></section>
  </div>
  <section class="panel clock-panel"><h2>What this assumes</h2>
    <p class="clock-note">The limit is our hypothesis, not a measured law. It counts total parameters and treats every model as if it were stored at 8 bits.</p>
    <details class="scale-how"><summary>Exact rules</summary>
      <p>Limit = ${SCALE_AT_1B} + ${SCALE_PER_10X} × log₁₀(parameters in billions).</p>
      <p>A model needs more than ${SCALE_MIN_FITS} fits to count for how close it is to the limit. The chart shows the rest too.</p>
      <p>Size growth starts on the snapshot date, ${date(D.date)}, from ${esc(f.big.m.name)}, the largest model with more than ${SCALE_MIN_FITS} fits, at ${size(f.big)}${f.big.est ? ", which is an estimate" : ""}. If its real size were ${sizeData.summary.spread}× higher or lower, the limit would move by ${(SCALE_PER_10X * Math.log10(sizeData.summary.spread)).toFixed(0)} SI.</p>
      <p>Both forecasts start from ${esc(f.best.name)} at ${f.best.si.toFixed(2)}, like the <a href="#clock">Clock</a>. The SI clock averages nine fits, and each fit stops at the limit on its own, so the average slows down before it gets there. The exponential is one of those fits and runs until it meets the limit.</p>
      <p>Limit saturates: we start from ${esc(f.best.name)} at ${f.best.si.toFixed(2)} and ${sizeData.models.find((s) => s.id === f.best.id).basis === "estimate" ? "an estimated " : ""}${fmtSize(f.own)}. A frontier model ${SCALE_REAL_10SI}× smaller would score 10 SI less today, and one ${SCALE_REAL_10SI}× larger 10 SI more. The limit is steeper, at 10 SI for every ${(10 ** (10 / SCALE_PER_10X)).toFixed(2)}×, so small sizes fill up first. All sizes then gain SI at the pace of the SI clock or the exponential, without the size limit. Small models that exist today usually trail this, since they are rarely built with the newest methods.</p>
      <p>Size estimates use SI as one of their inputs, so estimated models are weaker evidence for or against the limit than known sizes.</p></details></section>`;

  const density = app.querySelector("#scaleDensity"), forecast = app.querySelector("#scaleForecast");
  const bind = (attr, set, draw) => app.querySelectorAll(`[${attr}]`).forEach((b) => (b.onclick = () => {
    set(b.getAttribute(attr));
    app.querySelectorAll(`[${attr}]`).forEach((x) => x.classList.toggle("on", x === b));
    draw();
  }));
  const drawDensity = () => scaleDensityChart(density, rows, ranked, classes, f), drawForecast = () => scaleForecastChart(forecast, f);
  bind("data-scale-set", (v) => (scaleSet = v), drawDensity);
  bind("data-scale-to", (v) => (scaleTo = +v), drawForecast);
  let width = 0;
  const watch = new ResizeObserver(() => {
    if (!density.isConnected) return watch.disconnect();
    if (density.clientWidth !== width) { width = density.clientWidth; drawDensity(); drawForecast(); }
  });
  watch.observe(density);
  const live = [["#scaleClock", f.clock], ["#scaleExp", f.exp], ["#scaleCap", f.limit]].map(([q, g]) => [app.querySelector(q), g]);
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  let shown = 0;
  (function tick(t = 0) {
    if (!live[0][0].isConnected) return;
    if (!shown || !calm.matches || t - shown > 1000) {
      const now = Date.now();
      for (const [el, g] of live) el.textContent = g(now).toFixed(7);
      shown = t || 1;
    }
    requestAnimationFrame(tick);
  })();
}

// Same starting point as the Clock tab: the best ranked model with 20 or more benchmarks and a release date.
function scaleForecast(ranked) {
  const now = Date.now(), names = Object.keys(CLOCK_COLORS), year = 365.25 * CLOCK_DAY, start = Date.parse(D.date);
  const best = M.filter((m) => m.ranked && m.n >= 20 && m.date).sort(by("si"))[0], from = Date.parse(best.date);
  const dated = ranked.filter((x) => x.m.date), big = dated.slice().sort((a, b) => b.size - a.size)[0];
  const size = (t) => big.size * SCALE_GROWTH ** (Math.max(0, t - start) / year), limit = (t) => scaleLimit(size(t));
  const base = best.si - clockMean(from), baseExp = best.si - clockFit("Exponential", clockYear(from));
  const freeClock = (t) => Math.max(best.si, base + clockMean(t)), freeExp = (t) => Math.max(best.si, baseExp + clockFit("Exponential", clockYear(t)));
  const clock = (t) => {
    const y = clockYear(t), cap = limit(t);
    return Math.max(best.si, names.reduce((a, k) => a + Math.min(cap, 400 + base, base + clockFit(k, y)), 0) / names.length);
  };
  const exp = (t) => Math.min(limit(t), freeExp(t));
  let hit = null;
  for (let t = now; t < CLOCK_END; t += CLOCK_DAY) if (freeExp(t) >= limit(t)) { hit = t; break; }
  // First day a frontier model of this size would sit on its limit, if the whole frontier moves at the pace of g.
  const own = sizeData.models.find((s) => s.id === best.id).size;
  const full = (g, s) => clockReach((t) => g(t) + scaleShift(s, own), scaleLimit(s), now);
  return { now, best, own, full, big, size, limit, clock, exp, freeClock, freeExp, hit };
}

function scaleMark(m, x, y, rad, clip) {
  const file = iconFile(m), tile = tileIcons.has(file), n = tile ? 2 * (rad - 2.5) : rad * 1.25;
  return `<g class="mk" data-id="${esc(m.id)}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><circle r="${rad}" fill="${barColor(m)}" stroke="#3d4450"/>${!file || tile ? `<circle r="${file ? rad - 2.5 : 3}" fill="#fff"/>` : ""}${file ? `<image href="icons/${esc(file)}" x="${-n / 2}" y="${-n / 2}" width="${n}" height="${n}" ${tile ? `clip-path="url(#${clip})"` : 'filter="url(#scale-white)"'}/>` : ""}</g>`;
}

function scaleDensityChart(root, rows, ranked, classes, f) {
  const W = root.clientWidth, small = W < 640, H = small ? 430 : 600, L = 40, R = W - 12, T = 14, B = H - 46, rad = small ? 7.5 : 10;
  const list = rows.filter((x) => scaleSet === "all" || (scaleSet === "known" ? !x.est : x.m.open === true));
  const lo = Math.log10(0.6), hi = Math.log10(15000), low = Math.floor(Math.min(...rows.map((x) => x.si)) / 20) * 20, top = 240;
  const X = (s) => L + ((Math.log10(s) - lo) / (hi - lo)) * (R - L), Y = (v) => B - ((v - low) / (top - low)) * (B - T);
  let s = `<defs><filter id="scale-white" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 1 0"/></filter><clipPath id="scale-tile"><circle r="${rad - 2.5}"/></clipPath></defs>`;
  for (let v = low; v <= top; v += 20) s += `<line x1="${L}" x2="${R}" y1="${Y(v)}" y2="${Y(v)}" stroke="#e8eaee"/><text class="ax" x="${L - 8}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`;
  for (let e = 0; e <= 4; e++) s += `<line x1="${X(10 ** e)}" x2="${X(10 ** e)}" y1="${B}" y2="${B + 5}" stroke="var(--ink-3)"/><text class="ax" x="${X(10 ** e)}" y="${B + 21}" text-anchor="middle">${tickSize(10 ** e)}</text>`;
  s += `<text class="ax" x="${(L + R) / 2}" y="${H - 6}" text-anchor="middle">Total parameters, log scale</text>`;
  const a = 10 ** lo, z = 10 ** hi;
  s += `<line x1="${X(a)}" y1="${Y(scaleLimit(a))}" x2="${X(z)}" y2="${Y(scaleLimit(z))}" stroke="${SCALE_LIMIT}" stroke-width="2.4"/>`;
  const tilt = (Math.atan2(Y(scaleLimit(z)) - Y(scaleLimit(a)), X(z) - X(a)) * 180) / Math.PI, at = small ? 60 : 40;
  s += `<text class="scale-name" transform="translate(${X(at)} ${Y(scaleLimit(at)) - 9}) rotate(${tilt})" text-anchor="middle" style="fill:${SCALE_LIMIT}">Hypothetical limit</text>`;
  // Named models: the closest overall, the closest at each size and the highest SI.
  const pick = (all, n) => all.filter((x) => list.includes(x)).slice(0, n);
  const named = [...new Set([...pick(ranked, small ? 1 : 3), ...pick(classes.map((c) => c.x), 9), ...pick(ranked.slice().sort((p, q) => q.si - p.si), small ? 1 : 5)])];
  s += list.filter((x) => !named.includes(x)).map((x) => `<circle cx="${X(x.size).toFixed(1)}" cy="${Y(x.si).toFixed(1)}" r="${small ? 2.8 : 3.8}" ${x.est ? 'fill="#fff" stroke="#6b7280" stroke-width="1.4"' : 'fill="#6b7280" fill-opacity=".75" stroke="#fff"'}/>`).join("");
  const near = pick(ranked, 1)[0];
  if (near) {
    const x = X(near.size), y1 = Y(near.limit), y2 = Y(near.si);
    s += `<line x1="${x}" x2="${x}" y1="${y1}" y2="${y2}" stroke="${SCALE_LIMIT}" stroke-width="1.6" stroke-dasharray="3 3"/>`;
  }
  s += named.map((x) => scaleMark(x.m, X(x.size), Y(x.si), rad, "scale-tile")).join("");
  const marks = named.map((x) => ({ x, px: X(x.size), py: Y(x.si) })), boxes = [];
  for (const k of marks.sort((p, q) => (q.x === near) - (p.x === near))) {
    const text = k.x.m.name + (k.x === near ? `, ${k.x.gap.toFixed(1)} below` : ""), w = text.length * 6.8 + 4;
    for (const [bx, by] of [[k.px + rad + 6, k.py + 4], [k.px - rad - 6 - w, k.py + 4], [k.px - w / 2, k.py - rad - 7], [k.px - w / 2, k.py + rad + 15], [k.px - rad, k.py + rad + 15]]) {
      const box = [bx, by - 11, bx + w, by + 3], hits = (q) => box[0] < q[2] + 3 && box[2] > q[0] - 3 && box[1] < q[3] + 2 && box[3] > q[1] - 2;
      if (box[0] < L || box[2] > W - 2 || boxes.some(hits) || marks.some((q) => q !== k && hits([q.px - rad, q.py - rad, q.px + rad, q.py + rad]))) continue;
      if (Y(scaleLimit(10 ** (lo + ((Math.max(L, box[0]) - L) / (R - L)) * (hi - lo)))) > box[1] - 3) continue;
      boxes.push(box);
      s += `<text class="rec" x="${bx.toFixed(1)}" y="${by.toFixed(1)}">${esc(text)}</text>`;
      break;
    }
  }
  root.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="SI against total parameters for ${list.length} models, with the hypothetical limit">${s}<g class="at" pointer-events="none" hidden><line y2="${B}" stroke="var(--ink-3)"/><circle r="5" fill="${SCALE_LIMIT}" stroke="#fff" stroke-width="1.6"/></g><circle class="cross" r="${rad + 3}" fill="none" stroke="var(--ink)" stroke-width="1.6" hidden/></svg><div class="clock-tip" hidden></div>`;
  const svg = root.firstChild, ring = svg.querySelector(".cross"), guide = svg.querySelector(".at"), box = root.lastChild;
  const hide = () => { ring.setAttribute("hidden", ""); guide.setAttribute("hidden", ""); box.hidden = true; svg.style.cursor = ""; };
  const find = (e) => {
    const r = svg.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
    const o = list.map((x) => ({ x, px: X(x.size), py: Y(x.si) })).map((q) => ({ ...q, d: Math.hypot(q.px - px, q.py - py) - (named.includes(q.x) ? 6 : 0) })).sort((p, q) => p.d - q.d)[0];
    return o && o.d < 18 ? o : null;
  };
  const when = (s) => [["SI clock", f.freeClock], ["exponential", f.freeExp]].map(([n, g]) => {
    const t = f.full(g, s);
    return `<div><span>Limit saturates, ${n}</span><span>${t === null ? "After 2030" : t === f.now ? "Now" : clockMonth(t)}</span></div>`;
  }).join("");
  svg.onpointerleave = hide;
  svg.onpointermove = svg.onpointerdown = (e) => {
    const o = find(e);
    const r = svg.getBoundingClientRect(), px = o ? o.px : e.clientX - r.left, py = o ? o.py : e.clientY - r.top;
    if (px < L || px > R) return hide();
    // The limit at this size, on a line that follows the pointer or sits on the model under it.
    const here = 10 ** (lo + ((px - L) / (R - L)) * (hi - lo)), y = Y(scaleLimit(here)), [rule, dot] = guide.children;
    guide.removeAttribute("hidden");
    rule.setAttribute("x1", px); rule.setAttribute("x2", px); rule.setAttribute("y1", y);
    dot.setAttribute("cx", px); dot.setAttribute("cy", y);
    const place = () => {
      box.hidden = false;
      const bw = box.offsetWidth, left = px + 16 + bw > W ? px - 16 - bw : px + 16;
      box.style.left = Math.max(0, left) + "px";
      box.style.top = Math.max(0, Math.min(H - box.offsetHeight, py - box.offsetHeight / 2)) + "px";
    };
    if (!o) {
      ring.setAttribute("hidden", ""); svg.style.cursor = "";
      box.innerHTML = `<b>${fmtSize(here)} parameters</b><div><span>Theoretical limit</span><span>${scaleLimit(here).toFixed(1)} SI</span></div>${when(here)}`;
      return place();
    }
    const { x } = o;
    svg.style.cursor = "pointer";
    ring.removeAttribute("hidden"); ring.setAttribute("cx", o.px); ring.setAttribute("cy", o.py);
    box.innerHTML = `<b>${esc(x.m.name)}</b><div><span>SI</span><span>${x.si.toFixed(2)}</span></div><div><span>${x.est ? "Estimated size" : x.s.familyReference ? "Family size" : "Known size"}</span><span>${x.est ? "~" : ""}${fmtSize(x.size)}</span></div>${x.est ? `<div><span>80% error band</span><span>${fmtSize(x.s.lo)} to ${fmtSize(x.s.hi)}</span></div>` : ""}<div><span>Theoretical limit</span><span>${x.limit.toFixed(1)}</span></div>${ranked.includes(x) ? `<div><span>Below the limit</span><span>${x.gap.toFixed(1)} SI</span></div>` : `<div><span>Not counted</span><span>${x.m.n} fit${x.m.n === 1 ? "" : "s"}</span></div>`}${when(x.size)}`;
    place();
  };
  svg.onclick = (e) => { const o = find(e); if (o && e.pointerType !== "touch") inspect(o.x.m.id); };
}

function scaleForecastChart(root, f) {
  const W = root.clientWidth, small = W < 640, H = small ? 360 : 500, L = 40, R = W - (small ? 12 : 150), T = 14, B = H - 30;
  const low = 140, top = { 2028: 280, 2029: 300, 2030: 320 }[scaleTo], a = Date.UTC(2025, 6, 1), z = Date.UTC(scaleTo + 1, 0, 1);
  const X = (t) => L + ((t - a) / (z - a)) * (R - L), Y = (v) => B - ((v - low) / (top - low)) * (B - T);
  let s = `<defs><clipPath id="scaleClip"><rect x="${L}" y="${T}" width="${R - L}" height="${B - T}"/></clipPath></defs>`;
  for (let v = low; v <= top; v += 20) s += `<line x1="${L}" x2="${R}" y1="${Y(v)}" y2="${Y(v)}" stroke="#e8eaee"/><text class="ax" x="${L - 8}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`;
  for (let y = 2025; y <= scaleTo; y++) {
    const from = Math.max(a, Date.UTC(y, 0, 1)), to = Date.UTC(y + 1, 0, 1);
    if (y > 2025) s += `<line x1="${X(from)}" x2="${X(from)}" y1="${B}" y2="${B + 5}" stroke="var(--ink-3)"/>`;
    s += `<text class="ax" x="${(X(from) + X(to)) / 2}" y="${B + 21}" text-anchor="middle">${y}</text>`;
  }
  s += `<line x1="${X(f.now)}" x2="${X(f.now)}" y1="${T}" y2="${B}" stroke="var(--ink-2)" stroke-dasharray="2 5"/><text class="ax" x="${X(f.now) + 7}" y="${B - 10}">Today</text>`;
  const line = (g, color, extra) => {
    let d = "";
    for (let i = 0; i <= 300; i++) {
      const t = f.now + ((z - 1 - f.now) * i) / 300, v = g(t);
      d += `${i ? "L" : "M"}${X(t).toFixed(1)} ${Y(Math.min(v, top + 60)).toFixed(1)}`;
      if (v > top + 60) break;
    }
    return `<path d="${d}" fill="none" stroke="${color}" ${extra}/>`;
  };
  const free = 'stroke-width="1.6" stroke-dasharray="5 5" opacity=".7"';
  s += `<g clip-path="url(#scaleClip)">${line(f.freeExp, SCALE_EXP, free)}${line(f.freeClock, SCALE_CLOCK, free)}${line(f.limit, SCALE_LIMIT, 'stroke-width="2.4"')}${line(f.exp, SCALE_EXP, 'stroke-width="2.6"')}${line(f.clock, SCALE_CLOCK, 'stroke-width="2.8"')}</g>`;
  s += clockData.models.filter((m) => Date.parse(m.date) >= a).map((m) => `<circle cx="${X(Date.parse(m.date)).toFixed(1)}" cy="${Y(m.si).toFixed(1)}" r="${small ? 3 : 4}" fill="#6b7280" stroke="#fff" stroke-width="1.2"/>`).join("");
  if (!small) {
    const end = z - 1, lim = f.limit(end), e = f.exp(end), c = f.clock(end), met = lim - e < 0.5;
    const names = [...(met ? [[lim, `Limit ${Math.round(lim)}`, SCALE_LIMIT], [lim, "Exponential at limit", SCALE_EXP]] : [[lim, `Limit ${Math.round(lim)}`, SCALE_LIMIT], [e, `Exponential ${Math.round(e)}`, SCALE_EXP]]), [c, `SI clock ${Math.round(c)}`, SCALE_CLOCK]];
    let prev = -Infinity;
    for (const [v, text, color] of names) { const y = Math.max(Y(v) + 4, prev + 18); prev = y; s += `<text class="nm" x="${R + 10}" y="${y}" style="fill:${color}" font-weight="600">${text}</text>`; }
  }
  root.innerHTML = clockSvg(W, H, T, B, `SI forecasts to the end of ${scaleTo}, with and without the size limit`, s);
  clockHover(root, { L, R, H, W, toMs: (px) => a + ((px - L) / (R - L)) * (z - a), read: (t) => {
    if (t < f.now) {
      const m = clockData.models.findLast((m) => Date.parse(m.date) <= t && !clockData.models.some((q) => q.si > m.si && Date.parse(q.date) <= t));
      return `<b>${date(new Date(t).toISOString().slice(0, 10))}</b>${m ? `<div><span>Best then: ${esc(m.name)}</span><span>${m.si.toFixed(1)}</span></div>` : ""}`;
    }
    const row = (n, v, c) => `<div><span><i class="clock-key" style="background:${c}"></i>${n}</span><span>${v}</span></div>`, n = (v) => (v > 9999 ? "9,999+" : v.toFixed(1));
    return `<b>${clockMonth(t)}</b>${row("Limit", n(f.limit(t)), SCALE_LIMIT)}${row("Exponential", n(f.exp(t)), SCALE_EXP)}${row("SI clock", n(f.clock(t)), SCALE_CLOCK)}<div><span>Without the limit</span><span>${n(f.freeExp(t))} / ${n(f.freeClock(t))}</span></div><div><span>Largest model</span><span>~${scaleTrillion(f.size(t))}</span></div>`;
  } });
}
