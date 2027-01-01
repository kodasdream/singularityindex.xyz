function inHouse() {
  const games = B.filter(
    (b) =>
      b.id === "blind-hard" ||
      b.id === "blind-extra-hard" ||
      b.id === "gamefeel" ||
      b.id.startsWith("gamefeel-"),
  );
  const groups = [
    [
      "Overall",
      "Design items, mechanics and balance changes for 12 unpublished games.",
      (b) => b.id === "gamefeel" || b.id.startsWith("gamefeel-v"),
    ],
    [
      "Reverse Evaluation",
      "Critique proposed changes and identify how they affect game balance.",
      (b) => b.id.startsWith("gamefeel-re"),
    ],
    [
      "RE Blind Hard",
      "Evaluate the hardest proposals without worked examples.",
      (b) => b.id === "blind-hard",
    ],
    [
      "RE Blind Extra Hard",
      "Experimental. Rate the same proposals to one decimal, twice. The worse run counts for every card.",
      (b) => b.id === "blind-extra-hard",
    ],
  ];
  const rsi = B.find(b => b.id === "singularity-rsi");
  const leaders = rsi ? Object.entries(D.scores[rsi.id]).sort((a,b) => b[1]-a[1]).slice(0,3) : [];
  const wok = B.find((b) => b.id === "wokbench-v0.2");
  const wokOld = B.find((b) => b.id === "wokbench-v0.1");
  const wokScores = wok
    ? Object.entries(D.scores[wok.id] || {}).sort((a, b) => b[1] - a[1])
    : [];
  const wokTop = wokScores.length ? map.get(wokScores[0][0]) : null;
  const ssa = [
    ["Blind", "No solved examples. The model works from the data alone.", "ssa-bench-blind"],
    ["Assisted", "The same task with 16 solved examples.", "ssa-bench-assisted"],
  ].map(([name, desc, id]) => [name, desc, B.find((b) => b.id === id)]).filter((x) => x[2]);
  const garden = B.find(b => b.id === "vibeshot-garden");
  const gardenRows = Object.entries(D.scores["vibeshot-garden"] || {})
    .sort((a,b) => b[1] - a[1])
    .map(([id, score]) => {
      const m = map.get(id);
      const name = m.name;
      return `<li><button data-id="${esc(id)}">${icon(m)}<span>${esc(name)}</span>
        <strong>${Number((100 * score).toFixed(2))}%</strong></button></li>`;
    }).join("");
  const upcoming = [
    [
      "xqc-bench",
      "xQc_bench",
      "Can a voice agent follow fast speech, ignore background chatter and act on a last-second correction?",
    ],
    [
      "es-vision",
      "eS-Vision",
      "A computer use test for models that navigate interfaces and complete tasks on screen.",
    ],
  ];
  const version = (b) => b.id === "blind-extra-hard" ? "" : b.name.match(/v[\d.]+$/)?.[0] || b.name;
  const variants = groups
    .map(([name, description, match]) => {
      const [current, ...past] = games
        .filter(match)
        .sort((a, b) =>
          version(b).localeCompare(version(a), "en", { numeric: true }),
        );
      if (!current) return "";
      return `<div class="gf-track">
      <button class="gf-current" data-id="${esc(current.id)}">
        <span><strong>${name}</strong><small>${description}</small></span>
        <span class="gf-meta">${esc(version(current))}</span>
        <span class="gf-meta">${current.models} models</span>
        <span class="gf-open">Results ↗</span>
      </button>
      ${past.length ? `<details><summary>Earlier versions (${past.length})</summary><div>${past.map((b) => `<button data-id="${esc(b.id)}" aria-label="${name} ${esc(version(b))} results">${esc(version(b))}</button>`).join("")}</div></details>` : ""}
    </div>`;
    })
    .join("");
  app.innerHTML = `<div class="project-page">
    <h1>In-house benchmarks</h1>
    <section class="gf-feature">
      <div class="gf-intro">
        <img src="icons/gamefeel.svg" width="72" height="72" alt="">
        <h2>The GameFeel Bench</h2>
        <p>Can a model tell what makes a game fun? GameFeel tests how models design, balance and critique games.</p>
        <a class="project-link" href="https://kodasdream.github.io/gamefeel-benchmark/" target="_blank" rel="noopener">Visit GameFeel Bench ↗</a>
      </div>
      <div class="gf-tracks">${variants}</div>
    </section>
    ${rsi ? `<section class="gf-feature">
      <div class="gf-intro">
        <img src="icons/singularity-rsi.svg" width="72" height="72" alt="">
        <h2>Singularity_RSI</h2>
        <p>Machine learning · Research</p>
        <p class="gf-note"><small>Quality ${rsi.quality}/100 · ${rsi.models} models</small></p>
      </div>
      <div class="gf-tracks">
        <div class="gf-track">
          <button class="gf-current" data-id="${rsi.id}">
            <span><strong>Top scores</strong><small>${leaders.map(([id,value]) => esc(map.get(id).name) + " · " + num(value*100,1) + "%").join("<br>")}</small></span>
            <span class="gf-meta">Higher is better</span>
            <span class="gf-meta">${rsi.models} models</span>
            <span class="gf-open">Results ↗</span>
          </button>
        </div>
      </div>
    </section>` : ""}
    ${wok ? `<section class="gf-feature wok-feature">
      <div class="gf-intro">
        <img src="icons/wokbench.svg" width="72" height="72" alt="">
        <h2>WOKBench v0.2</h2>
        <p>Weird, obscure and disturbing internet knowledge. 31 free-response questions about odd history, technical trivia and fringe culture, answered from memory, without tools, web access or files.</p>
        <p>Wrong answers cost 0.25 points and PASS scores zero.${wokTop ? " Top score: " + num(100 * wokScores[0][1], 2) + "% (" + esc(wokTop.name) + ")." : ""}</p>
        <p class="gf-note"><small>Owner quality 61/100 · early release · ${wok.models} model runs</small></p>
        <a class="project-link" href="https://github.com/kodasdream/wokbench" target="_blank" rel="noopener">Visit WOKBench on GitHub ↗</a>
      </div>
      <div class="gf-tracks">
        <div class="gf-track">
          <button class="gf-current" data-id="${esc(wok.id)}">
            <span><strong>WOKBench v0.2</strong><small>31 questions on weird, obscure and disturbing knowledge.</small></span>
            <span class="gf-meta">v0.2</span>
            <span class="gf-meta">${wok.models} models</span>
            <span class="gf-open">Results ↗</span>
          </button>
          ${wokOld ? `<details><summary>Earlier versions (1)</summary><div><button data-id="wokbench-v0.1" aria-label="WOKBench v0.1 results">v0.1</button></div></details>` : ""}
        </div>
      </div>
    </section>` : ""}
    ${ssa.length ? `<section class="gf-feature">
      <div class="gf-intro">
        <img src="icons/ssa-bench-2.svg" width="72" height="72" alt="">
        <h2>SSA_Bench v0.2</h2>
        <p>Singularity’s Statistical Analysis Bench. Can a model infer hidden values from incomplete, noisy data?</p>
        <p class="gf-note"><small>Quality 78/100 · pilot. Scored against our own reference estimates.</small></p>
        <a class="project-link" href="https://github.com/kodasdream/SSA_bench" target="_blank" rel="noopener">Visit SSA_Bench on GitHub ↗</a>
      </div>
      <div class="gf-tracks">${ssa.map(([name, desc, b]) => `<div class="gf-track">
          <button class="gf-current" data-id="${b.id}">
            <span><strong>${name}</strong><small>${desc}</small></span>
            <span class="gf-meta">${b.eci == null ? "" : "SI " + num(b.eci + D.siOffset, 1)}</span>
            <span class="gf-meta">${b.models} models</span>
            <span class="gf-open">Results ↗</span>
          </button>
        </div>`).join("")}</div>
    </section>` : ""}
    ${garden ? `<section class="gf-feature garden">
      <div class="gf-intro">
        <img src="icons/vibeshot.svg" width="72" height="72" alt="">
        <h2>Vibeshot: Garden</h2>
        <p>Build a gardening game in one shot. The benchmark focuses on the complexity of the game mechanics.</p>
        <a class="project-link" download href="data/raw/vibeshot-garden.csv">↓ Results CSV</a>
      </div>
      <div>
        <div class="garden-heading"><strong>Scores</strong>
          <button data-id="vibeshot-garden">Benchmark details ↗</button>
        </div>
        <ol>${gardenRows}</ol>
      </div>
    </section>` : ""}
    <h2 class="project-next">In development</h2>
    <div class="project-cards">${upcoming
      .map(
        ([id, name, desc]) => `
      <article><div><img src="icons/${id}.svg?release=7fa7ea5" width="58" height="58" alt=""><span>Coming soon</span></div>
      <h3>${name}</h3><p>${desc}</p></article>`,
      )
      .join("")}</div>
    <a class="project-link project-foot" href="#help">Help fund these benchmarks →</a>
  </div>`;
}

