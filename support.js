// Support page (#support), the floating support pill and the supporters wall.
// supporters/supporters.json holds the covered amount and the supporters (see add_supporter.py).
const SUPPORT = {
  page: "https://buymeacoffee.com/singularityindex",
  monthly: "https://buymeacoffee.com/singularityindex/membership",
  email: "cservidzsombor@gmail.com",
  pillKey: "si-support-pill-closed",
  goal: 2000,
  costs: [
    ["AI subscriptions", 800],
    ["Other AI token costs", 400],
    ["Hardware and compute", 600],
    ["Everything else", 200],
  ],
};

const usd = (v) => "$" + Math.round(v).toLocaleString("en-US");

const heartIcon = (size = 18) =>
  `<svg class="support-heart" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.3 4.6 13a4.9 4.9 0 0 1 0-7 4.9 4.9 0 0 1 7 0l.4.4.4-.4a4.9 4.9 0 0 1 7 0 4.9 4.9 0 0 1 0 7Z"/></svg>`;

const supportButtons = (second = "") => `<div class="support-actions">
    <a class="support-btn support-primary" href="${SUPPORT.monthly}" target="_blank" rel="noopener">${heartIcon(18)}Become a monthly supporter</a>
    ${second || `<a class="support-btn" href="${SUPPORT.page}" target="_blank" rel="noopener">Make a one-time donation</a>`}
  </div>`;

