function addEstimator(model) {
  const choices = B.filter(
    (b) =>
      b.included &&
      b.eci != null &&
      b.slope > 0 &&
      D.scores[b.id]?.[model.id] == null,
  ).sort((a, b) => a.name.localeCompare(b.name));
  const actions = modal.querySelector(".pad > .actions");
  actions.insertAdjacentHTML(
    "beforeend",
    '<button id="estimateToggle" aria-expanded="false" aria-controls="estimateBox">Estimate a benchmark</button>',
  );
  actions.insertAdjacentHTML(
    "afterend",
    '<section id="estimateBox" hidden><label for="estimateSearch">Benchmarks without a recorded score</label><input id="estimateSearch" type="search" placeholder="Search benchmarks…" autocomplete="off"><div id="estimateChoices"></div><div id="estimateResult" aria-live="polite"></div></section>',
  );
  const toggle = $("#estimateToggle"),
    box = $("#estimateBox"),
    search = $("#estimateSearch");
  const show = (b) => {
    const pct = (x) => (100 * predict(b, x)).toFixed(2) + "%";
    const ci =
      model.siLo == null || model.siHi == null
        ? "90% CI unavailable"
        : "90% CI &nbsp; " + pct(model.siLo) + " – " + pct(model.siHi);
    $("#estimateResult").innerHTML =
      "<small>Estimated normalized score</small><strong>" +
      pct(model.si) +
      "</strong><b>" +
      ci +
      "</b><p>This estimate uses the model’s SI and the fitted benchmark curve. The interval reflects SI uncertainty only. An actual run may fall outside it. Estimates never count toward SI.</p>";
  };
  function filter() {
    const list = choices.filter((b) =>
      (b.name + " " + b.id + " " + b.categories.join(" "))
        .toLowerCase()
        .includes(search.value.trim().toLowerCase()),
    );
    $("#estimateResult").replaceChildren();
    $("#estimateChoices").innerHTML = list.length
      ? '<select id="estimateBench" aria-label="Benchmark">' +
        list
          .map(
            (b) =>
              '<option value="' + esc(b.id) + '">' + esc(b.name) + "</option>",
          )
          .join("") +
        "</select>"
      : choices.length
        ? "No matching benchmarks."
        : "No untested eligible benchmarks.";
    if (!list.length) return;
    $("#estimateBench").onchange = (e) => show(map.get(e.target.value));
    show(list[0]);
  }
  search.oninput = filter;
  toggle.onclick = () => {
    box.hidden = !box.hidden;
    toggle.setAttribute("aria-expanded", String(!box.hidden));
    if (!box.hidden) {
      if (!model.si) {
        box.textContent = "A model SI is required to estimate scores.";
      } else {
        filter();
        search.focus({ preventScroll: true });
      }
      box.scrollIntoView({ block: "nearest" });
    }
  };
}
const siService = "https://singularity-index-api.singularityindex.workers.dev";
function developers() {
  document.title = "API & MCP | Singularity Index";
  const base = siService + "/v1";
  const paths = [
    ["rankings?limit=10&open=true", "Ranked models · open, lab, minFits"],
    ["models?q=flash", "Search model names and IDs"],
    ["models/gpt-6.3-astra", "Model details and measured scores"],
    [
      "benchmarks?included=true&latest=true",
      "Benchmark catalog · category, q, included, latest",
    ],
    ["benchmarks/gdpx", "Benchmark curve and measured scores"],
    [
      "compare?left=gpt-6.3-astra&right=claude-fable-5.2",
      "Shared results for two models",
    ],
    [
      "estimate?model=gpt-6.3-astra&benchmark=apple-rsi-day0",
      "Observed or estimated score",
    ],
    ["methodology", "Scoring rules and interval definitions"],
    ["changes", "Recent updates"],
  ];
  app.innerHTML =
    '<section class="api-page"><div class="eyebrow">Developer access</div><h1>API &amp; MCP</h1><p>Query the public Singularity Index from an app or an AI assistant. Read-only access is free. No API key required.</p>' +
    '<div class="api-grid"><article class="panel"><h2>Connect an assistant</h2><p>Choose a remote MCP server in your client, select Streamable HTTP and paste this URL.</p>' +
    snippet(siService + "/mcp") +
    '<p>Try asking “Which five open-weight models lead SI with at least 20 results?”</p><p>For a custom ranking, ask the assistant to use <code>custom_index</code> with coding at 2× and finance at 0.5×. Unspecified weights stay at 1×.</p><details><summary>Local setup for stdio clients</summary><p><a href="api/v1/si-mcp.zip" download>Download the Node.js server ↓</a> and unzip it. With Node.js 22+ installed, open the si-mcp folder and run <code>npm ci --ignore-scripts</code>. Replace the path below in your client configuration and restart it.</p>' +
    snippet(
      JSON.stringify(
        {
          mcpServers: {
            "singularity-index": {
              command: "node",
              args: ["/path/to/si-mcp/local.mjs"],
            },
          },
        },
        null,
        2,
      ),
    ) +
    "</details></article>" +
    '<article class="panel"><h2>REST API</h2><p>Send an HTTPS GET request. The response includes the snapshot date, source and result.</p>' +
    snippet('curl "' + base + '/rankings?limit=5"') +
    '<p>Lists use <code>limit</code> (1–100, default 25) and <code>offset</code> (default 0). Use exact IDs for detail requests. Cache responses for five minutes.</p><p>For bulk access, download <a href="api/v1/rankings.json">rankings</a>, <a href="api/v1/models.json">models</a> or <a href="api/v1/benchmarks.json">benchmarks</a> as JSON.</p></article></div>' +
    '<h2>Explore the endpoints</h2><p>Open an example to see live JSON. Scores are normalized percentages. A missing value is unknown, not zero.</p><div class="panel api-list">' +
    paths
      .map(
        ([path, label]) =>
          '<a target="_blank" rel="noopener" href="' +
          esc(base + "/" + path) +
          '"><code>GET /v1/' +
          esc(path) +
          "</code><span>" +
          esc(label) +
          " ↗</span></a>",
      )
      .join("") +
    "</div>" +
    "<h2>Reading estimates</h2><p>When a recorded result exists, the estimate endpoint returns it. Otherwise it converts SI and its 90% confidence bounds through the fixed benchmark curve. This describes uncertainty in the expected score, not the outcome of an individual run. Only eligible benchmarks and models with SI support estimates.</p>" +
    '<p>Free hosting has shared usage limits. If the service is busy, use the JSON downloads or local MCP server. <a href="#method">Read the methodology ↗</a></p></section>';
  function snippet(text) {
    return (
      '<div class="api-code"><pre>' +
      esc(text) +
      '</pre><button type="button">Copy</button></div>'
    );
  }
  for (const btn of app.querySelectorAll(".api-code button"))
    btn.onclick = async () => {
      try {
        await navigator.clipboard.writeText(
          btn.previousElementSibling.textContent,
        );
        btn.textContent = "Copied";
      } catch {
        btn.textContent = "Select text";
      }
      setTimeout(() => (btn.textContent = "Copy"), 1800);
    };
}
