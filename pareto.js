// Experimental only. Keep the published model objects and charts untouched.
let effortData, effortRequest;
function loadEfforts() {
  return (effortRequest ||= fetch("data/efforts.json?v=5")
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
      H = W < 560 ? 310 : 410,
      left = 44,
      right = W - 28,
      top = 18,
      bottom = H - 35;
    const logs = shown.map((p) => Math.log10(p.usd)),
      scores = shown.map((p) => p[key]);
    const lo = Math.max(-2, Math.floor(Math.min(...logs) - 0.02)),
      hi = Math.ceil(Math.max(...logs) + 0.02);
    const ymin = Math.floor(Math.min(...scores) - 1),
      ymax = Math.ceil(Math.max(...scores) + 1);
    const x = (t) => left + ((right - left) * (t - lo)) / (hi - lo),
      y = (t) => bottom - ((bottom - top) * (t - ymin)) / (ymax - ymin);
    const xy = (p) => [x(Math.log10(p.usd)), y(p[key])];
    let svg = `<svg width="100%" height="${H}" role="img" aria-label="Score versus geometric mean USD per task. Select a model below for details.">`;
    for (let i = 0; i <= 5; i++) {
      const v = ymin + ((ymax - ymin) * i) / 5;
      svg += `<path d="M${left} ${y(v)} H${right}" stroke="#dce0e7"/><text x="${left - 8}" y="${y(v) + 4}" text-anchor="end">${num(v, ymax - ymin < 10 ? 1 : 0)}</text>`;
    }
    for (
      let t = lo;
      t <= hi;
      t += Math.max(1, Math.ceil(((hi - lo) * 52) / (right - left)))
    ) {
      svg += `<text x="${x(t)}" y="${H - 9}" text-anchor="middle">$${Number((10 ** t).toPrecision(2))}</text>`;
    }
    svg += `<polyline points="${front.map((p) => xy(p).join(",")).join(" ")}" fill="none" stroke="#068570" stroke-width="2"/>`;
    const ordered = shown
      .slice()
      .sort((a, b) => Number(front.includes(a)) - Number(front.includes(b)));
    for (const [i, p] of ordered.entries()) {
      const [cx, cy] = xy(p),
        f = front.includes(p),
        color = f ? "#068570" : "#3657cd";
      svg += `<circle data-point="${i}" cx="${cx}" cy="${cy}" r="${f ? 6 : W < 560 ? 3 : 4.5}" stroke="${color}" fill="${p.basis !== "Measured" ? "white" : color}" stroke-width="2" opacity="${f ? 1 : 0.6}"><title>${esc(p.m.name)} · ${effortLabel(p.e)} · ${num(p.si, 2)} SI · ${num(p.aa, 1)} AA-style · ${dollars(p.usd)}/task${p.estimated || p.basis !== "Measured" ? " · Estimate" : ""}</title></circle>`;
    }
    plot.innerHTML = svg + "</svg>";
    plot.querySelectorAll("circle").forEach((el) => {
      const p = ordered[el.dataset.point];
      el.onpointerenter = () => focus(p);
      el.onclick = () => open(p);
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
