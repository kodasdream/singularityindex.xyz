// Newest first. Keep past snapshot figures fixed when the live data changes.
const newsPosts = [
  {
    slug: "api-mcp-estimates", published: "2026-12-17", topic: "Features",
    title: "Query SI from your assistant or app",
    summary: "The public REST API and MCP server let you look up models, compare results and estimate missing benchmark scores.",
    body: `
      <p>Connect an assistant through the <a href="#api">API &amp; MCP guide</a>. Try asking for the five highest-ranked open-weight models with at least 20 results, or compare two models across shared benchmarks.</p>
      <h2>Estimate a missing result</h2>
      <p>Open a model in the <a href="#models">rankings</a> and choose Estimate a benchmark. Pick an eligible test that has no recorded result for that model. We map the model’s SI and 90% confidence bounds through the test’s fitted curve.</p>
      <p>The estimate shows the score expected at that capability level. The interval holds the benchmark curve fixed and excludes run-to-run variation. Estimates never enter the ranking or replace recorded results.</p>
      <p>Open-weight bar charts now identify the filter in the title across all display scales.</p>`
  },
  {
    slug: "quality-weighting", published: "2026-12-17", topic: "Methodology",
    title: "More weight for higher-quality benchmarks",
    summary: "We raised the quality exponent from 2 to 2.5. The same 25 models lead the index, with a median score change of 0.02 points.",
    body: `
      <p>A benchmark rated 75/100 now starts at about 49% of the weight of a perfect rating, down from 56%. The quarter-weight rule for older versions and both category and organization adjustments remain in place.</p>
      <p>We recalculated all 202 ranked entries and their 90% bootstrap intervals. The largest score change was 0.27 SI points. Gemini 4 Neon and GPT-6.2 Astra now share a score of 171.45.</p>
      <p>The <a href="?view=bars#models">model charts</a> and <a href="#custom">custom index</a> now offer full-screen bars, AA-style and Vals-style scales, and manual scaling. The alternate scales approximate other indexes using shared models. Changing the scale preserves the ranking.</p>
      <p><a href="#method">Read the methodology</a></p>`
  },
  {
    slug: "balancing-si", published: "2026-12-17", topic: "Methodology",
    title: "How we rebalanced the Singularity Index",
    summary: "We recalculated 201 ranked models. The top 25 kept the same members. Their scores moved by a median of 0.16 points.",
    body: `
      <p>When we added 43 biology benchmarks, one publisher, LatchBio, accounted for nearly a quarter of the total benchmark weight. We wanted to keep that evidence while giving smaller fields more influence.</p>
      <h2>What changed</h2>
      <p>At the time of this update, we squared each quality rating divided by 100 and gave older versions a quarter of their base weight. Now we adjust for category size, then for the organization behind each test. Both adjustments use an exponent of 0.25. A group with 16 times the weight gets half the multiplier.</p>
      <p>LatchBio’s share of total weight fell from <strong>23.88% to 14.70%</strong>. Those percentages describe the full catalog. Each model’s mix depends on which tests it has taken.</p>
      <h2>What moved on the leaderboard</h2>
      <p>On the December 16 snapshot, GPT-6.3 Astra stayed first at 173.65. Opus 5.5 gained 0.51 points and moved from eighth to sixth. Across all 201 ranked models, the median absolute change was 0.23 points.</p>
      <p>We also recalculated the 90% confidence intervals. These changes reflect how we weigh existing results. The models did not take new tests during this comparison.</p>
      <p><a href="#method">Read the weighting formula</a> or <a href="#models">explore the updated rankings</a>.</p>`
  },
  {
    slug: "biology-benchmarks", published: "2026-12-16", topic: "Benchmarks",
    title: "43 biology benchmarks join the index",
    summary: "The index now draws on 178 benchmarks across 46 categories, with new coverage in genomics, microscopy and medicine.",
    body: `
      <p>We imported 1,609 results from <a href="https://benchmarks.bio/results/">LatchBio’s public leaderboards</a>. The catalog includes 32 current releases and 14 earlier editions. Of those, 31 current releases and 12 earlier editions qualified for SI.</p>
      <h2>Why three stayed out</h2>
      <p>One benchmark uses a signed forecasting score instead of a percentage. Another had too few models with reference scores. For the third, stronger reference models did not reliably score higher. You can still find all three in the benchmark directory.</p>
      <p>We gave each imported benchmark a provisional quality rating of 75 out of 100. Earlier editions start at one quarter of their usual weight. Access-specific LSVP runs remain in the raw downloads only.</p>
      <p>Search for <strong>LatchBio</strong> in <a href="#benchmarks">Benchmarks</a> to see all 46 releases. Turn on <strong>Hide older versions</strong> to narrow the list to the 32 current ones.</p>`
  },
  {
    slug: "custom-index", published: "2026-12-16", topic: "Features",
    title: "Build your own model ranking",
    summary: "Adjust the weight of a category or a single benchmark, compare the results with published SI scores and download your ranking.",
    body: `
      <p>Which models would you choose if coding mattered twice as much? Open <a href="#custom">Custom</a> and move the coding slider to 2×. The table shows how each score changes from the published index.</p>
      <h2>How overlapping categories work</h2>
      <p>Each benchmark counts once. When a test belongs to two categories, we average their multipliers. For GDPx Legal, setting Professional to 0× and Law to 1.5× gives a multiplier of 0.75×. You can then adjust that benchmark individually.</p>
      <p>Your changes stay in your browser. Select <strong>Reset weights</strong> to return to the published ranking.</p>
      <h2>Compare different organizations</h2>
      <p>In the <a href="?view=bars&amp;labs=1&amp;latest=1#benchmarks">benchmark bar chart</a>, turn on <strong>One per organization</strong> to see each organization’s hardest test. Combine it with <strong>Hide older versions</strong> to compare current releases only. These filters change the chart and its CSV, while SI stays the same.</p>`
  }
];

function renderNews(slug) {
  const post = newsPosts.find(p => p.slug === slug);
  const meta = p => `<div class="news-meta"><time datetime="${p.published}">${date(p.published)}</time><span>${esc(p.topic)}</span></div>`;
  if (post) {
    document.title = post.title + " | Singularity Index";
    app.innerHTML = `<article class="news-post"><a class="news-back" href="#news">← All news</a>
      ${meta(post)}<h1>${esc(post.title)}</h1><p class="news-lead">${esc(post.summary)}</p>
      ${post.body}</article>`;
  } else {
    document.title = "News | Singularity Index";
    app.innerHTML = `<section class="news-list"><h1>News</h1>
      ${newsPosts.map(p => `<article><a href="#news/${p.slug}">
        ${meta(p)}<div><h2>${esc(p.title)}</h2><p>${esc(p.summary)}</p></div>
        <span class="news-arrow" aria-hidden="true">→</span>
      </a></article>`).join("")}</section>`;
  }
}
