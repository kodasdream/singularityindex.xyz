// Newest first. Keep past snapshot figures fixed when the live data changes.
const newsPosts = [
  {
    slug: "hy4-1-flash", published: "2026-12-24", topic: "Models",
    title: "First results for Hy4.1-Flash",
    summary: "Tencent’s new open-source Flash model is out today. Seven early-access results put it at a crude SI of about 162.",
    body: `
      <figure class="news-wide">
        <a href="news/hy4.1-flash-1-card.webp"><img src="news/hy4.1-flash-1-card.webp" width="1932" height="1932" loading="lazy" alt="Hy4.1-Flash results card: crude SI about 162, 220B total and 12B active parameters, open source, and seven first results."></a>
      </figure>
      <p>Hy4.1-Flash comes from Tencent Hunyuan. It is open source and the same size as Hy4 Flash, with 220B total parameters and 12B active.</p>
      <h2>First results</h2>
      <div class="news-table"><table>
        <thead><tr><th scope="col">Benchmark</th><th scope="col">Score</th><th scope="col">ECI estimate</th></tr></thead>
        <tbody>
          <tr><td>GameFeel: Bloons TD 6</td><td>51.80</td><td>169.3</td></tr>
          <tr><td>SSA_Bench Assisted</td><td>35.76</td><td>164.0</td></tr>
          <tr><td>GameFeel RE Blind Hard, 380-card subset</td><td>1.50</td><td>163.8</td></tr>
          <tr><td>GameFeel: The Binding of Isaac</td><td>66.36</td><td>163.0</td></tr>
          <tr><td>Vibeshot: Garden</td><td>19.7%</td><td>160.6</td></tr>
          <tr><td>SSA_Bench Blind</td><td>26.64</td><td>159.4</td></tr>
          <tr><td>GameFeel RE Released</td><td>11.70</td><td>154.9</td></tr>
        </tbody>
      </table></div>
      <p>The crude SI of about 162 combines the GameFeel and SSA_Bench results, weighted by confidence. Vibeshot is not part of it.</p>
      <figure class="news-wide">
        <a href="news/hy4.1-flash-2-charts.webp"><img src="news/hy4.1-flash-2-charts.webp" width="1600" height="2000" loading="lazy" alt="Bar charts comparing Hy4.1-Flash with other models on Bloons TD 6, The Binding of Isaac, SSA_Bench Blind and SSA_Bench Assisted."></a>
      </figure>
      <figure class="news-wide">
        <a href="news/hy4.1-flash-3-charts.webp"><img src="news/hy4.1-flash-3-charts.webp" width="1600" height="2000" loading="lazy" alt="Bar charts comparing Hy4.1-Flash with other models on Vibeshot Garden, GameFeel RE Blind Hard small subset and GameFeel RE Released."></a>
      </figure>
      <h2>How much to trust this</h2>
      <p>These are early estimates from single runs. Bloons and Isaac have only four reference models each, and SSA_Bench has five. The 380-card subset is not comparable to the full RE Blind Hard.</p>
      <p>Hy4.1-Flash is listed without a rank, because the index needs at least five fitted benchmarks. Its SSA_Bench and Vibeshot scores are in the <a href="#benchmarks">benchmark tables</a>.</p>`
  },
  {
    slug: "si-to-2030", published: "2026-12-23", topic: "Forecast",
    title: "Where nine curves put Claude and OpenAI models by 2030",
    summary: "We fitted nine curves to 23 record-setting models and extended them to the end of 2030. The results run from 224 SI to no limit at all.",
    body: `
      <figure class="news-wide">
        <video controls playsinline preload="none" width="3200" height="1800" poster="news/si-to-2030-poster.webp?v=2" aria-label="Animated chart adding each record-setting model in order, then extending nine fitted curves to December 2030">
          <source src="news/si-to-2030-1800p.mp4?v=2" type="video/mp4" media="(min-width: 1100px)">
          <source src="news/si-to-2030-1080p.mp4?v=2" type="video/mp4">
        </video>
        <figcaption>1 min 45 s, with sound effects. Every curve is refitted each time a model is added. <a href="news/si-to-2030-1800p.mp4?v=2">Open the 1800p file</a>.</figcaption>
      </figure>
      <p>The chart includes each Anthropic and OpenAI model released since January 2025 that beat its own lab’s previous best SI score. That gives 13 Anthropic models and 10 from OpenAI, running from o3 at 149.48 to Claude Opus 5.6 at 176.02.</p>
      <h2>The pace so far</h2>
      <p>A straight line through all 23 models rises by 17.4 SI per year. Using only the last 12 months gives 23.4 per year, and the last six months give 28.1.</p>
      <h2>Where the curves go</h2>
      <figure class="news-wide">
        <a href="news/si-to-2030.webp?v=2"><img src="news/si-to-2030-2400.webp?v=2" width="2400" height="1600" loading="lazy" alt="SI scores of 23 Anthropic and OpenAI models since 2025 with nine fitted curves extended to the end of 2030. The logistic curve ends at 224 and four curves pass 300."></a>
        <figcaption>Select the chart to open it at 6000 × 4000.</figcaption>
      </figure>
      <p>All nine fits pass 180 SI during 2027. By December 2030 they are far apart: the logistic curve levels off near 224, while the hyperbolic curve goes to infinity in mid-2028.</p>
      <div class="news-table"><table>
        <thead><tr><th scope="col">Fit</th><th scope="col">Passes 180</th><th scope="col">Passes 220</th><th scope="col">SI, Dec 2030</th><th scope="col">Backtest error</th></tr></thead>
        <tbody>
          <tr><td>Hyperbolic</td><td>Jan 2027</td><td>Aug 2027</td><td>No limit</td><td>6.7</td></tr>
          <tr><td>Exponential</td><td>Feb 2027</td><td>Oct 2027</td><td>1,656</td><td>3.2</td></tr>
          <tr><td>Quadratic</td><td>Feb 2027</td><td>Feb 2028</td><td>429</td><td>1.2</td></tr>
          <tr><td>Power law</td><td>Feb 2027</td><td>Mar 2028</td><td>387</td><td>0.9</td></tr>
          <tr><td>Gompertz</td><td>Feb 2027</td><td>Mar 2028</td><td>297</td><td>0.9</td></tr>
          <tr><td>Linear, last 6 months</td><td>Feb 2027</td><td>Jul 2028</td><td>288</td><td>4.4</td></tr>
          <tr><td>Linear, last 12 months</td><td>Mar 2027</td><td>Dec 2028</td><td>269</td><td>4.0</td></tr>
          <tr><td>Linear</td><td>Jun 2027</td><td>Sep 2029</td><td>242</td><td>5.4</td></tr>
          <tr><td>Logistic</td><td>Feb 2027</td><td>Feb 2029</td><td>224</td><td>3.6</td></tr>
        </tbody>
      </table></div>
      <p>For the backtest, we refitted each curve on models released before July 2026 and measured its typical miss on the later ones, in SI points. The power law, Gompertz and quadratic curves came closest. The hyperbolic curve missed by the most.</p>
      <p>The large number in the video is the average of all nine fits, with anything above 400 counted as 400. It reaches 323.1 in December 2030. Three fits sit at that cap by then, which pulls the average up. The middle fit is at 297.</p>
      <h2>How much to trust this</h2>
      <p>Treat everything after today as extrapolation. The curved fits match the existing scores about equally well, so we cannot say which one is right. The fits use only release dates and scores. They do not account for compute, funding, research breakthroughs or limits on what a benchmark can measure.</p>
      <p>The dashed capability lines, such as “Generally considered AGI” at 174, are our own judgement of what each SI level means. The curves do not depend on them.</p>
      <p>Scores are from the 23 December 2026 snapshot and stay fixed in this post. See the <a href="#models">current rankings</a> or <a href="#method">read the methodology</a>.</p>`
  },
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