function helpProject() {
  app.innerHTML = `<div class="project-page">
    <h1>Help the project</h1>
    ${typeof supportCallout === "function" ? supportCallout() : ""}
    <section class="gf-feature project-help">
      <div>
        <h2>Fund new evaluations</h2>
        <p>We need funding to test new models and build <a class="project-link" href="#in-house">in-house benchmarks</a>. Financial support, API credits and compute time all help us run more evaluations.</p>
        <h2>Collaborate with us</h2>
        <p>Have a benchmark we should include or a way to improve how we measure model capability? We welcome proposals for joint research, new tasks and independent checks of our results.</p>
        <h2>Discuss investment opportunities</h2>
        <p>Interested in investing in Singularity Index? We welcome conversations about our plans for the project, what it costs to expand coverage and where investment could help.</p>
      </div>
      <div><h2>Contact the team</h2>
        <p>Reach out to either of us with a short introduction and what you would like to explore. For a score correction, please include the model, benchmark version and original source.</p>
      <div class="project-contact"><strong>FollistatinDev</strong>
        <a href="mailto:cservidzsombor@gmail.com">cservidzsombor@gmail.com</a>
        <a href="https://x.com/follistatindev" target="_blank" rel="noopener">@follistatindev on X ↗</a>
        <button data-discord="pusztitopako47">Discord · @pusztitopako47 <small>Copy</small></button>
      </div>
      <div class="project-contact"><strong>Kashish Kumar</strong>
        <a href="mailto:kk3600@columbia.edu">kk3600@columbia.edu</a>
        <a href="https://x.com/katapultky" target="_blank" rel="noopener">@katapultky on X ↗</a>
        <button data-discord="katapultky">Discord · @katapultky <small>Copy</small></button>
      </div></div>
    </section>
  </div>`;
  app.querySelectorAll("[data-discord]").forEach((button) => {
    button.onclick = async () => {
      const hint = button.querySelector("small");
      try {
        await navigator.clipboard.writeText(button.dataset.discord);
        hint.textContent = "Copied";
      } catch {
        hint.textContent = "Select to copy";
        button.style.userSelect = "text";
      }
      setTimeout(() => (hint.textContent = "Copy"), 2200);
    };
  });
}
