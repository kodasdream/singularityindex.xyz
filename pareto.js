// Experimental only. Keep the published model objects and charts untouched.
let effortData, effortRequest;
function loadEfforts() {
  return (effortRequest ||= fetch("data/efforts.json?v=dec28b", { cache: "no-cache" })
    .then((r) => r.json())
    .then((data) => {
      if (data.date !== D.date) throw Error("Snapshot mismatch");
      return (effortData = data);
    })
    .catch((err) => {
      effortRequest = null;
      throw err;
    }));
}
const effortLabel = (e) =>
  ({
    none: "No reasoning",
    minimal: "Minimal",
    low: "Low",
    medium: "Medium",
    high: "High",
    xhigh: "Extra high",
    max: "Max",
    persistent: "Persistent",
    standard: "Reported SI",
  })[e];
const dollars = (x) =>
  x == null ? "—" : x < 0.01 ? "$" + Number(x.toPrecision(2)) : "$" + num(x, x > 0.01 && x < 0.1 ? 3 : 2);
function costParts(p) {
  return ["Vals", "AA", "GameFeel"]
    .map(
      (name, i) =>
        name +
        " " +
        (p.parts[i] == null
          ? "—"
          : dollars(p.parts[i]) + (p.measured[i] ? "" : " est.")),
    )
    .join(" · ");
}
function effortMenu(id, selected, refocus) {
  const host = modal.querySelector("#effortMenu");
  loadEfforts()
    .then((data) => {
      if (!host.isConnected) return;
      const info = data.models[id],
        levels = Object.keys(info?.profiles || {});
      // Prices on the card follow the shared pricing setting (see setSubPricing).
      const subsidy = subsidyFor(data, subPricing);
      const factor = subsidy[id] || 1;
      const priced = (q) =>
        subPricing !== "api" ? { ...q, ...subscriptionPrice(subsidy, { ...q, m: { id } }) } : q;
      const onSub = pricingSuffix(subPricing);
      const subToggle =
        `<label class="exp-sub">Pricing <select id="effortSub" aria-label="Pricing">${pricingOptions(subPricing)}</select></label>` +
        (subPricing !== "api"
          ? `<span class="exp-sub-note">${factor === 1 ? "No subscription subsidy for this lab" : "Prices ÷ " + factor}</span>`
          : "");
      const wire = () => {
        const box = host.querySelector("#effortSub");
        if (!box) return;
        box.onchange = () => {
          if (box.value === subPricing) return;
          setSubPricing(box.value);
          effortMenu(id, selected, true);
        };
        if (refocus) box.focus();
      };
      if (!levels.length) {
        host.innerHTML = info?.usd
          ? `<div>${subToggle}</div><small>No explicit reasoning effort reported. ${costParts(priced(info))}${onSub}</small>`
          : "No explicit reasoning effort reported.";
        wire();
        return;
      }
      const p = info.profiles[selected] && priced(info.profiles[selected]);
      // The toggle shows only where the card shows a price.
      const showsPrice = p ? p.parts?.some((x) => x != null) : !!info.usd;
      host.innerHTML =
        `<div><label for="reasoning">Reasoning effort</label>
      <select id="reasoning">${["standard", ...levels].map((e) => `<option value="${e}" ${e === selected ? "selected" : ""}>${effortLabel(e)}</option>`).join("")}</select>
      ${p ? '<span class="exp-tag">Experimental</span>' : ''}${showsPrice ? subToggle : ""}</div>` +
        (p
          ? `<small>${p.observed.length} measured · ${Object.keys(p.values).length - p.observed.length} estimated · ${map.get(id).n - Object.keys(p.values).length} unavailable
      ${p.usd ? " · " + dollars(p.usd) + "/task" + onSub + " " + (p.basis === "Measured" ? "(measured)" : "(estimate)") : ""}</small><small>${costParts(p)}</small>`
          : info.usd
            ? `<small>Unspecified effort · ${costParts(priced(info))}${onSub}</small>`
            : "");
      host.querySelector("select").onchange = (ev) =>
        inspect(id, ev.target.value);
      wire();
    })
    .catch(() => (host.textContent = "Effort data unavailable."));
}
function paretoFront(rows) {
  const ordered = [...rows].sort((a, b) => a.usd - b.usd || b.si - a.si);
  let high = -Infinity;
  return ordered.filter((p) => {
    if (p.si <= high) return false;
    high = p.si;
    return true;
  });
}
// Shared renderer for price-vs-capability charts (the Pareto page and Custom > Price).
// o: shown (priced points), front (frontier), key (score field), isFull, fullY (full range),
// xmax and ymin (user axis inputs as strings), defaultCut (default Y floor), tip(p),
// focus(p) and open(p). Returns the axis and count details the caller shows around the chart.
function paretoPlot(plot, o) {
  const { shown, front, key, isFull, fullY, focus, open } = o;
  const W = plot.clientWidth,
    H = isFull ? Math.max(360, plot.clientHeight) : W < 560 ? 340 : 450,
    left = 48,
    right = W - 28,
    top = 28,
    bottom = H - 36;
  const logs = shown.map((p) => Math.log10(p.usd)),
    scores = shown.map((p) => p[key]);
  const minUsd = Math.min(...shown.map((p) => p.usd));
  const maxUsd = Math.max(...shown.map((p) => p.usd));
  // The axis starts at the cheapest price's decade at most: $0.01 at API prices, down to $0.001
  // with subscription pricing.
  // A point exactly on that decade gets a small pad, so its icon clears the Y axis labels.
  const minLog = Math.log10(minUsd),
    decade = Math.floor(minLog + 1e-9);
  const lo = minLog - decade < 1e-6 ? decade - 0.05 : Math.max(decade, minLog - 0.05);
  // Default view stops at $14 per task; "Full range" (fullY) shows every priced point.
  const fullHi = Math.max(lo + 0.35, Math.log10(maxUsd * 1.18));
  const autoHi = fullY ? fullHi : Math.max(lo + 0.35, Math.min(fullHi, Math.log10(14)));
  const autoMaxLabel = Number((10 ** autoHi).toPrecision(2));

  const userXmax = o.xmax?.trim() ? Number(o.xmax) : NaN;
  const hasCustomX = Number.isFinite(userXmax) && userXmax > 10 ** lo * 1.05;
  const hi = hasCustomX ? Math.log10(userXmax) : autoHi;

  const rawMin = Math.min(...scores);
  const rawMax = Math.max(...scores);
  const defaultCut = o.defaultCut ?? Math.floor(rawMin - 1);
  const autoYmin =
    fullY || rawMax <= defaultCut + 1
      ? Math.floor(rawMin - 1)
      : Math.max(defaultCut, Math.floor(rawMin - 1));
  const userYmin = o.ymin?.trim() ? Number(o.ymin) : NaN;
  const hasCustomY = Number.isFinite(userYmin);
  const ymin = hasCustomY ? userYmin : autoYmin;

  const inRange = shown.filter(
    (p) => p[key] >= ymin && Math.log10(p.usd) <= hi + 1e-9,
  );
  const belowCount = shown.filter((p) => p[key] < ymin).length;
  const aboveXCount = shown.filter((p) => Math.log10(p.usd) > hi + 1e-9).length;
  const ymaxBase = inRange.length ? Math.max(...inRange.map((p) => p[key])) : rawMax;
  // Benchmarks scored close to zero (three decimals) need a tight axis, not one padded by whole points.
  const fine = o.digits >= 3;
  const ymax = fine ? Math.max(ymin + 0.01, ymaxBase + (ymaxBase - ymin) * 0.12) : Math.max(ymin + 2, Math.ceil(ymaxBase + 1));

  const isOverridden = fullY || hasCustomY || hasCustomX;
  const frontInRange = front.filter((p) => p[key] >= ymin && Math.log10(p.usd) <= hi + 1e-9).length;

  const x = (t) => left + ((right - left) * (t - lo)) / (hi - lo),
    y = (t) => bottom - ((bottom - top) * (t - ymin)) / (ymax - ymin);
  const xy = (p) => [x(Math.log10(p.usd)), y(p[key])];
  const iconR = W < 560 ? 11.5 : isFull ? 16 : 15;
  const imgSize = W < 560 ? 14.5 : isFull ? 20 : 19;
  // Logos drawn on their own solid tile (over 55% opaque at 64px) would turn into blank
  // white discs as silhouettes, so they keep their colors on a white inner disc instead.
  const frontSet = new Set(front);
  const compact = W < 560;
  const labelText = (p) =>
    p.e === "standard" ? p.m.name : `${p.m.name} · ${p.e}`;
  // Character width and line height follow the 13.5px label size in pareto.css.
  const charW = compact ? 6.4 : isFull ? 7.5 : 7.15;
  const labelH = compact ? 14.7 : 17;

  // Smart greedy label placement for visible frontier nodes (prefers open space above-left of the rising curve)
  const fPoints = front
    .filter((p) => p[key] >= ymin && Math.log10(p.usd) <= hi + 1e-9)
    .map((p) => {
      const [px, py] = xy(p);
      return { p, px, py };
    });
  const placedBoxes = [];
  const labelLayout = new Map();
  const overlaps = (a, b) =>
    !(a.x2 <= b.x1 || a.x1 >= b.x2 || a.y2 <= b.y1 || a.y1 >= b.y2);
  const hitsIcon = (box, self) =>
    fPoints.some((fp) => {
      if (fp === self) return false;
      const r = iconR + 3;
      return overlaps(box, {
        x1: fp.px - r,
        x2: fp.px + r,
        y1: fp.py - r,
        y2: fp.py + r,
      });
    });

  for (const fp of fPoints) {
    const text = labelText(fp.p);
    const w = Math.max(28, text.length * charW + 4);
    const nearLeft = fp.px < left + 90;
    const nearRight = fp.px > right - 90;
    const base = iconR + 5;
    const candidates = [
      // Prefer above-left on a rising frontier (empty whitespace), flip near edges
      ...(nearLeft
        ? [
            { dx: base, dy: -6, anchor: "start", hx: 6, hy: -2 },
            { dx: base, dy: 12, anchor: "start", hx: 6, hy: 3 },
          ]
        : []),
      ...(nearRight
        ? [
            { dx: -base, dy: -3, anchor: "end", hx: -6, hy: -1 },
            { dx: -base, dy: 14, anchor: "end", hx: -6, hy: 3 },
          ]
        : []),
      { dx: -base, dy: -5, anchor: "end", hx: -6, hy: -2 },
      { dx: base, dy: 11, anchor: "start", hx: 6, hy: 3 },
      { dx: -base, dy: 11, anchor: "end", hx: -6, hy: 3 },
      { dx: base, dy: -6, anchor: "start", hx: 6, hy: -2 },
      { dx: -base, dy: -19, anchor: "end", hx: -6, hy: -4 },
      { dx: base, dy: 25, anchor: "start", hx: 6, hy: 4 },
      { dx: -base - 6, dy: -33, anchor: "end", hx: -6, hy: -4 },
      { dx: base + 6, dy: 38, anchor: "start", hx: 6, hy: 4 },
      { dx: -base - 10, dy: -48, anchor: "end", hx: -6, hy: -4 },
      { dx: base + 10, dy: 52, anchor: "start", hx: 6, hy: 4 },
      { dx: -base - 14, dy: -64, anchor: "end", hx: -6, hy: -4 },
      { dx: base + 14, dy: 68, anchor: "start", hx: 6, hy: 4 },
    ];
    let best = null;
    let bestScore = Infinity;
    for (const c of candidates) {
      const x1 = c.anchor === "end" ? fp.px + c.dx - w : fp.px + c.dx;
      const x2 = x1 + w;
      const y2 = fp.py + c.dy + 2;
      const y1 = y2 - labelH;
      const box = { x1, x2, y1, y2 };
      let penalty = Math.hypot(c.dx, c.dy) * 0.12;
      if (x1 < left + 2 || x2 > right - 2 || y1 < top - 16 || y2 > bottom - 2)
        penalty += 100;
      if (hitsIcon(box, fp)) penalty += 28;
      for (const prev of placedBoxes) {
        if (overlaps(box, prev)) penalty += 32;
      }
      if (penalty < bestScore) {
        bestScore = penalty;
        best = { ...c, box, text, crowded: penalty >= 26 };
      }
    }
    // On narrow mobile screens, keep overlapping labels hidden at rest (they still appear on tap/hover)
    if (!compact || !best.crowded) {
      placedBoxes.push({
        x1: best.box.x1 - 2,
        x2: best.box.x2 + 2,
        y1: best.box.y1 - 2,
        y2: best.box.y2 + 2,
      });
    }
    labelLayout.set(fp.p, best);
  }

  let svg = `<svg width="100%" height="${H}" role="img" aria-label="Score versus geometric mean USD per task. Select a model below for details.">`;
  // Points off the frontier get small lab icons like the frontier's: a lab-color disc with a white
  // logo. Its opacity shows how many of the three prices were measured (the chart key): fully
  // estimated prices are the most transparent, all three measured fully opaque.
  const dotR = compact ? 6.5 : isFull ? 9 : 8.5;
  const dotImg = compact ? 8 : isFull ? 11.5 : 11;
  let dots = "";
  svg += `<defs><clipPath id="pt-icon-clip"><circle cx="0" cy="0" r="${iconR - 3}"/></clipPath><clipPath id="pt-dot-clip"><circle cx="0" cy="0" r="${dotR - 1.6}"/></clipPath><filter id="pt-white" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 1 0"/></filter><clipPath id="pt-area-clip"><rect x="${left - 6}" y="${top - 6}" width="${right - left + 12}" height="${bottom - top + 12}"/></clipPath></defs>`;
  const yTicks = isFull && H > 600 ? 7 : 5;
  for (let i = 0; i <= yTicks; i++) {
    const v = ymin + ((ymax - ymin) * i) / yTicks;
    svg += `<path d="M${left} ${y(v)} H${right}" stroke="#dce0e7"/><text class="pt-axis-tick" x="${left - 8}" y="${y(v) + 4}" text-anchor="end">${num(v, fine ? 3 : ymax - ymin < 12 ? 1 : 0)}</text>`;
  }
  const tickValues = [0.001, 0.002, 0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000];
  let lastTickX = -Infinity;
  const minTickGap = compact ? 48 : 54;
  for (const val of tickValues) {
    const t = Math.log10(val);
    if (t < lo - 0.005 || t > hi + 0.005) continue;
    const tx = x(t);
    if (tx - lastTickX < minTickGap) continue;
    svg += `<text class="pt-axis-tick" x="${tx.toFixed(1)}" y="${H - 9}" text-anchor="middle">$${val}</text>`;
    lastTickX = tx;
  }
  const lineSvg = `<polyline points="${front.map((p) => xy(p).join(",")).join(" ")}" fill="none" stroke="#3d4450" stroke-width="2"/>`;
  // Frontier last; off the frontier, fuller (more measured) icons above emptier ones.
  const nMeasured = (p) => p.measured.filter(Boolean).length;
  const rank = (p) => (frontSet.has(p) ? 4 : nMeasured(p));
  const ordered = inRange.slice().sort((a, b) => rank(a) - rank(b));
  for (const [i, p] of ordered.entries()) {
    const [cx, cy] = xy(p);
    if (frontSet.has(p)) continue;
    const tip = o.tip(p);
    const color = barColor(p.m);
    const n = nMeasured(p);
    const file = iconFile(p.m);
    const inner = 2 * (dotR - 1.6);
    const logo = !file
      ? `<circle cx="0" cy="0" r="${compact ? 1.8 : 2.4}" fill="#ffffff"/>`
      : tileIcons.has(file)
        ? `<circle cx="0" cy="0" r="${dotR - 1.6}" fill="#ffffff"/><image href="icons/${esc(file)}" x="${-inner / 2}" y="${-inner / 2}" width="${inner}" height="${inner}" preserveAspectRatio="xMidYMid meet" clip-path="url(#pt-dot-clip)"/>`
        : `<image href="icons/${esc(file)}" x="${-dotImg / 2}" y="${-dotImg / 2}" width="${dotImg}" height="${dotImg}" preserveAspectRatio="xMidYMid meet" filter="url(#pt-white)"/>`;
    dots += `<g class="pt-dot pt-m${n}" data-point="${i}" transform="translate(${cx.toFixed(2)},${cy.toFixed(2)})"><g class="pt-sicon"><circle class="pt-sdisc" cx="0" cy="0" r="${dotR}" style="fill:${color}"/>${logo}</g><title>${tip}</title></g>`;
  }
  svg += `<g clip-path="url(#pt-area-clip)">${lineSvg}<g class="pt-dots">${dots}</g></g>`;
  for (const [i, p] of ordered.entries()) {
    if (!frontSet.has(p)) continue;
    const [cx, cy] = xy(p);
    const tip = o.tip(p);
    const file = iconFile(p.m);
    const lay = labelLayout.get(p);
    const dist = Math.hypot(lay.dx, lay.dy);
    const ux = lay.dx / (dist || 1),
      uy = (lay.dy - 3) / (dist || 1);
    const hideRest = compact && lay.crowded;
    const leader =
      dist > 22
        ? `<line class="pt-fleader${hideRest ? " pt-fhide" : ""}" x1="${(ux * (iconR + 1)).toFixed(1)}" y1="${(uy * (iconR + 1)).toFixed(1)}" x2="${(lay.dx * 0.86).toFixed(1)}" y2="${(lay.dy - 3).toFixed(1)}" stroke="#8c97a8" stroke-width="0.9" opacity="0.55"/>`
        : "";
    // Darker shades of the lab color for the label text (rest and hover), readable on white.
    const shade = (hex, f) =>
      "#" + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * f).toString(16).padStart(2, "0")).join("");
    // White lab logo on a disc in the lab's own color (barColor, as in the bar charts);
    // tile logos keep their colors on a white inner disc.
    const tile = file && tileIcons.has(file);
    const inner = 2 * (iconR - 3);
    const iconBody = !file
      ? `<circle cx="0" cy="0" r="${compact ? 3 : 3.5}" fill="#ffffff"/>`
      : tile
        ? `<circle cx="0" cy="0" r="${iconR - 3}" fill="#ffffff"/><image href="icons/${esc(file)}" x="${-inner / 2}" y="${-inner / 2}" width="${inner}" height="${inner}" preserveAspectRatio="xMidYMid meet" clip-path="url(#pt-icon-clip)"/>`
        : `<image href="icons/${esc(file)}" x="${-imgSize / 2}" y="${-imgSize / 2}" width="${imgSize}" height="${imgSize}" preserveAspectRatio="xMidYMid meet" filter="url(#pt-white)"/>`;
    svg += `<g class="pt-fnode" data-point="${i}" transform="translate(${cx.toFixed(2)},${cy.toFixed(2)})" tabindex="0" role="button" aria-label="${tip}" style="--hx:${lay.hx}px;--hy:${lay.hy}px;--lc:${shade(barColor(p.m), 0.6)};--lch:${shade(barColor(p.m), 0.45)}">` +
      leader +
      `<g class="pt-ficon"><circle class="pt-fdisc" cx="0" cy="0" r="${iconR}" style="fill:${barColor(p.m)}"/>${iconBody}</g>` +
      `<text class="pt-flabel${hideRest ? " pt-fhide" : ""}" x="${lay.dx.toFixed(1)}" y="${lay.dy.toFixed(1)}" text-anchor="${lay.anchor}">${esc(lay.text)}</text>` +
      `<title>${tip}</title></g>`;
  }
  plot.innerHTML = (svg + "</svg>").replaceAll("pt-area-clip", o.prefix ? "bench-area-clip" : "pt-area-clip").replaceAll("pt-icon-clip", o.prefix ? "bench-icon-clip" : "pt-icon-clip").replaceAll("pt-dot-clip", o.prefix ? "bench-dot-clip" : "pt-dot-clip").replaceAll("pt-white", o.prefix ? "bench-white" : "pt-white");
  const svgEl = plot.querySelector("svg");
  let activeNode = null;
  const setActive = (el) => {
    if (activeNode && activeNode !== el) activeNode.classList.remove("is-active");
    activeNode = el;
    if (el) {
      if (el !== svgEl.lastElementChild) svgEl.appendChild(el);
      el.classList.add("is-active");
    }
  };
  svgEl.onpointerleave = () => setActive(null);
  plot.querySelectorAll(".pt-dot, .pt-fnode").forEach((el) => {
    const p = ordered[el.dataset.point];
    const isNode = el.classList.contains("pt-fnode");
    el.onpointerenter = () => {
      setActive(isNode ? el : null);
      // A hovered small icon is drawn above its neighbours.
      if (!isNode && el !== el.parentNode.lastElementChild) el.parentNode.appendChild(el);
      focus(p);
    };
    el.onfocus = () => {
      if (isNode) setActive(el);
      focus(p);
    };
    el.onblur = () => {
      if (activeNode === el) setActive(null);
    };
    el.onclick = () => open(p);
    if (isNode) {
      el.onkeydown = (ev) => {
        if (ev.key === "Enter" || ev.key === " ") {
          ev.preventDefault();
          open(p);
        }
      };
    }
  });
  return { autoMaxLabel, autoYmin, rawMin, ymin, hi, isOverridden, inRange, belowCount, aboveXCount, frontInRange };
}

