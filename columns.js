const BAR_COLORS = {
  mistral: "#FA520F",
  openai: "#10a37f",
  anthropic: "#d97757",
  google: "#4285f4",
  alibaba: "#615ced",
  deepseek: "#4d6bfe",
  minimax: "#e73562",
  xiaomi: "#ff6900",
  meta: "#0866ff",
  zhipu: "#3859ff",
  nvidia: "#76b900",
  moonshot: "#303746",
  xai: "#364253",
  tencent: "#0055e9",
  gamefeel: "#3976ef",
  "GameFeel Bench": "#3976ef",
  gdpx: "#e4a539",
  vals: "#357453",
  "Artificial Analysis": "#645dd5",
  aa: "#645dd5",
  Cognition: "#307f89",
};
const PALETTE = [
  "#3187d7",
  "#237970",
  "#e17c46",
  "#7464cd",
  "#3a61b0",
  "#459a82",
  "#bc5367",
  "#3283a9",
];
function barColor(r) {
  const k = r.lab || r.source;
  return (
    BAR_COLORS[k] ||
    PALETTE[
      (Array.from(k).reduce((a, c) => a * 31 + c.charCodeAt(0), 0) >>> 0) & 7
    ]
  );
}
const yStarts = new Map();
const BAR_TOP_OPTIONS = [10, 15, 20, 25, 30, 35, 40];

// A column: square at the baseline, rounded at the data end (its top).
function ccCapPath(xl, xr, yTop, yBot, r) {
  const f = (n) => n.toFixed(1);
  return `M${f(xl)} ${f(yBot)}V${f(yTop + r)}Q${f(xl)} ${f(yTop)} ${f(xl + r)} ${f(yTop)}H${f(xr - r)}Q${f(xr)} ${f(yTop)} ${f(xr)} ${f(yTop + r)}V${f(yBot)}Z`;
}

// Round gridlines below the largest value; the top tick is the largest value itself.
function ccTicks(min, max) {
  const span = max - min;
  if (!(span > 0)) return [min];
  const raw = span / (min > 0 ? 6 : 5);
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step =
    [1, 2, 2.5, 5, 10].map((k) => k * mag).find((s) => s >= raw) || raw;
  const ticks = [min];
  const first = min > 0 ? Math.ceil((min + step * 0.4) / step) * step : step;
  for (let t = first; t <= max - step * 0.4 + 1e-9; t += step)
    ticks.push(Number(t.toFixed(6)));
  if (Math.abs(ticks[ticks.length - 1] - max) > 1e-9)
    ticks.push(Number(max.toFixed(6)));
  return ticks;
}

function vertical(
  rows,
  key,
  selectId = "",
  slot = selectId || "examples",
  opts = {},
) {
  const modelRows = !!rows[0]?.lab;
  const options = modelRows
    ? chartKeys.core
      ? ["si", "core"]
      : ["si"]
    : ["si", "aeci", "eci", "oeci"];
  const choose =
    selectId && options.length > 1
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
  const activeTop = BAR_TOP_OPTIONS.includes(Number(opts.topN))
    ? Number(opts.topN)
    : 15;
  const topPick = opts.topNId
    ? '<label class="topPick">Show top <select id="' +
      opts.topNId +
      '" aria-label="Number of top results">' +
      BAR_TOP_OPTIONS.map(
        (v) =>
          '<option value="' +
          v +
          '" ' +
          (activeTop === v ? "selected" : "") +
          ">" +
          v +
          "</option>",
      ).join("") +
      "</select></label>"
    : "";
  const meta = opts.meta
    ? '<small class="ccMeta">' + esc(opts.meta) + "</small>"
    : "";
  const ordered = rows
    .filter((r) => r[key] != null)
    .sort((a, b) => a[key] - b[key]);
  const ids = ordered.map((r) => r.id);
  return (
    '<si-columns data-ids="' +
    esc(JSON.stringify(ids)) +
    (opts.metricLabel
      ? '" data-label="' +
        esc(opts.metricLabel) +
        '" data-values="' +
        esc(JSON.stringify(ordered.map((r) => r[key])))
      : "") +
    '" data-key="' +
    key +
    '" data-slot="' +
    slot +
    (opts.fit ? '" data-fit="1' : "") +
    (opts.digits >= 3 ? '" data-digits="' + opts.digits : "") +
    '"><div class="row plotTitle"><div><h3>' +
    (opts.metricLabel
      ? esc(opts.metricLabel)
      : modelRows && key === "si"
        ? "Singularity Index"
        : key === "core"
          ? "Core Singularity Index"
          : chartKeys[key] + " by benchmark") + (opts.openOnly ? " · Open-weight models only" : "") +
    '</h3></div>' + meta + '</div><div class="row ccTools">' +
    (opts.uniqueLabs === undefined
      ? ""
      : '<button type="button" id="uniqueLabs" role="switch" aria-checked="' +
        opts.uniqueLabs +
        '" title="Keep the highest score per organization for the selected metric before applying the top limit">One per organization</button>') +
    '<div class="actions">' +
    topPick +
    choose +
    '<label>Y start <input type="number" step="any" aria-label="Starting Y value" placeholder="Auto"></label><button type="button" class="resetY">Auto</button></div></div><div class="axisNotice" role="status"></div><div class="ccScroll"><svg class="ccSvg" role="img"></svg></div></si-columns>'
  );
}

