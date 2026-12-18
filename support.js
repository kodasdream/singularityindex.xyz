// Support page (#support), the floating support pill and the supporters wall.
// Supporters are listed by hand in supporters/supporters.json (see add_supporter.py).
const SUPPORT = {
  page: "https://buymeacoffee.com/singularityindex",
  monthly: "https://buymeacoffee.com/singularityindex/membership",
  pillKey: "si-support-pill-closed",
};

const heartIcon = (size = 18) =>
  `<svg class="support-heart" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.3 4.6 13a4.9 4.9 0 0 1 0-7 4.9 4.9 0 0 1 7 0l.4.4.4-.4a4.9 4.9 0 0 1 7 0 4.9 4.9 0 0 1 0 7Z"/></svg>`;

const supportButtons = (second = "") => `<div class="support-actions">
    <a class="support-btn support-primary" href="${SUPPORT.monthly}" target="_blank" rel="noopener">${heartIcon(18)}Become a monthly supporter</a>
    ${second || `<a class="support-btn" href="${SUPPORT.page}" target="_blank" rel="noopener">Make a one-time donation</a>`}
  </div>`;

// The rising curve from the social card, drawn small for the cost panel.
function supportCurve() {
  const pts = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    pts.push([t * 520, 300 - 230 * Math.pow(t, 3.2) - 18 * t]);
  }
  const d = (dy) =>
    "M" + pts.map(([x, y]) => x.toFixed(1) + " " + (y + dy * (1 - (x / 520) ** 2)).toFixed(1)).join("L");
  const fan = [6, 12, 18, 24, 30, 36, 42]
    .map((dy, i) => `<path d="${d(dy)}" stroke="#7fb4ff" stroke-opacity="${0.34 - i * 0.04}" stroke-width="1"/>`)
    .join("");
  const [ex, ey] = pts[pts.length - 1];
  return `<svg class="support-curve" viewBox="0 0 540 320" preserveAspectRatio="xMaxYMax meet" aria-hidden="true" fill="none">
    ${fan}
    <path d="${d(0)}" stroke="#8fd0ff" stroke-width="10" stroke-opacity=".22" stroke-linecap="round"/>
    <path d="${d(0)}" stroke="#bfe6ff" stroke-width="3.2" stroke-linecap="round"/>
    <circle cx="${ex}" cy="${ey}" r="22" fill="#5fb8ff" fill-opacity=".18"/>
    <circle cx="${ex}" cy="${ey}" r="9" fill="#ffffff"/>
  </svg>`;
}

