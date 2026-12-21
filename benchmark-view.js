// Fullscreen Bar & Pareto chart views for individual benchmark cards.
(function () {
  let bvDialog = null;

  function ensureDialog() {
    if (bvDialog && bvDialog.isConnected) return bvDialog;
    bvDialog = document.createElement("dialog");
    bvDialog.id = "benchViewDialog";
    bvDialog.className = "bv-dialog";
    bvDialog.setAttribute("aria-label", "Benchmark fullscreen chart");
    document.body.appendChild(bvDialog);
    return bvDialog;
  }

  const barIcon =
    '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M3 13V9M8 13V5M13 13V2"/></svg>';
  const paretoIcon =
    '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 13h12M2 13V2"/><path d="M4 10l3-3 3-1 4-3"/></svg>';

  function openBenchmarkView(bench, pts, initialMode) {
    const dlg = ensureDialog();
    const scoreRows = pts
      .filter(([m, p]) => m && p != null && Number.isFinite(p))
      .map(([m, p]) => ({
        ...m,
        benchmarkPct: 100 * p,
      }))
      .sort((a, b) => b.benchmarkPct - a.benchmarkPct);

    const state = {
      mode: initialMode || "bars",
      search: "",
      limit: scoreRows.length > 15 ? "15" : "all",
      onePerLab: false,
      openOnly: false,
      yStart: "",
      xMax: "",
      yMin: "",
      fullY: false,
      pricing: typeof subPricing !== "undefined" ? subPricing : "api",
    };

    const noteText =
      (bench.categories || []).join(" · ") +
      (bench.description ? " — " + bench.description : "");

    dlg.innerHTML =
      '<div class="bv-head">' +
        '<div class="bv-brand">' +
          '<img src="mark.svg?v=5" alt="">' +
          '<div class="bv-title-wrap">' +
            "<h2>" + esc(bench.name) + "</h2>" +
            "<p>" + esc(noteText) + "</p>" +
          "</div>" +
        "</div>" +
        '<div class="bv-tabs" role="tablist" aria-label="Chart type">' +
          '<button type="button" class="bv-tab" role="tab" data-mode="bars" aria-selected="false">Bar chart</button>' +
          '<button type="button" class="bv-tab" role="tab" data-mode="pareto" aria-selected="false">Pareto chart</button>' +
        "</div>" +
        '<button type="button" class="bv-close" aria-label="Close fullscreen chart">Close</button>' +
      "</div>" +
      '<div class="bv-controls"></div>' +
      '<div class="bv-stage"></div>' +
      '<div class="bv-foot">' +
        "<b>singularityindex.xyz</b>" +
        '<span class="bv-foot-note"></span>' +
      "</div>";

    const controls = dlg.querySelector(".bv-controls");
    const stage = dlg.querySelector(".bv-stage");
    const footNote = dlg.querySelector(".bv-foot-note");
    const tabs = [...dlg.querySelectorAll(".bv-tab")];

    dlg.querySelector(".bv-close").onclick = () => dlg.close();
    tabs.forEach((btn) => {
      btn.onclick = () => {
        if (state.mode === btn.dataset.mode) return;
        state.mode = btn.dataset.mode;
        renderMode();
      };
    });

    function openModel(id) {
      dlg.close();
      inspect(id);
    }

    function filteredBars() {
      const q = state.search.trim().toLowerCase();
      let list = scoreRows.filter((r) => {
        if (state.openOnly && !r.open) return false;
        if (!q) return true;
        return (r.name + " " + r.lab + " " + r.id).toLowerCase().includes(q);
      });
      if (state.onePerLab) {
        const seen = new Set();
        list = list.filter((r) => {
          if (seen.has(r.lab)) return false;
          seen.add(r.lab);
          return true;
        });
      }
      const total = list.length;
      if (state.limit !== "all") {
        list = list.slice(0, Number(state.limit));
      }
      return { shown: list, total };
    }

    function renderBars() {
      const limitOpts = [
        ["15", "Top 15"],
        ["25", "Top 25"],
        ["40", "Top 40"],
        ["all", "All (" + scoreRows.length + ")"],
      ];
      controls.innerHTML =
        '<input type="search" id="bv-search" placeholder="Filter models" aria-label="Filter models" value="' + esc(state.search) + '">' +
        '<label>Show <select id="bv-limit" aria-label="Models shown">' +
          limitOpts
            .map(([v, label]) => '<option value="' + v + '"' + (state.limit === v ? " selected" : "") + ">" + label + "</option>")
            .join("") +
        "</select></label>" +
        '<button type="button" id="bv-onelab" aria-pressed="' + state.onePerLab + '">One per lab</button>' +
        '<label><input type="checkbox" id="bv-open"' + (state.openOnly ? " checked" : "") + "> Open weights</label>" +
        '<label>Y start (%) <input type="number" id="bv-ystart" step="any" placeholder="Auto" value="' + esc(state.yStart) + '"></label>' +
        '<button type="button" id="bv-yreset">Auto</button>' +
        '<span class="bv-meta" id="bv-meta"></span>';

      const drawBars = () => {
        const { shown, total } = filteredBars();
        const meta = controls.querySelector("#bv-meta");
        meta.textContent =
          shown.length + " of " + total + " models" + (scoreRows.length !== total ? " (" + scoreRows.length + " total)" : "");
        footNote.textContent = "Normalized benchmark score (%) · Best results on the right · Click any bar to inspect model";

        if (!shown.length) {
          stage.innerHTML = '<div class="bv-empty">No models match these filters.</div>';
          return;
        }
        const slot = "bv_" + bench.id;
        if (state.yStart !== "" && Number.isFinite(Number(state.yStart))) {
          yStarts.set(slot + "benchmarkPct", Number(state.yStart));
        } else {
          yStarts.delete(slot + "benchmarkPct");
        }
        stage.innerHTML = vertical(shown, "benchmarkPct", "", slot, {
          metricLabel: bench.name,
        });
        // Wire bar clicks to open the model card cleanly (closing fullscreen overlay first)
        stage.onclick = (ev) => {
          const target = ev.target.closest("[data-id]");
          if (target) {
            ev.preventDefault();
            ev.stopPropagation();
            openModel(target.dataset.id);
          }
        };
      };

      controls.querySelector("#bv-search").oninput = (e) => {
        state.search = e.target.value;
        drawBars();
      };
      controls.querySelector("#bv-limit").onchange = (e) => {
        state.limit = e.target.value;
        drawBars();
      };
      controls.querySelector("#bv-onelab").onclick = (e) => {
        state.onePerLab = !state.onePerLab;
        e.currentTarget.setAttribute("aria-pressed", String(state.onePerLab));
        drawBars();
      };
      controls.querySelector("#bv-open").onchange = (e) => {
        state.openOnly = e.target.checked;
        drawBars();
      };
      controls.querySelector("#bv-ystart").oninput = (e) => {
        state.yStart = e.target.value;
        drawBars();
      };
      controls.querySelector("#bv-yreset").onclick = () => {
        state.yStart = "";
        controls.querySelector("#bv-ystart").value = "";
        drawBars();
      };

      drawBars();
    }

    async function renderPareto() {
      controls.innerHTML =
        '<input type="search" id="bv-search" placeholder="Filter models" aria-label="Filter models" value="' + esc(state.search) + '">' +
        '<label>Pricing <select id="bv-pricing" aria-label="Pricing">' + pricingOptions(state.pricing) + "</select></label>" +
        '<label><input type="checkbox" id="bv-open"' + (state.openOnly ? " checked" : "") + "> Open weights</label>" +
        '<label>Y min (%) <input type="number" id="bv-ymin" step="any" placeholder="Auto" value="' + esc(state.yMin) + '"></label>' +
        '<label>X max ($) <input type="number" id="bv-xmax" min="0.002" step="any" placeholder="Auto" value="' + esc(state.xMax) + '"></label>' +
        '<button type="button" id="bv-range">' + (state.fullY ? "Auto range" : "Full range") + "</button>" +
        '<span class="bv-meta" id="bv-meta">Loading prices…</span>';

      stage.innerHTML =
        '<div class="bv-pareto-wrap">' +
          '<div class="bv-pareto-key"><b id="bv-paxis"></b><span class="pt-green">━ Frontier</span><span id="bv-pcov"></span></div>' +
          '<div class="bv-pareto-plot" id="bv-pplot"></div>' +
          '<div class="bv-pareto-x" id="bv-pxlabel"></div>' +
          '<div class="bv-focus" id="bv-pfocus">Hover or click any point to inspect model</div>' +
        "</div>";

      let data;
      try {
        data = await loadEfforts();
      } catch {
        stage.innerHTML = '<div class="bv-empty">Could not load price data for Pareto view.</div>';
        return;
      }
      if (state.mode !== "pareto" || !dlg.open) return;

      const allPts = [];
      for (const r of scoreRows) {
        const info = data.models[r.id];
        if (!info) continue;
        // Prefer top-level price; fall back to the model's best/strongest priced effort profile
        let src = info.usd != null ? info : null;
        if (!src && info.profiles) {
          const profs = Object.entries(info.profiles)
            .filter(([, q]) => q && q.usd != null);
          if (profs.length) {
            profs.sort((a, b) => (b[1].best ? 1 : 0) - (a[1].best ? 1 : 0) || (b[1].si || 0) - (a[1].si || 0));
            src = profs[0][1];
          }
        }
        if (!src || src.usd == null) continue;
        const p = {
          m: r,
          e: "standard",
          score: r.benchmarkPct,
          si: r.benchmarkPct,
          usd: src.usd,
          parts: src.parts,
          measured: src.measured || [0, 0, 0],
          basis: src.basis || "Estimate",
          api: { usd: src.usd, parts: src.parts },
        };
        p.sub20 = subscriptionPrice(data.subsidy20, p);
        p.sub100 = subscriptionPrice(data.subsidy, p);
        allPts.push(p);
      }

      const drawPareto = () => {
        const mode = state.pricing;
        if (typeof setSubPricing === "function") setSubPricing(mode);
        for (const p of allPts) Object.assign(p, p[mode]);

        const q = state.search.trim().toLowerCase();
        const shown = allPts.filter((p) => {
          if (state.openOnly && !p.m.open) return false;
          if (!q) return true;
          return (p.m.name + " " + p.m.lab + " " + p.m.id).toLowerCase().includes(q);
        });

        const plot = stage.querySelector("#bv-pplot");
        const focusEl = stage.querySelector("#bv-pfocus");
        const meta = controls.querySelector("#bv-meta");
        const cov = stage.querySelector("#bv-pcov");
        const unpriced = scoreRows.length - allPts.length;
        meta.textContent = shown.length + " priced · " + unpriced + " unpriced omitted";
        cov.textContent = shown.length + " of " + scoreRows.length + " scored models have cost estimates";
        stage.querySelector("#bv-pxlabel").textContent =
          "Geometric mean USD per task" + pricingSuffix(mode) + " · log scale";
        footNote.textContent = "Higher score and lower cost is better · Click any point to inspect model";

        if (!shown.length) {
          plot.innerHTML = '<div class="bv-empty">No priced models match these filters for this benchmark.</div>';
          return;
        }

        const front = paretoFront(shown);
        const minScore = Math.min(...shown.map((p) => p.score));
        const maxScore = Math.max(...shown.map((p) => p.score));
        const defaultCut = Math.max(0, Math.floor((minScore - Math.max((maxScore - minScore) * 0.08, 2)) / 5) * 5);

        const info = paretoPlot(plot, {
          shown,
          front,
          key: "score",
          prefix: true,
          isFull: true,
          fullY: state.fullY,
          ymin: state.yMin,
          xmax: state.xMax,
          defaultCut,
          tip: (p) =>
            p.m.name + " · " + num(p.score, 1) + "% · " + dollars(p.usd) + "/task",
          focus: (p) => {
            focusEl.innerHTML =
              "<strong>" + esc(p.m.name) + "</strong> (" + esc(p.m.lab) + ") · " +
              num(p.score, 1) + "% · " + dollars(p.usd) + "/task" + pricingSuffix(mode);
          },
          open: (p) => openModel(p.m.id),
        });
        stage.querySelector("#bv-paxis").textContent =
          bench.name + " (%) · " + num(info.ymin, 1) + "%–" + num(maxScore, 1) + "%";
      };

      controls.querySelector("#bv-search").oninput = (e) => {
        state.search = e.target.value;
        drawPareto();
      };
      controls.querySelector("#bv-pricing").onchange = (e) => {
        state.pricing = e.target.value;
        drawPareto();
      };
      controls.querySelector("#bv-open").onchange = (e) => {
        state.openOnly = e.target.checked;
        drawPareto();
      };
      controls.querySelector("#bv-ymin").oninput = (e) => {
        state.yMin = e.target.value;
        drawPareto();
      };
      controls.querySelector("#bv-xmax").oninput = (e) => {
        state.xMax = e.target.value;
        drawPareto();
      };
      controls.querySelector("#bv-range").onclick = (e) => {
        state.fullY = !state.fullY;
        state.yMin = "";
        state.xMax = "";
        controls.querySelector("#bv-ymin").value = "";
        controls.querySelector("#bv-xmax").value = "";
        e.currentTarget.textContent = state.fullY ? "Auto range" : "Full range";
        drawPareto();
      };

      requestAnimationFrame(drawPareto);
    }

    function renderMode() {
      tabs.forEach((b) =>
        b.setAttribute("aria-selected", String(b.dataset.mode === state.mode)),
      );
      if (state.mode === "bars") renderBars();
      else renderPareto();
    }

    if (!dlg.open) dlg.showModal();
    renderMode();
  }

  window.addBenchmarkCharts = function addBenchmarkCharts(bench, pts) {
    if (!bench || !pts || !pts.length) return;
    const actions = modal.querySelector(":scope > .dialogScroll > .pad > .actions");
    if (!actions) return;

    const strip = document.createElement("div");
    strip.className = "bv-launch";
    strip.innerHTML =
      '<span class="bv-launch-label">All ' + pts.length + " models on this benchmark</span>" +
      '<button type="button" class="bv-btn" data-bv="bars">' + barIcon + "Fullscreen bar chart</button>" +
      '<button type="button" class="bv-btn" data-bv="pareto">' + paretoIcon + "Fullscreen Pareto chart</button>";

    actions.before(strip);
    strip.querySelector('[data-bv="bars"]').onclick = () =>
      openBenchmarkView(bench, pts, "bars");
    strip.querySelector('[data-bv="pareto"]').onclick = () =>
      openBenchmarkView(bench, pts, "pareto");
  };
})();
