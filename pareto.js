// Experimental only. Keep the published model objects and charts untouched.
let effortData, effortRequest;
function loadEfforts() {
  return (effortRequest ||= fetch("data/efforts.json?v=7")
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
const dollars = (x) => (x == null ? "—" : "$" + num(x, x > 0.01 && x < 0.1 ? 3 : 2));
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
function effortMenu(id, selected) {
  const host = modal.querySelector("#effortMenu");
  loadEfforts()
    .then((data) => {
      if (!host.isConnected) return;
      const info = data.models[id],
        levels = Object.keys(info?.profiles || {});
      if (!levels.length) {
        host.textContent =
          "No explicit reasoning effort reported." +
          (info?.usd ? " " + costParts(info) : "");
        return;
      }
      const p = info.profiles[selected];
      host.innerHTML =
        `<div><label for="reasoning">Reasoning effort</label>
      <select id="reasoning">${["standard", ...levels].map((e) => `<option value="${e}" ${e === selected ? "selected" : ""}>${effortLabel(e)}</option>`).join("")}</select>
      ${p ? '<span class="exp-tag">Experimental</span>' : ''}</div>` +
        (p
          ? `<small>${p.observed.length} measured · ${Object.keys(p.values).length - p.observed.length} estimated · ${map.get(id).n - Object.keys(p.values).length} unavailable
      ${p.usd ? " · " + dollars(p.usd) + "/task " + (p.basis === "Measured" ? "(measured)" : "(estimate)") : ""}</small><small>${costParts(p)}</small>`
          : info.usd
            ? `<small>Unspecified effort · ${costParts(info)}</small>`
            : "");
      host.querySelector("select").onchange = (ev) =>
        inspect(id, ev.target.value);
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
    <select id="pt-cost" aria-label="Price coverage"><option value="1">1+ reported prices</option><option value="3">All 3 prices reported</option><option value="0">Include fully estimated</option></select>
    <label><input id="pt-front" type="checkbox"> Frontier only</label></div>
    <div class="pt-stage"><div class="pt-key"><b id="pt-axis"></b><span>● All costs measured</span><span>○ Estimated cost</span><span class="pt-green">━ Frontier</span></div>
    <div id="pt-plot"></div><div class="pt-x">Geometric mean USD per task · log scale</div>
    <div id="pt-focus"></div></div>
    <div id="pt-count" aria-live="polite"></div>
    <details><summary>How estimates work</summary>
    <p>Of ${c.total.toLocaleString()} SI results, ${c.covered.toLocaleString()} have an explicit effort and ${c.paired} have multiple efforts. Only settings seen for that model appear. Effort names vary by provider.</p>
    <p>We use the best measured result at each effort. For missing results we measure the loss from the best paired run in log odds divided by benchmark slope. We average within each other model, then across models. We use at least three peers on the same benchmark or pool across benchmarks. Without enough peers we omit the result.</p>
    <p>SI uses the regular weights and curves. The strongest fitted effort gets the available anchor ECI. Other ECI estimates shift by the difference in SI. AECI is an estimate fitted using AECI benchmark midpoints. AA-style rescales SI, independent of price.</p>
    <p>Cost per task = ∛(Vals × AA × GameFeel). Free tiers count as USD 0.01 per task. The same floor applies to each source, including estimates. Missing prices are never treated as free. We use Vals Index v2, AA Intelligence Index (v5.1 where available) and GameFeel task prices, including subscription rates. Task mixes and billing differ.</p><p>For a missing price we take median source-to-source ratios on matched efforts from at least five other models. We combine predictions by median, using other benchmark costs only if the three sources give no usable comparison. If necessary, we adjust another effort of the same model using median price ratios from at least five peers. Unpriced entries stay off the plot. Reported SI pairs the regular score with an unspecified effort and is flagged as approximate. Sparse or estimated results can move the frontier.</p></details>
    <div id="pt-list"></div></section>`;
  const plot = $("#pt-plot");
  function draw() {
    const key = $("#pt-scale").value;
    const filtered = all.filter(
      (p) =>
        p.m.name
          .toLowerCase()
          .includes($("#pt-search").value.trim().toLowerCase()) &&
        (!$("#pt-level").value || p.e === $("#pt-level").value) &&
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
    $("#pt-count").textContent =
      `${shown.length} plotted · ${front.length} on the frontier · ${rows.length - shown.length} without cost data`;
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
      node.innerHTML = p ? `<button class="pt-row">${summary(p)}</button>` : "";
      if (p) {
        node.firstChild.insertAdjacentHTML(
          "beforeend",
          '<small class="pt-parts">' + costParts(p) + "</small>",
        );
        node.firstChild.onclick = () => open(p);
      }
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
      plot.innerHTML = "<p>No matching prices. Try including fully estimated costs.</p>";
      return;
    }
    const W = plot.clientWidth,
      H = W < 560 ? 340 : 450,
      left = 46,
      right = W - 28,
      top = 28,
      bottom = H - 36;
    const logs = shown.map((p) => Math.log10(p.usd)),
      scores = shown.map((p) => p[key]);
    const lo = Math.max(-2, Math.floor(Math.min(...logs) - 0.02)),
      hi = Math.ceil(Math.max(...logs) + 0.02);
    const ymin = Math.floor(Math.min(...scores) - 1),
      ymax = Math.ceil(Math.max(...scores) + 1);
    const x = (t) => left + ((right - left) * (t - lo)) / (hi - lo),
      y = (t) => bottom - ((bottom - top) * (t - ymin)) / (ymax - ymin);
    const xy = (p) => [x(Math.log10(p.usd)), y(p[key])];
    const iconR = W < 560 ? 8 : 10;
    const imgSize = W < 560 ? 10.5 : 12.5;
    const frontSet = new Set(front);
    const compact = W < 560;
    const labelText = (p) =>
      p.e === "standard" ? p.m.name : `${p.m.name} · ${p.e}`;
    const charW = compact ? 4.5 : 5.05;
    const labelH = compact ? 10.5 : 12;

    // Smart greedy label placement for frontier nodes (prefers open space above-left of the rising curve)
    const fPoints = front.map((p) => {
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
    svg += `<defs><clipPath id="pt-icon-clip"><circle cx="0" cy="0" r="${iconR - 1.5}"/></clipPath></defs>`;
    for (let i = 0; i <= 5; i++) {
      const v = ymin + ((ymax - ymin) * i) / 5;
      svg += `<path d="M${left} ${y(v)} H${right}" stroke="#dce0e7"/><text class="pt-axis-tick" x="${left - 8}" y="${y(v) + 4}" text-anchor="end">${num(v, ymax - ymin < 10 ? 1 : 0)}</text>`;
    }
    for (
      let t = lo;
      t <= hi;
      t += Math.max(1, Math.ceil(((hi - lo) * 52) / (right - left)))
    ) {
      svg += `<text class="pt-axis-tick" x="${x(t)}" y="${H - 9}" text-anchor="middle">$${Number((10 ** t).toPrecision(2))}</text>`;
    }
    svg += `<polyline points="${front.map((p) => xy(p).join(",")).join(" ")}" fill="none" stroke="#068570" stroke-width="2"/>`;
    const ordered = shown
      .slice()
      .sort((a, b) => Number(frontSet.has(a)) - Number(frontSet.has(b)));
    for (const [i, p] of ordered.entries()) {
      const [cx, cy] = xy(p);
      const isFront = frontSet.has(p);
      const tip = `${esc(p.m.name)} · ${effortLabel(p.e)} · ${num(p.si, 2)} SI · ${num(p.aa, 1)} AA-style · ${dollars(p.usd)}/task${p.estimated || p.basis !== "Measured" ? " · Estimate" : ""}`;
      if (!isFront) {
        svg += `<circle class="pt-dot" data-point="${i}" cx="${cx}" cy="${cy}" r="${compact ? 3 : 4.5}" stroke="#3657cd" fill="${p.basis !== "Measured" ? "white" : "#3657cd"}" stroke-width="2" opacity="0.58"><title>${tip}</title></circle>`;
      } else {
        const file = iconFile(p.m);
        const lay = labelLayout.get(p);
        const dist = Math.hypot(lay.dx, lay.dy);
        const ux = lay.dx / (dist || 1),
          uy = (lay.dy - 3) / (dist || 1);
        const hideRest = compact && lay.crowded;
        const measured = p.basis === "Measured";
        const leader =
          dist > 22
            ? `<line class="pt-fleader${hideRest ? " pt-fhide" : ""}" x1="${(ux * (iconR + 1)).toFixed(1)}" y1="${(uy * (iconR + 1)).toFixed(1)}" x2="${(lay.dx * 0.86).toFixed(1)}" y2="${(lay.dy - 3).toFixed(1)}" stroke="#8c97a8" stroke-width="0.9" opacity="0.55"/>`
            : "";
        const iconBody = file
          ? `<image href="icons/${esc(file)}" x="${-imgSize / 2}" y="${-imgSize / 2}" width="${imgSize}" height="${imgSize}" preserveAspectRatio="xMidYMid meet" clip-path="url(#pt-icon-clip)"/>`
          : `<circle cx="0" cy="0" r="${compact ? 3 : 3.5}" fill="#068570"/>`;
        svg += `<g class="pt-fnode" data-point="${i}" transform="translate(${cx.toFixed(2)},${cy.toFixed(2)})" tabindex="0" role="button" aria-label="${tip}" style="--hx:${lay.hx}px;--hy:${lay.hy}px">` +
          leader +
          `<g class="pt-ficon"><circle cx="0" cy="0" r="${iconR}" fill="${measured ? "#e3f3ef" : "#ffffff"}" stroke="#068570" stroke-width="${measured ? 2 : 1.6}"/>${iconBody}</g>` +
          `<text class="pt-flabel${hideRest ? " pt-fhide" : ""}" x="${lay.dx.toFixed(1)}" y="${lay.dy.toFixed(1)}" text-anchor="${lay.anchor}">${esc(lay.text)}</text>` +
          `<title>${tip}</title></g>`;
      }
    }
    plot.innerHTML = svg + "</svg>";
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
  }
  $(".pt-tools").onchange = (ev) => {
    if (ev.target.id !== "pt-search") draw();
  };
  $("#pt-search").oninput = draw;
  draw();
  let width = plot.clientWidth;
  const observer = new ResizeObserver(() => {
    if (!plot.isConnected) return observer.disconnect();
    if (width !== plot.clientWidth) {
      width = plot.clientWidth;
      draw();
    }
  });
  observer.observe(plot);
}