const supportUses = [
  [
    "Testing new models",
    "Running new models through the in-house benchmarks costs API credits, and new models come out all the time.",
    '<path d="M4 19h16M7 16V9M12 16V5M17 16v-4"/>',
  ],
  [
    "Large scale projects",
    "Support lets me take on very large scale projects, like developing new benchmarks. GameFeel, WOKBench, Singularity_RSI, SSA_Bench and Vibeshot: Garden were built in house, and eS-Vision is in development.",
    '<path d="M12 3v4M12 17v4M3 12h4M17 12h4"/><circle cx="12" cy="12" r="4"/>',
  ],
  [
    "Going full time",
    "Monthly support makes it possible to work on Singularity Index full time and grow it into a much more serious project.",
    '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  ],
  [
    "Free access",
    "Rankings, benchmark pages, data downloads and the API are free to use, with no paywall and no API key.",
    '<path d="M7 11V8a5 5 0 0 1 9.6-2"/><rect x="5" y="11" width="14" height="10" rx="2.5"/>',
  ],
];

function supportPage() {
  document.title = "Support · Singularity Index";
  const total = SUPPORT.costs.reduce((s, [, v]) => s + v, 0);
  const costRows = SUPPORT.costs
    .map(
      ([name, value], i) => `<li><i class="support-swatch s${i}"></i><span>${name}</span>
        <small>${Math.round((100 * value) / total)}%</small><b>${usd(value)}</b></li>`,
    )
    .join("");
  const split = SUPPORT.costs
    .map(([, value], i) => `<i class="s${i}" style="flex:${value}"></i>`)
    .join("");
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
        <p class="support-lead">Singularity Index is free to use. Keeping the indexes and benchmarks running costs about ${usd(total)} a month. This page shows where that money goes and how much of it supporters cover.</p>
        <p>Support also lets me work on very large scale projects, like benchmark development, and make Singularity Index my full-time project.</p>
        ${supportButtons()}
        <p class="support-fine">Payments are handled by <a href="${SUPPORT.page}" target="_blank" rel="noopener">Buy Me a Coffee</a>. Monthly supporters get their profile picture on the supporters wall below.</p>
      </div>
      <div class="support-costs">
        <div class="support-goal">
          <div class="support-goal-head">
            <span>Monthly costs covered</span>
            <b><span class="support-covered">$0</span> / ${usd(SUPPORT.goal)}</b>
          </div>
          <div class="support-meter" role="progressbar" aria-label="Monthly costs covered by supporters" aria-valuemin="0" aria-valuemax="${SUPPORT.goal}" aria-valuenow="0"><i></i></div>
        </div>
        <div class="support-breakdown">
          <h2>Monthly costs</h2>
          <div class="support-split" aria-hidden="true">${split}</div>
          <ul>${costRows}</ul>
          <div class="support-total"><span>Total</span><b>${usd(total)} a month</b></div>
        </div>
      </div>
    </section>

    <section class="support-uses">
      <h2>What support makes possible</h2>
      <div class="support-grid">${uses}</div>
    </section>

    <section class="support-feedback">
      <div>
        <h2>Feedback and suggestions</h2>
        <p>Anyone can send feedback and suggestions about the site's development, whether they have donated or not. Suggest a benchmark, point out a score that looks wrong or ask for a feature.</p>
      </div>
      <div class="support-actions">
        <a class="support-btn" href="mailto:${SUPPORT.email}?subject=Singularity%20Index%20feedback">Send feedback by email</a>
        <a class="support-btn" href="#help">All contact options →</a>
      </div>
    </section>

    <section class="support-note">
      <div class="support-note-mark"><img src="mark.svg?v=5" width="56" height="56" alt=""></div>
      <div>
        <h2>A note from the creator</h2>
        <p>I'm sharing these numbers so you can see what it takes to run the index. The ${usd(total)} a month goes to AI subscriptions, token costs, hardware and compute. For context, my personal AI projects, this index among them, have cost more than $30,000 over the last three months.</p>
        <p>I want Singularity Index to become my full-time project and grow into something much more serious. Support will let me work on very large scale projects, from benchmark development to deeper research. If the index is useful to you, a monthly contribution is the best way to help.</p>
        <p class="support-sign">FollistatinDev<small>Creator of Singularity Index</small></p>
      </div>
    </section>

    <section class="support-wall" aria-labelledby="supporters-title">
      <div class="support-wall-head">
        <div>
          <h2 id="supporters-title">Supporters</h2>
          <p>Monthly supporters and donors get their profile picture on this wall.</p>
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
      const covered = Math.max(0, Number(data.covered) || 0);
      app.querySelector(".support-covered").textContent = usd(covered);
      const meter = app.querySelector(".support-meter");
      meter.setAttribute("aria-valuenow", String(Math.min(covered, SUPPORT.goal)));
      meter.firstElementChild.style.width = Math.min(100, (100 * covered) / SUPPORT.goal) + "%";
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
        const initial = esc((p.name.trim().replace(/^@/, "")[0] || "?").toUpperCase());
        const img = p.image
          ? `<img src="${esc(p.image)}" alt="" loading="lazy" width="88" height="88" data-initial="${initial}">`
          : `<span class="support-initial">${initial}</span>`;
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
      <p>The indexes and benchmarks cost about $2,000 a month to keep running. The support page shows the full cost breakdown, and monthly supporters get their profile picture on the supporters wall.</p>
    </div>
    ${supportButtons(`<a class="support-btn" href="#support">See the costs →</a>`)}
  </section>`;
}

// Floating pill in the bottom right corner. Closing it lasts until the page is fully
// reloaded: the state lives in memory, so switching tabs (hash changes) keeps it closed.
(function supportPill() {
  let closed = false;
  // Earlier versions remembered the close forever in localStorage; drop that flag.
  try {
    localStorage.removeItem(SUPPORT.pillKey);
  } catch {}
  const pill = document.createElement("div");
  pill.className = "support-pill";
  pill.innerHTML = `<a href="#support">${heartIcon(17)}<span>Support</span></a><button type="button" aria-label="Close the support button"><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8"/></svg></button>`;
  document.body.append(pill);
  const sync = () => {
    const hide = closed || location.hash.toLowerCase() === "#support";
    pill.hidden = hide;
    document.body.classList.toggle("has-support-pill", !hide);
  };
  pill.querySelector("button").onclick = () => {
    closed = true;
    sync();
  };
  window.addEventListener("hashchange", sync);
  sync();
})();