// Subscription pricing: every price part divided by the model's subscription subsidy factor
// (efforts.json "subsidy", set in efforts.py). The floor per part and for the blend is $0.001
// here, ten times lower than the API floor, so cheap subsidized efforts do not all pile up at
// $0.01. Labs without a subsidy keep their API prices.
const SUB_FLOOR = 0.001;
// Pricing is one setting shared by the Pareto page, Custom > Price and the model card's effort
// prices: API prices, or a $20 or $100+ subscription (efforts.json "subsidy20" and "subsidy",
// set in efforts.py). Changing it in one place updates the others.
const PRICING = { api: "API pricing", sub20: "$20 subscription", sub100: "$100+ subscription" };
const pricingOptions = (mode) =>
  Object.entries(PRICING)
    .map(([v, t]) => `<option value="${v}"${v === mode ? " selected" : ""}>${t}</option>`)
    .join("");
const pricingSuffix = (mode) =>
  mode === "sub20" ? " on a $20 subscription" : mode === "sub100" ? " on a $100+ subscription" : "";
const subsidyFor = (data, mode) =>
  (mode === "sub20" ? data.subsidy20 : mode === "sub100" ? data.subsidy : null) || {};
let subPricing = "api";
// Sets a pricing menu to the shared mode. The change event refreshes the styled dropdown
// (dropdown.js); the menus' own handlers ignore it because the mode is already current.
function syncPricingMenu(select) {
  if (select && select.value !== subPricing) {
    select.value = subPricing;
    select.dispatchEvent(new Event("change", { bubbles: true }));
  }
}
function setSubPricing(mode) {
  if (mode === subPricing) return;
  subPricing = mode;
  syncPricingMenu(document.querySelector("#pt-sub"));
  if (customState?.price && document.querySelector(".mix-pareto")) customRenderResults();
}
function subscriptionPrice(subsidy, p) {
  const f = (subsidy || {})[p.m.id] || 1;
  if (f === 1 || !p.parts) return { usd: p.usd, parts: p.parts };
  const parts = p.parts.map((x) => (x == null ? null : Math.max(SUB_FLOOR, x / f)));
  return {
    usd: parts.includes(null) ? p.usd : Math.max(SUB_FLOOR, Math.cbrt(parts[0] * parts[1] * parts[2])),
    parts,
  };
}