// Full screen: move a chart's own settings into the toolbar row above its title, or put them
// back. Runs after the chart has wired its controls (its connectedCallback microtask).
function dockChartTools(bar, chart, on, before = null) {
  queueMicrotask(() => {
    const home = chart?.isConnected && chart.querySelector(".ccTools");
    if (!home) return;
    const actions = home.querySelector(".actions") || bar.querySelector(".ccDock");
    if (!actions) return;
    actions.classList.toggle("ccDock", on);
    if (on) bar.insertBefore(actions, before);
    else home.append(actions);
  });
}

customElements.define(
  "si-columns",
  class extends HTMLElement {
    connectedCallback() {
      // Wait until the surrounding HTML fragment has its controls.
      queueMicrotask(() => {
        if (!this.isConnected) return;
        const values = this.dataset.values && JSON.parse(this.dataset.values);
        const unit = this.dataset.label || chartKeys[this.dataset.key];
        const rows = JSON.parse(this.dataset.ids)
          .map((id, i) =>
            values
              ? { ...map.get(id), [this.dataset.key]: values[i] }
              : map.get(id),
          )
          .filter(Boolean)
          .sort((a, b) => a[this.dataset.key] - b[this.dataset.key]);
        const key = this.dataset.key;
        const benchmark = key === "benchmarkPct";
        const fit = this.dataset.fit === "1";
        const digits = Number(this.dataset.digits);
        const valueText = v => benchmark ? (digits ? v.toFixed(digits) : Number(v.toFixed(3))) + "%" : num(v, 2);
        const control = this.querySelector("input"),
          note = this.querySelector(".axisNotice"),
          box = this.querySelector(".ccScroll"),
          svg = this.querySelector(".ccSvg");
        if (!rows.length) {
          svg.innerHTML =
            '<text class="ccEmpty" x="560" y="150" text-anchor="middle">No estimates for this selection.</text>';
          svg.setAttribute("viewBox", "0 0 1120 220");
          control.disabled = true;
          return;
        }
        const measureCanvas = document.createElement("canvas").getContext("2d");
        const family = getComputedStyle(this).fontFamily || "sans-serif";
        const measure = (text, size, weight = 600) => {
          measureCanvas.font = `${weight} 100px ${family}`;
          return (measureCanvas.measureText(String(text)).width * size) / 100;
        };
        const short = (name) =>
          name.length > 26 ? name.slice(0, 25).trimEnd() + "…" : name;
        const state = this.dataset.slot + key;
        const lower = rows[0][key],
          maximum = rows[rows.length - 1][key];
        const auto = benchmark ? Math.max(0, Number((lower - Math.max((maximum-lower)*0.1, 0.1)).toFixed(4))) :
          Math.floor((lower - Math.max((maximum - lower) * 0.1, 2)) / 5) * 5;
        control.value = yStarts.get(state) ?? "";
        control.placeholder = String(auto);
        let firstDraw = true;
        const draw = () => {
          const min = control.value === "" ? auto : Number(control.value);
          const span = maximum - min;
          const invalid =
            control.validity.badInput || !Number.isFinite(span) || span <= 0;
          control.setAttribute("aria-invalid", String(invalid));
          if (invalid) {
            note.textContent =
              "Enter a starting value below the highest estimate (" +
              num(maximum, 2) +
              ").";
            svg.innerHTML = "";
            return;
          }
          if (control.value === "") yStarts.delete(state);
          else yStarts.set(state, min);
          const clipped = rows.filter((r) => r[key] < min).length;
          note.textContent = clipped
            ? clipped + " estimates below the axis start are marked ↓."
            : "";

          // All coordinates are in one fixed SVG viewBox. The SVG scales to the
          // panel on desktop and scrolls at a readable minimum width on phones.
          // Default: one fixed viewBox that scales to the panel width and
          // scrolls at a readable minimum width on phones. Fit mode (full
          // screen benchmark view) sizes the SVG to its box in CSS pixels and
          // shrinks every element instead of scrolling.
          const ticks = ccTicks(min, maximum);
          const isNew = (r) => {
            const age = Date.now() - Date.parse(r.addedAt);
            return !!r.lab && age >= 0 && age <= 72 * 3600000;
          };
          const tickText = (t) =>
            Number(t.toFixed(benchmark ? 4 : 2)) + (fit && benchmark ? "%" : "");
          let yT, PH, yB, W, H, X0, X1, pitch, nameFont, labelWidths, drop,
            bw, x0, vFont, iSize, nameY, labels, maxChars,
            rotate = false, tickFont = 12.5, gapA = 16, gapB = 15, nameShift = 10, bare = false;
          maxChars = Math.max(
            ...rows.map((r) => valueText(r[key]).length + (r[key] < min ? 1 : 0)),
          );
          if (fit) {
            const rect = box.getBoundingClientRect();
            W = Math.max(240, Math.floor(rect.width));
            H = Math.max(100, Math.floor(rect.height));
            const narrow = W < 560;
            tickFont = narrow ? 11 : 12.5;
            const base = Math.ceil(Math.max(...ticks.map((t) => measure(tickText(t), tickFont, 500)))) + 16;
            let right = narrow ? 6 : 16;
            const fresh = rows.some(isNew);
            let shrink = 1, maxLen = 26;
            X0 = base;
            for (let pass = 0; pass < 16; pass++) {
              const plot = W - right - X0;
              pitch = Math.min(plot / rows.length, 140);
              nameFont = Math.max(5, Math.min(15, pitch * 0.7) * shrink);
              // Too many bars for any label to be read: draw the bars alone (hover still names them).
              bare = pitch < 5;
              nameShift = Math.min(10, pitch * 0.3);
              const needRight = Math.max(narrow ? 6 : 16, Math.ceil(nameShift + nameFont * 0.35 + 2 - pitch / 2));
              if (needRight > right) {
                right = needRight;
                continue;
              }
              labels = rows.map((r) =>
                r.name.length > maxLen ? r.name.slice(0, maxLen - 1).trimEnd() + "…" : r.name,
              );
              labelWidths = labels.map((s) => (bare ? 0 : measure(s, nameFont, 500)));
              drop = Math.max(...labelWidths) * Math.SQRT1_2;
              const offset = (plot - pitch * rows.length) / 2;
              // Low scorers sit at the left; keep their diagonal names on screen.
              const need = Math.max(
                ...labelWidths.map((w, i) => w * Math.SQRT1_2 + nameFont * 0.75 - 6 - offset - pitch * (i + 0.5)),
              );
              iSize = bare ? 0 : Math.min(34, Math.max(7, pitch * 0.58));
              gapA = Math.min(16, Math.max(5, pitch * 0.4));
              gapB = Math.min(15, Math.max(5, pitch * 0.4));
              vFont = Math.min(narrow ? 18 : 24, (pitch * 0.9) / (maxChars * 0.64));
              rotate = vFont < 9;
              if (rotate) vFont = Math.max(6, Math.min(13, pitch * 0.75));
              const valueRoom = bare
                ? 0
                : rotate
                ? Math.max(...rows.map((r) => measure((r[key] < min ? "↓" : "") + valueText(r[key]), vFont, 600))) + 10
                : vFont + 10;
              const newRoom = fresh && !bare
                ? rotate ? measure("NEW!", Math.min(11, vFont), 800) + 6 : Math.min(13, vFont, pitch / 3.5) + 6
                : 0;
              yT = 6 + valueRoom + newRoom;
              PH = H - yT - (gapA + iSize + gapB + drop + 4);
              const nextX0 = Math.max(base, Math.ceil(need));
              if (Math.abs(nextX0 - X0) > 0.5) {
                X0 = nextX0;
                continue;
              }
              if (!bare && PH < Math.max(70, H * 0.4) && (shrink > 0.55 || maxLen > 12)) {
                if (shrink > 0.55) shrink *= 0.88;
                else maxLen -= 2;
                continue;
              }
              break;
            }
            PH = Math.max(40, PH);
            yB = yT + PH;
            X1 = W - right;
            bw = Math.min(pitch * 0.68, 82);
            x0 = X0 + (X1 - X0 - pitch * rows.length) / 2;
            nameY = yB + gapA + iSize + gapB;
          } else {
            yT = benchmark ? 64 : 48;
            PH = 286;
            yB = yT + PH;
            labels = rows.map((r) => short(r.name));
            // Reserve enough left margin for the longest diagonal label so
            // every label can keep the same anchor offset from its bar. This
            // prevents long labels near the left edge from shifting into their
            // neighbors.
            W = 1120;
            X0 = 62;
            pitch = 140;
            nameFont = 14.8;
            labelWidths = [];
            drop = 0;
            for (let pass = 0; pass < 3; pass++) {
              const plot = W - 24 - X0;
              pitch = Math.min(plot / rows.length, 140);
              nameFont = Math.min(15, Math.max(10, Math.min(pitch, 39) * 0.38));
              labelWidths = labels.map((t) => measure(t, nameFont, 500));
              const maxLeft = Math.max(...labelWidths) * Math.SQRT1_2;
              drop = maxLeft;
              const x0 = X0 + (plot - pitch * rows.length) / 2;
              const cx0 = x0 + pitch / 2;
              X0 += Math.max(0, 12 + maxLeft - cx0);
              W = Math.max(1120, X0 + rows.length * (benchmark ? 86 : 39) + 24);
            }
            X1 = W - 24;
            bw = Math.min(pitch * 0.68, 82);
            x0 = X0 + (X1 - X0 - pitch * rows.length) / 2;
            // Tabular digits at weight 600 are about 0.62 em wide; size the
            // value labels so 25 columns never touch.
            vFont = Math.min(
              28,
              Math.max(8.5, (pitch * 0.9) / (maxChars * 0.64)),
            );
            iSize = Math.min(34, Math.max(18, pitch * 0.58));
            nameY = yB + 16 + iSize + 15;
            H = Math.max(yB + 128, nameY + drop + 18);
          }
          const Y = (v) => yB - ((v - min) / span) * PH;

          let s = "";
          ticks.forEach((t) => {
            const y = Y(t).toFixed(1),
              base = Math.abs(t - ticks[0]) < 1e-9;
            s +=
              '<line class="' +
              (base ? "ccBase" : "ccGrid") +
              '" x1="' +
              X0 +
              '" y1="' +
              y +
              '" x2="' +
              X1 +
              '" y2="' +
              y +
              '"/>';
            s +=
              '<text class="ccTick" x="' +
              (X0 - 14) +
              '" y="' +
              (Number(y) + 4.5).toFixed(1) +
              '" style="font-size:' +
              tickFont +
              'px" text-anchor="end">' +
              esc(tickText(t)) +
              "</text>";
          });
          if (!fit) s +=
            '<text class="ccUnit" x="' +
            X0 +
            '" y="' +
            (yT - 24) +
            '" style="font-size:11px">' +
            esc(unit) +
            "</text>";

          rows.forEach((r, i) => {
            const v = r[key],
              cx = x0 + pitch * (i + 0.5),
              below = v < min,
              h = below ? 0 : Math.max(4, ((v - min) / span) * PH),
              top = below ? yB - 4 : yB - h,
              fill = barColor(r),
              label = labels[i];
            const titleText =
              r.name +
              " · " +
              valueText(v) +
              " " +
              unit +
              (values ? "" : " · " + ciText(r, key));
            s +=
              '<g class="vbar' +
              (below ? " clipped" : "") +
              '" data-id="' +
              esc(r.id) +
              '" data-value="' +
              v +
              '" tabindex="0" role="button" aria-label="' +
              esc(titleText) +
              '"><title>' +
              esc(titleText) +
              "</title>";
            // Only the plot column is a hit target; labels below stay clickable on their own.
            s +=
              '<rect x="' +
              (cx - pitch / 2).toFixed(1) +
              '" y="' +
              (yT - 18) +
              '" width="' +
              pitch.toFixed(1) +
              '" height="' +
              (PH + 18) +
              '" fill="transparent"/>';
            if (below) {
              s +=
                '<rect x="' +
                (cx - bw / 2).toFixed(1) +
                '" y="' +
                (yB - 4) +
                '" width="' +
                bw.toFixed(1) +
                '" height="4" rx="2" fill="' +
                fill +
                '" opacity=".38"/>';
            } else {
              s +=
                '<path class="ccBar" d="' +
                ccCapPath(
                  cx - bw / 2,
                  cx + bw / 2,
                  top,
                  yB,
                  Math.min(7, bw / 2, h),
                ) +
                '" fill="' +
                fill +
                '"/>';
            }
            const vText = esc((below ? "↓" : "") + valueText(v));
            if (bare) {
              // Value, icon and name are left out; the title tooltip carries them.
            } else if (rotate) {
              const vx = cx + vFont * 0.36,
                vy = top - 6;
              s +=
                '<text class="ccVal" transform="translate(' +
                vx.toFixed(1) + " " + vy.toFixed(1) +
                ') rotate(-90)" style="font-size:' +
                vFont.toFixed(1) +
                'px" text-anchor="start">' + vText + "</text>";
              if (isNew(r)) {
                const nf = Math.min(11, vFont);
                s +=
                  '<text class="ccNew" transform="translate(' +
                  (cx + nf * 0.36).toFixed(1) + " " +
                  (vy - measure((below ? "↓" : "") + valueText(v), vFont, 600) - 5).toFixed(1) +
                  ') rotate(-90)" text-anchor="start" style="fill:' + fill +
                  ';font-weight:800" font-weight="800" font-size="' + nf.toFixed(1) + '">NEW!</text>';
              }
            } else {
              s +=
                '<text class="ccVal" x="' +
                cx.toFixed(1) +
                '" y="' +
                (top - 10).toFixed(1) +
                '" style="font-size:' +
                vFont.toFixed(1) +
                'px" text-anchor="middle">' +
                vText +
                "</text>";
              if (isNew(r)) {
                s += '<text class="ccNew" x="' + cx.toFixed(1) + '" y="' +
                  (top - 14 - vFont).toFixed(1) + '" text-anchor="middle" style="fill:' + fill + ';font-weight:800" font-weight="800"  font-size="' +
                  Math.min(13,vFont,pitch/3.5).toFixed(1) + '">NEW!</text>';
              }
            }
            const file = bare ? null : iconFile(r);
            if (bare) s += "";
            else if (file)
              s +=
                '<image href="icons/' +
                esc(file) +
                '" x="' +
                (cx - iSize / 2).toFixed(1) +
                '" y="' +
                (yB + gapA).toFixed(1) +
                '" width="' +
                iSize.toFixed(1) +
                '" height="' +
                iSize.toFixed(1) +
                '" preserveAspectRatio="xMidYMid meet"/>';
            else
              s +=
                '<rect x="' +
                (cx - iSize / 2).toFixed(1) +
                '" y="' +
                (yB + gapA).toFixed(1) +
                '" width="' +
                iSize.toFixed(1) +
                '" height="' +
                iSize.toFixed(1) +
                '" rx="6" class="ccFallback"/><text class="ccInitial" x="' +
                cx.toFixed(1) +
                '" y="' +
                (yB + gapA + iSize * 0.68).toFixed(1) +
                '" style="font-size:' +
                (iSize * 0.42).toFixed(1) +
                'px" text-anchor="middle">' +
                esc(r.name.slice(0, 1)) +
                "</text>";
            const nx = cx + nameShift;
            s +=
              '<text class="ccName" transform="translate(' +
              nx.toFixed(1) +
              " " +
              nameY.toFixed(1) +
              ') rotate(-45)" style="font-size:' +
              nameFont.toFixed(1) +
              'px" text-anchor="end">' +
              esc(bare ? "" : label) +
              "</text></g>";
          });

          svg.setAttribute("viewBox", `0 0 ${W} ${H.toFixed(0)}`);
          // Dense views keep a readable pitch and scroll horizontally; short
          // lists scale down smoothly instead of forcing a scrollbar.
          if (fit) {
            svg.style.width = W + "px";
            svg.style.height = H + "px";
            svg.style.minWidth = "0";
          } else if (benchmark) {
            svg.style.width = "100%";
            svg.style.minWidth = Math.max(480,W * 0.83)+"px";
          } else svg.style.minWidth = rows.length ? rows.length * 39 + "px" : "0";
          svg.setAttribute(
            "aria-label",
            "Column chart of " +
              unit +
              " for " +
              rows.length +
              " " +
              (rows[0].lab ? "models" : "benchmarks") +
              ", lowest to highest.",
          );
          svg.innerHTML = s;
          if (fit)
            this.dispatchEvent(
              new CustomEvent("cc-layout", { detail: { plotLeft: X0, plotRight: X1 } }),
            );
          const prev = box.scrollLeft;
          if (firstDraw) {
            box.scrollLeft = box.scrollWidth;
            firstDraw = false;
          } else box.scrollLeft = prev;
        };
        control.oninput = draw;
        this.querySelector(".resetY").onclick = () => {
          control.value = "";
          draw();
        };
        draw();
        if (fit) {
          let frame = 0, lastW = 0, lastH = 0;
          const observer = new ResizeObserver(() => {
            if (!this.isConnected) return observer.disconnect();
            const r = box.getBoundingClientRect();
            if (Math.abs(r.width - lastW) < 1 && Math.abs(r.height - lastH) < 1) return;
            lastW = r.width;
            lastH = r.height;
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(draw);
          });
          observer.observe(box);
        }
      });
    }
  },
);

document.addEventListener("keydown", (e) => {
  const bar = e.target.closest?.(".vbar[data-id]");
  if (bar && (e.key === "Enter" || e.key === " ")) {
    e.preventDefault();
    inspect(bar.dataset.id);
  }
});

function pairedView(rows, key, slot) {
  return (
    '<div class="paired"><div class="segments"><button class="on">Intervals</button><button>Bars</button></div><div>' +
    forest(rows, key) +
    "</div><div hidden>" +
    vertical(rows, key, "", slot) +
    "</div></div>"
  );
}
document.addEventListener("click", (e) => {
  const button = e.target.closest(".paired>.segments button");
  if (!button) return;
  const group = button.parentElement,
    bars = button === group.lastElementChild;
  group.firstElementChild.classList.toggle("on", !bars);
  group.lastElementChild.classList.toggle("on", bars);
  group.nextElementSibling.hidden = bars;
  group.nextElementSibling.nextElementSibling.hidden = !bars;
});