const supportUses = [
  [
    "Testing new models",
    "Every new model runs through the in-house benchmarks. Each run costs API credits, and new models come out all the time.",
    '<path d="M4 19h16M7 16V9M12 16V5M17 16v-4"/>',
  ],
  [
    "Building new benchmarks",
    "GameFeel, WOKBench, Singularity_RSI and Vibeshot: Garden were all built in house. eS-Vision, a computer use test, is in development.",
    '<path d="M12 3v4M12 17v4M3 12h4M17 12h4"/><circle cx="12" cy="12" r="4"/>',
  ],
  [
    "Keeping everything free",
    "Rankings, benchmark pages, data downloads and the API stay free for everyone, with no paywall and no API key.",
    '<path d="M7 11V8a5 5 0 0 1 9.6-2"/><rect x="5" y="11" width="14" height="10" rx="2.5"/>',
  ],
  [
    "Going full time",
    "Monthly support makes it possible to work on the index full time and grow it into a much more serious project.",
    '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  ],
];

function supportPage() {
  document.title = "Support · Singularity Index";
  const uses = supportUses
    .map(
      ([title, text, icon]) => `<article>
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icon}</svg>
        <h3>${title}</h3><p>${text}</p></article>`,
    )
    .join("");
  app.innerHTML = `<div class="support-page">
    <section class="support-hero">
      <div class="support-copy">
        <div class="eyebrow">Support the project</div>
        <h1>Support Singularity Index</h1>
        <p class="support-lead">The index, its benchmarks and the data downloads are free for everyone. Keeping the indexes and benchmarks running costs about $2,000 a month.</p>
        <p>Your support covers that cost. It also pays for new benchmarks and more models, and it lets me make Singularity Index my full-time project.</p>
        ${supportButtons()}
        <p class="support-fine">Payments are handled by <a href="${SUPPORT.page}" target="_blank" rel="noopener">Buy Me a Coffee</a>. Monthly supporters get their profile picture on the supporters wall below.</p>
      </div>
      <div class="support-costs">
        ${supportCurve()}
        <div class="support-figure">
          <span>Monthly upkeep</span>
          <b>$2,000<small>/month</small></b>
          <p>to keep the indexes and benchmarks running and up to date</p>
        </div>
        <div class="support-figure">
          <span>Last three months</span>
          <b>$30,000+</b>
          <p>spent on my personal AI projects, Singularity Index among them</p>
        </div>
      </div>
    </section>

    <section class="support-uses">
      <h2>Where your support goes</h2>
      <div class="support-grid">${uses}</div>
    </section>

    <section class="support-note">
      <div class="support-note-mark"><img src="mark.svg?v=5" width="56" height="56" alt=""></div>
      <div>
        <h2>A note from the creator</h2>
        <p>Over the last three months my personal AI projects, this index among them, have cost more than $30,000. The indexes and benchmarks alone need about $2,000 a month to keep running.</p>
        <p>I want Singularity Index to become my full-time project and grow into something much more serious, with more models, more in-house benchmarks and deeper research. If the index is useful to you, a monthly contribution is the best way to help. It keeps the project independent.</p>
        <p class="support-sign">FollistatinDev<small>Creator of Singularity Index</small></p>
      </div>
    </section>

    <section class="support-wall" aria-labelledby="supporters-title">
      <div class="support-wall-head">
        <div>
          <h2 id="supporters-title">Monthly supporters</h2>
          <p>Everyone who supports the project monthly gets their profile picture on this wall.</p>
        </div>
        <span class="support-count" hidden></span>
      </div>
      <div class="support-faces" aria-live="polite"><p class="support-loading">Loading supporters…</p></div>
      <p class="support-fine">Prefer to stay off the wall? Mention it in your message on Buy Me a Coffee.</p>
    </section>
  </div>`;
  loadSupporters();
}

function loadSupporters() {
  const box = app.querySelector(".support-faces");
  if (!box) return;
  fetch("supporters/supporters.json", { cache: "no-cache" })
    .then((r) => (r.ok ? r.json() : { supporters: [] }))
    .catch(() => ({ supporters: [] }))
    .then((data) => {
      if (!app.contains(box)) return;
      const people = (data.supporters || []).filter((p) => p && p.name);
      const count = app.querySelector(".support-count");
      if (!people.length) {
        box.classList.add("is-empty");
        box.innerHTML = `<div class="support-empty">
          <div class="support-ghosts" aria-hidden="true">${'<i></i>'.repeat(64)}</div>
          <div class="support-empty-text">
            ${heartIcon(30)}
            <h3>Be the first monthly supporter</h3>
            <p>Your profile picture will be the first one on this wall.</p>
            <a class="support-btn support-primary" href="${SUPPORT.monthly}" target="_blank" rel="noopener">${heartIcon(18)}Support monthly</a>
          </div>
        </div>`;
        return;
      }
      count.hidden = false;
      count.textContent = people.length + (people.length === 1 ? " supporter" : " supporters");
      const face = (p) => {
        const img = p.image
          ? `<img src="${esc(p.image)}" alt="" loading="lazy" width="88" height="88" data-initial="${esc(p.name.trim()[0].toUpperCase())}">`
          : `<span class="support-initial">${esc(p.name.trim()[0].toUpperCase())}</span>`;
        const inner = `${img}<span class="support-name">${esc(p.name)}</span>`;
        return p.url && /^https:\/\//.test(p.url)
          ? `<li><a href="${esc(p.url)}" target="_blank" rel="noopener nofollow">${inner}</a></li>`
          : `<li><div>${inner}</div></li>`;
      };
      box.innerHTML = `<ul>${people.map(face).join("")}
        <li class="support-you"><a href="${SUPPORT.monthly}" target="_blank" rel="noopener"><span class="support-initial">${heartIcon(30)}</span><span class="support-name">Join them</span></a></li></ul>`;
      // A missing picture falls back to the supporter's initial.
      box.querySelectorAll("img[data-initial]").forEach((img) => {
        const swap = () => {
          const span = document.createElement("span");
          span.className = "support-initial";
          span.textContent = img.dataset.initial;
          img.replaceWith(span);
        };
        if (img.complete && !img.naturalWidth) swap();
        else img.onerror = swap;
      });
    });
}

// Compact version for the Help the project tab.
function supportCallout() {
  return `<section class="support-callout">
    <div>
      <div class="support-callout-title">${heartIcon(26)}<h2>Support Singularity Index</h2></div>
      <p>The indexes and benchmarks cost about $2,000 a month to keep running. Monthly supporters get their profile picture on the supporters wall.</p>
    </div>
    ${supportButtons(`<a class="support-btn" href="#support">How support helps →</a>`)}
  </section>`;
}

// Floating pill in the bottom left corner.
(function supportPill() {
  let closed = false;
  try {
    closed = localStorage.getItem(SUPPORT.pillKey) === "1";
  } catch {}
  if (closed) return;
  const pill = document.createElement("div");
  pill.className = "support-pill";
  pill.innerHTML = `<a href="#support">${heartIcon(17)}<span>Support</span></a><button type="button" aria-label="Close the support button"><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8"/></svg></button>`;
  document.body.append(pill);
  const sync = () => {
    const hide = closed || location.hash === "#support";
    pill.hidden = hide;
    document.body.classList.toggle("has-support-pill", !hide);
  };
  pill.querySelector("button").onclick = () => {
    closed = true;
    try {
      localStorage.setItem(SUPPORT.pillKey, "1");
    } catch {}
    sync();
  };
  window.addEventListener("hashchange", sync);
  sync();
})();