async function pareto() {
  app.innerHTML = "<p>Loading effort comparisons…</p>";
  let data;
  try {
    data = await loadEfforts();
  } catch {
    if (route === "pareto")
      app.textContent = "Could not load effort data. Please reload.";
    return;
  }
  if (route !== "pareto") return;
  const aa = displayScales().aa,
    all = [];
  for (const m of M.filter((m) => m.ranked)) {
    const info = data.models[m.id];
    if (!info) continue;
    const add = (e, p) =>
      all.push({
        ...p,
        m,
        e,
        aa: aa?.convert(p.si),
        estimated:
          e === "standard" || p.observed.length < Object.keys(p.values).length,
      });
    for (const [e, p] of Object.entries(info.profiles)) add(e, p);
    if (!Object.keys(info.profiles).length || info.usd)
      add("standard", { ...info, si: m.si });
  }
  // API and $20 / $100+ subscription prices for each point; draw() picks one by the menu.
  for (const p of all) {
    p.api = { usd: p.usd, parts: p.parts };
    p.sub20 = subscriptionPrice(data.subsidy20, p);
    p.sub100 = subscriptionPrice(data.subsidy, p);
  }
  const levels = [
    "low",
    "medium",
    "high",
    "xhigh",
    "max",
    "minimal",
    "none",
    "persistent",
    "standard",
  ];
  const c = data.coverage;
  app.innerHTML = `<section class="pareto">
    <div class="eyebrow">Experimental</div><h1>Cost vs. capability</h1>
    <p>Compare models by reasoning effort. Cost per task is the geometric mean of Vals, Artificial Analysis and GameFeel. The frontier shows the highest SI at each budget.</p>
    <div class="pt-tools"><input type="search" placeholder="Search models" aria-label="Search models" id="pt-search">
    <select aria-label="Reasoning effort" id="pt-level"><option value="">All efforts</option>${levels.map((e) => `<option value="${e}">${effortLabel(e)}</option>`).join("")}</select>
    <select aria-label="Chart scale" id="pt-scale"><option value="si">SI</option><option value="aa">SI, AA-style</option></select>
    <select id="pt-cost" aria-label="Price coverage"><option value="0">Include fully estimated</option><option value="1">1+ reported prices</option><option value="3">All 3 prices reported</option></select>
    <select id="pt-sub" aria-label="Pricing" title="API prices, or prices divided by each lab's subscription subsidy">${pricingOptions(subPricing)}</select>
    <label><input id="pt-front" type="checkbox"> Frontier only</label>
    <label><input id="pt-open" type="checkbox"> Open weights</label></div>
    <div class="pt-stage"><div class="pt-key"><b id="pt-axis"></b><span class="pt-key-measured" title="How many of the three prices (Vals, AA, GameFeel) were measured rather than estimated. Fully estimated prices are the most transparent.">Prices measured${[3, 2, 1, 0].map((n) => `<span><svg class="pt-m${n}" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><circle cx="6" cy="6" r="5.5" fill="#3d4a63"/></svg>${n}/3</span>`).join("")}</span><span class="pt-green">━ Frontier</span><button type="button" id="pt-fs" class="pt-fs-btn" aria-pressed="false" title="Toggle fullscreen"><svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4"/></svg><span>Fullscreen</span></button></div>
    <div id="pt-plot"></div><div class="pt-x" id="pt-xlabel">Geometric mean USD per task · log scale</div>
    <div class="pt-axes" aria-label="Axis range">
      <label>Y min <input id="pt-ymin" type="number" step="1" placeholder="Auto" aria-label="Minimum Y axis value"></label>
      <label>X max ($) <input id="pt-xmax" type="number" min="0.002" step="any" placeholder="Auto" aria-label="Maximum USD per task"></label>
      <button type="button" id="pt-range-btn" class="pt-range-btn">Full range</button>
    </div>
    <div id="pt-focus"></div></div>
    <div id="pt-count" aria-live="polite"></div>
    <details class="how"><summary>How estimates work</summary>
    <p>A point is one model at one effort. We use measured scores and prices wherever they exist and estimate the rest. Measured results are never changed.</p>
    <h4>Scores</h4>
    <ul>
      <li>${c.covered.toLocaleString()} of ${c.total.toLocaleString()} SI results state their effort, and ${c.paired} cover more than one. Only efforts seen for that model appear, and names vary by provider.</li>
      <li>A missing score is estimated from how much scores usually drop at that effort.</li>
      <li>If the model has at least three benchmarks measured at both efforts and its scores do drop, its own average drop counts for 75% and other models’ for 25%. Otherwise we use other models only, and at least three of them.</li>
      <li>“Reported SI” means the effort isn’t stated, so its price match is approximate.</li>
      <li>AA-style only rescales SI. It doesn’t depend on price.</li>
    </ul>
    <h4>Prices</h4>
    <ul>
      <li>Cost per task is the geometric mean of three sources: ∛(Vals × AA × GameFeel).</li>
      <li>A missing price is estimated from at least five other models with prices in both sources. If that fails, we scale the same model’s price at another effort. Models we can’t price stay off the chart.</li>
      <li>Missing prices never count as free. Free tiers count as $0.01 per task, or $0.001 with subscription pricing.</li>
      <li>Sources use different tasks and billing, so sparse or estimated prices can move the frontier.</li>
    </ul>
    <h4>Subscription pricing</h4>
    <p>API prices are divided by how much cheaper the lab’s subscription is. Labs not listed stay at API prices.</p>
    <div class="scroll"><table><thead><tr><th>Lab or model</th><th>$20 plan</th><th>$100+ plan</th></tr></thead><tbody>${[
      ["Anthropic", 50, 50], ["Opus 5.5", 58.7, 58.7], ["Fable models", 2, 20],
      ["OpenAI", 10, 20], ["GPT-6.3 Astra", 22.5, 45], ["GPT-6 Luna, GPT-6.1 Terra", 12.5, 25], ["GPT-6.2 Sol and Terra", 7.5, 15],
      ["Google", 12, 24], ["Mistral", 17.5, 17.5], ["DeepSeek", 4.5, 4.5], ["Meta (also its $5 plan)", 1.3, 3], ["xAI", 20, 80],
    ].map(([n, a, b]) => `<tr><td>${n}</td><td>${a}×</td><td>${b}×</td></tr>`).join("")}</tbody></table></div>
    ${exact([
      "Score drops are measured in log odds divided by benchmark slope, from the best paired run. We average within each other model, then across models, on the same benchmark when three or more have it and across benchmarks otherwise.",
      "SI uses the regular weights and curves. The strongest fitted effort gets the available anchor ECI, and other efforts shift by their difference in SI. AECI is fitted with AECI benchmark midpoints.",
      "Price sources are Vals Index v2, the AA Intelligence Index (v5.1 where available) and GameFeel task prices.",
      "Estimated prices use the median ratio between sources at matched efforts, combined by median. Other benchmark costs are used only if the three sources give no usable comparison. The $0.01 floor applies to each source.",
      "GameFeel prices measured on a subscription already include a 3.5× discount. For labs in the table we multiply them by 3.5 to get back to API level, then divide by the lab’s factor like every other price. Other labs keep their listed price.",
    ])}
    </details>
    <div id="pt-list"></div></section>`;
  const plot = $("#pt-plot");
  const stage = $(".pt-stage");
  const yminInput = $("#pt-ymin");
  const xmaxInput = $("#pt-xmax");
  const rangeBtn = $("#pt-range-btn");
  const fsBtn = $("#pt-fs");
  let fullY = false;
  let lastScale = $("#pt-scale").value;
  let isFull = false;

  const fsExpandIcon =
    '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4"/></svg>';
  const fsCollapseIcon =
    '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 2v4H2M14 6h-4V2M10 14v-4h4M2 10h4v4"/></svg>';

  // Full screen brings the chart's controls and counts along: they move into the stage and
  // back to their places on exit, keeping their handlers.
  const tools = $(".pt-tools"),
    count = $("#pt-count");
  function setFullscreen(next) {
    isFull = Boolean(next);
    if (isFull) {
      stage.prepend(tools);
      stage.append(count);
    } else {
      stage.before(tools);
      stage.after(count);
    }
    stage.classList.toggle("is-fullscreen", isFull);
    document.body.classList.toggle("pt-lock", isFull);
    fsBtn.setAttribute("aria-pressed", String(isFull));
    fsBtn.innerHTML = isFull
      ? `${fsCollapseIcon}<span>Exit</span>`
      : `${fsExpandIcon}<span>Fullscreen</span>`;
    requestAnimationFrame(draw);
  }
  const onKeyDown = (ev) => {
    if (ev.key === "Escape" && isFull && !modal.open) {
      ev.preventDefault();
      setFullscreen(false);
    }
  };
  document.addEventListener("keydown", onKeyDown);
  fsBtn.onclick = () => setFullscreen(!isFull);

  function draw() {
    const key = $("#pt-scale").value;
    const mode = $("#pt-sub").value;
    subPricing = mode;
    for (const p of all) Object.assign(p, p[mode]);
    $("#pt-xlabel").textContent =
      "Geometric mean USD per task" + pricingSuffix(mode) + " · log scale";
    if (key !== lastScale) {
      lastScale = key;
      yminInput.value = "";
      fullY = false;
    }
    const filtered = all.filter(
      (p) =>
        p.m.name
          .toLowerCase()
          .includes($("#pt-search").value.trim().toLowerCase()) &&
        (!$("#pt-level").value || p.e === $("#pt-level").value) &&
        (!$("#pt-open").checked || p.m.open) &&
        p.measured.filter(Boolean).length >= Number($("#pt-cost").value),
    );
    const priced = filtered.filter((p) => p.usd > 0),
      front = paretoFront(priced);
    const rows = ($("#pt-front").checked ? front : filtered)
      .slice()
      .sort((a, b) => b.si - a.si);
    const shown = rows.filter((p) => p.usd > 0);
    $("#pt-axis").textContent =
      key === "si" ? "Singularity Index" : "SI, AA-style";
    const open = (p) => inspect(p.m.id, p.e);
    function summary(p) {
      const cost =
        p.basis === "Measured"
          ? "Measured"
          : p.usd
            ? "Est. cost (" + p.measured.filter(Boolean).length + "/3 measured)"
            : "No average";
      return `<span>${identity(p.m)}<small>${effortLabel(p.e)} ${p.estimated ? "· " + (p.e === "standard" ? "Effort unknown" : "Est. SI") : ""} ${p.values && Object.keys(p.values).length < p.m.n ? "· Partial (" + Object.keys(p.values).length + "/" + p.m.n + ")" : ""} ${front.includes(p) ? "<em>Frontier</em>" : ""}</small></span>
      <span class="pt-nums"><b>${num(p.si, 2)} SI</b> · ${num(p.aa, 1)} AA-style<small>${p.usd ? dollars(p.usd) + "/task · " : ""}${cost}</small></span>`;
    }
    function focus(p) {
      const node = $("#pt-focus");
      if (!p) { node.innerHTML = ""; return; }
      const stat = (label, value, note, main) =>
        `<span class="pf-stat${main ? " main" : ""}"><small>${label}</small><b>${value}</b>${note ? `<small>${note}</small>` : ""}</span>`;
      const known = p.measured.filter(Boolean).length;
      const partial = p.values && Object.keys(p.values).length < p.m.n
        ? "Partial, " + Object.keys(p.values).length + "/" + p.m.n : "";
      const tags = [p.e === "standard" ? "Effort unknown" : effortLabel(p.e), partial, front.includes(p) ? "Frontier" : ""].filter(Boolean).join(" · ");
      node.innerHTML = `<button class="pf" aria-label="Open ${esc(p.m.name)}"><span class="pf-id">${identity(p.m)}<small>${tags}</small></span>` +
        stat("SI", num(p.si, 2), p.estimated ? (p.e === "standard" ? "reported" : "estimated") : "", true) +
        stat("AA-style", num(p.aa, 1), "", true) +
        stat("Cost per task", p.usd ? dollars(p.usd) : "—", !p.usd ? "no average" : known === 3 ? "measured" : known + " of 3 measured", true) +
        ["Vals", "AA", "GameFeel"].map((name, i) =>
          stat(name, p.parts[i] == null ? "—" : dollars(p.parts[i]), p.parts[i] == null ? "" : p.measured[i] ? "measured" : "estimated")).join("") +
        "</button>";
      node.firstChild.onclick = () => open(p);
    }
    focus(shown[0]);
    $("#pt-list").innerHTML = rows
      .map((p) => `<button class="pt-row">${summary(p)}</button>`)
      .join("");
    Array.from($("#pt-list").children).forEach((el, i) => {
      el.onclick = () => open(rows[i]);
      el.title = costParts(rows[i]);
      el.onfocus = () => focus(rows[i]);
    });
    if (!shown.length) {
      $("#pt-count").textContent =
        `0 plotted · 0 on the frontier · ${rows.length} without cost data`;
      plot.innerHTML = "<p>No matching prices. Try including fully estimated costs.</p>";
      return;
    }
    const r = paretoPlot(plot, {
      shown,
      front,
      key,
      isFull,
      fullY,
      xmax: xmaxInput.value,
      ymin: yminInput.value,
      // Default floor: 150 SI, or its AA-style equivalent on the AA-style scale.
      defaultCut: key === "si" ? 150 : aa ? Math.floor(aa.convert(150)) : null,
      tip: (p) =>
        `${esc(p.m.name)} · ${effortLabel(p.e)} · ${num(p.si, 2)} SI · ${num(p.aa, 1)} AA-style · ${dollars(p.usd)}/task${pricingSuffix(mode)}${p.estimated || p.basis !== "Measured" ? " · Estimate" : ""}`,
      focus,
      open,
    });
    xmaxInput.placeholder = `Auto $${r.autoMaxLabel}`;
    yminInput.placeholder = fullY ? String(Math.floor(r.rawMin - 1)) : String(r.autoYmin);
    rangeBtn.textContent = r.isOverridden ? "Reset axes" : "Full range";
    const countParts = [
      `${r.inRange.length}${r.inRange.length < shown.length ? " of " + shown.length : ""} plotted`,
      `${r.frontInRange} on the frontier`,
    ];
    if (r.belowCount)
      countParts.push(`${r.belowCount} below ${num(r.ymin, 0)} ${key === "si" ? "SI" : "AA-style"}`);
    if (r.aboveXCount)
      countParts.push(`${r.aboveXCount} above $${Number((10 ** r.hi).toPrecision(2))}`);
    if (rows.length - shown.length > 0)
      countParts.push(`${rows.length - shown.length} without cost data`);
    $("#pt-count").textContent = countParts.join(" · ");
  }
  $(".pt-tools").onchange = (ev) => {
    if (ev.target.id !== "pt-search") draw();
  };
  $("#pt-search").oninput = draw;
  yminInput.oninput = () => {
    fullY = false;
    draw();
  };
  xmaxInput.oninput = draw;
  rangeBtn.onclick = () => {
    const custom = fullY || yminInput.value.trim() || xmaxInput.value.trim();
    if (custom) {
      fullY = false;
      yminInput.value = "";
      xmaxInput.value = "";
    } else {
      fullY = true;
    }
    draw();
  };
  draw();
  let width = plot.clientWidth;
  let height = plot.clientHeight;
  const observer = new ResizeObserver(() => {
    if (!plot.isConnected) {
      document.removeEventListener("keydown", onKeyDown);
      document.body.classList.remove("pt-lock");
      return observer.disconnect();
    }
    if (width !== plot.clientWidth || (isFull && height !== plot.clientHeight)) {
      width = plot.clientWidth;
      height = plot.clientHeight;
      draw();
    }
  });
  observer.observe(plot);
}
