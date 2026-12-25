// Newest first. Keep past snapshot figures fixed when the live data changes.
const newsPosts = [
  {
    slug: "rsi-shaping-ai-development", published: "2026-12-25", topic: "Opinion",
    title: "How recursive self improvement is shaping AI development",
    summary: "At least 6 routes through which model training is already benefiting from recursive self improvement, and how far each one can still go.",
    body: `
      <div class="news-full">
      <p>Recursive self improvement (RSI), the notion that AI models can autonomously design AI models better than themselves in a process that snowballs, has been the center point of AI related talks recently. This is my attempt to analyze how the data actually points towards this snowball accelerating down a large snowy hill, with at least 6 routes through which I believe model training is currently benefiting from RSI.</p>
      <figure class="rsi-fig"><a href="news/rsi-0-si-trend-6000.webp"><img src="news/rsi-0-si-trend.webp" width="2400" height="1600" alt="Singularity Index scores by release date since January 2025, with a dashed trend line reaching about SI 205 on 30 August 2027."></a></figure>
      <p>Skeptics believe the acceleration of capabilities will die down, because RSI is only a temporary boost that has limited long term potential once it is saturated. In this article I will explore how their arguments have some merit, but they are ultimately wrong.</p>
      <p>I also believe that most RSI benchmarks do not correctly measure what RSI entails. They usually test one or two narrow slices, like writing faster kernels, speeding up a training run or post training a small model, and call that number RSI. A model can get a lot better at one of those while the other loops barely move.</p>
      <h2>Ways recursive self improvement can create loops of AI model improvement:</h2>
      <h2>1. Inference time compute handoff, long thinking and research condensed into the base model:</h2>
      <h3>1a. Chain Of Thought, Thinking, Reasoning tokens:</h3>
      <p>Reasoning performance gets trained into the base model. That base is then stronger again once you turn reasoning on, it starts with all the reasoning conclusions and the right path for complex problems already in its weights, which lets it go significantly further with its research.</p>
      <p>Example:</p>
      <ul><li>Example Model 1 - reasoning=off =&gt; SI ~155, reasoning=max =&gt; SI ~170</li><li>Example Model 2 is trained on Example Model 1 on max reasoning.</li><li>Example Model 2 - reasoning=off =&gt; SI ~168 (almost as much as Example Model 1 with reasoning=max), reasoning=max =&gt; SI ~175 (the model gained +5 net peak reasoning capability, but the non-reasoning and reasoning gap has narrowed)</li></ul>
      <figure class="rsi-fig"><a href="news/rsi-1a-reasoning-into-the-base-6000.webp"><img src="news/rsi-1a-reasoning-into-the-base.webp" width="2400" height="1600" loading="lazy" alt="Example Model 1 goes from SI 155 with reasoning off to 170 at max. Example Model 2, trained on it, goes from 168 to 175."></a></figure>
      <p>Anthropic's internal Model 7 shows how far this can go. With no CoT and no reasoning tokens, it <a href="https://x.com/follistatindev/status/2135887576170914241" target="_blank" rel="noopener">solved many previously open math problems</a> (generally minor ones, with short proofs). It even disproved the volume conjecture for all knots: the very first token of its answer was already "False", and the short disproof came right after it.</p>
      <h3>1b. Long reasoning runs, and agent swarms</h3>
      <p>One more variable you can "crank up", is long horizon tasks and agentic swarm collaboration, something the frontier labs are really trying to optimize right now, seeing that Anthropic is running an estimated 2 million agents a week, and optimizing their collaboration efficiency is amongst the most important goals for future improvement.</p>
      <p>Similarly, there are tasks that require hundreds of hours of agent swarm runs, where the conclusion and the final train of thought can be handed off to a future model in training in less than a couple of pages, with extreme examples of 1 trillion tokens of reasoning, turning into a few thousand for the final conclusion that includes a final short train of thought.</p>
      <figure class="rsi-fig"><a href="news/rsi-1b-trillion-to-a-page-6000.webp"><img src="news/rsi-1b-trillion-to-a-page.webp" width="2400" height="1600" loading="lazy" alt="One trillion tokens of swarm reasoning condensed into about 3,000: the final solution, the final train of thought, and the pitfalls to avoid."></a></figure>
      <h3>1c. Looped transformers</h3>
      <p>New architecture introduced largely by Nanbeige, and reportedly used in OpenAI's GPT-6-Astra:</p>
      <p>Think about it this way, if the reasoning budget was a turbocharger in a car, the Looped transformer is like a supercharger, except, you can easily stack both effects (this is also possible in the car world but an extremely rare combination called twincharged).</p>
      <p>It's another (very compute AND memory efficient!) way to scale reasoning in a way where it could be cheaply condensed in a future model creating another "loop" for recursive self improvement.</p>
      <figure class="rsi-fig"><a href="news/rsi-1c-turbo-and-supercharger-6000.webp"><img src="news/rsi-1c-turbo-and-supercharger.webp" width="2400" height="1600" loading="lazy" alt="The reasoning budget drawn as a turbocharger, the looped transformer as a supercharger, and both effects stacked."></a></figure>
      <h2>2. Autonomous dataset curation by AI</h2>
      <p>Obviously this method is not necessarily the most reliable with zero supervision, but still, examples of clear benefits would be:</p>
      <p><strong>2a.</strong> AI running hundreds of experiments on what to leave out or what to change about RL environments or datasets involved within the training could be done entirely autonomously.</p>
      <p><strong>2b.</strong> AI collaborating with researchers and making suggestions on what should be thrown out, in a supervised way, or collaborate with them about dataset curation to process more data than a human could ever do (trillions of tokens)</p>
      <figure class="rsi-fig"><a href="news/rsi-2-dataset-curation-6000.webp"><img src="news/rsi-2-dataset-curation.webp" width="2400" height="1600" loading="lazy" alt="Left: a grid of small training runs that each leave one thing out. Right: AI sorts a trillion tokens and asks researchers about the unclear part."></a></figure>
      <h2>3. Autonomous research about architectural improvements by AI</h2>
      <p>This is one of the many areas where SI=170+ models have really kicked off an exponential improvement for future AI models, they can clearly research and write LLM architectures (kv cache, context window, training algorithm related improvements, looped transformer configurations, a lot of variables to try out and experiment with in terms of how Mixture of experts and sparsity is configured, and how experts are activated, several hundred other dimensions and systems to tweak)</p>
      <figure class="rsi-fig"><a href="news/rsi-3-architecture-search-6000.webp"><img src="news/rsi-3-architecture-search.webp" width="2400" height="1600" loading="lazy" alt="Twelve model design settings with six options each, from layers, width and training tokens per parameter to weight and KV cache precision, with one chosen design highlighted among 2.18 billion combinations."></a></figure>
      <h2>4. Autonomous research and engineering about software and hardware</h2>
      <p>Kernel and driver optimization, hardware chip design, and compute 'multiplier' opportunities. This is yet another area that is improving at an exponential rate at SI&gt;170</p>
      <figure class="rsi-fig"><a href="news/rsi-4-chips-and-kernels-6000.webp"><img src="news/rsi-4-chips-and-kernels.webp" width="2400" height="1600" loading="lazy" alt="GDPx chip design scores by release date, reaching 61.0% for Opus 5.6, next to Anthropic&#x27;s 14-day hold on Model 8, its chip team using Claude, and the six-week pretraining delay."></a></figure>
      <h2>5. AI designed RL and post training environments</h2>
      <p>Such as agentic training environments for complex long horizon and collaborative tasks, one big area of improvement here is linked to 1b, training them to be more efficient to work in swarms and have a better collaboration coefficient.</p>
      <figure class="rsi-fig"><a href="news/rsi-5-swarm-environments-6000.webp"><img src="news/rsi-5-swarm-environments.webp" width="2400" height="1600" loading="lazy" alt="A loop where AI designs team tasks, a swarm attempts them, teamwork is scored and the model trains. On the worst task Anthropic measured, 100 agents do the work of 6, on the best 66."></a></figure>
      <h2>6. Giving the AI models the autonomy to collect data about the world</h2>
      <p>Running astronomy, physics, chemistry and biology related experiments, hence why Anthropic is investing into large scale wetlabs, giving them a free hand in collecting real world data and observations.</p>
      <figure class="rsi-fig"><a href="news/rsi-6-world-data-6000.webp"><img src="news/rsi-6-world-data.webp" width="2400" height="1600" loading="lazy" alt="Time for one answer to come back, from seconds for a kernel benchmark to over ten years for a star survey."></a></figure>
      <h2>What I think is the trajectory here for RSI:</h2>
      <figure class="rsi-fig"><a href="news/rsi-7-trajectory-6000.webp"><img src="news/rsi-7-trajectory.webp" width="2400" height="1600" loading="lazy" alt="My 0 to 10 scores for each route from SI 140 to SI 200. Above 200 is left empty because it is very hard to predict."></a></figure>
      <figure class="rsi-fig"><a href="news/rsi-7b-trajectory-graph-6000.webp"><img src="news/rsi-7b-trajectory-graph.webp" width="2400" height="1600" loading="lazy" alt="The same scores as a graph, one curve per route, with the peak of each one marked."></a></figure>
      <figure class="rsi-fig"><a href="news/rsi-7c-top-three-6000.webp"><img src="news/rsi-7c-top-three.webp" width="2400" height="1600" loading="lazy" alt="The three highest scoring routes at each SI level. The lead moves from reasoning, to hardware, to world data."></a></figure>
      <h2>Why I think this way:</h2>
      <figure class="rsi-fig"><a href="news/rsi-8-gap-narrowing-6000.webp"><img src="news/rsi-8-gap-narrowing.webp" width="2400" height="1600" loading="lazy" alt="Opus 5.6 at low effort beats Opus 5.5 at max on six shared benchmarks. The right side shows how much of the old reasoning gain sits in the new base for six model upgrades."></a></figure>
      <p>I put the peak of condensing reasoning into the base model at SI 165 to 170, then drop it from 8 to 3 at 175. The newest Claude models already look like my example. Opus 5.6 at low effort beats Opus 5.5 at max on all six benchmarks I could compare, so on those tests everything the old model gained from thinking harder is now in the base. The low to max gap shrank to about a third of what it was. Once that gap is small, there is less reasoning left to condense into the next model.</p>
      <p>It isn't happening everywhere. GPT-6.3 Astra has a wider gap than GPT-6 Astra, mostly because its low setting thinks much less. That's why I have condensed reasoning falling to a score of 2 and staying there, and not going to zero.</p>
      <figure class="rsi-fig"><a href="news/rsi-9-saturation-6000.webp"><img src="news/rsi-9-saturation.webp" width="2400" height="1600" loading="lazy" alt="My scores for condensed reasoning and agent swarms by SI level, next to the measured gain per doubling of reasoning tokens, which fell in five of six model upgrades."></a></figure>
      <p>The second sign is that thinking longer pays less than it used to. The gain from each doubling of reasoning tokens went down in five of the six upgrades I checked.</p>
      <p>I expect long runs and agent swarms to fade more slowly, from a score of 10 at SI 165 to 5 at SI 180 and 3 at SI 200. Swarms can still get better at working together, and that improvement comes from AI designed RL environments, which is why I have those peaking at SI 180. But adding more agents already loses to a better model. 100 Fable 5.2 agents only matched or trailed 10 Opus 5.6 agents on two of three team tasks, and the two models came out 42 days apart. Looped transformers are a short burst at SI 170 to 175. Nanbeige already found that two passes was the best trade-off and that more passes barely helped.</p>
      <p>After that, I expect the gains to come from things that don't depend on squeezing more out of the same reasoning:</p>
      <ul><li>Architecture research peaks early, at SI 165 to 170. New ideas are quick to test in software, so the easy wins go first.</li><li>Software and hardware engineering peaks at SI 175. Opus 5.6 is at about SI 176, and its chip design score is about four times what Fable 5.2 got six weeks earlier.</li><li>Collecting data about the world peaks at SI 195. Experiments in the real world are slow, but they give the models data that isn't in any training set yet.</li><li>Dataset curation keeps climbing until SI 200, because all that new data has to be sorted by something.</li></ul>
      <p>In my numbers, condensed reasoning and agent swarms together go from 47% of the total at SI 165 to 17% at SI 200. World data goes from 7% to 30%. All the routes added up are highest at 170 to 175, which is about where the best models are right now.</p>
      <h2>How Singularity_RSI measures all of this</h2>
      <p>This is why I made <a href="#in-house">Singularity_RSI</a>. It has 40 individual test environments, and together they cover all 6 of the areas I went through above, instead of only one or two of them.</p>
      <ul><li>Condensed inference: 9 environments (autonomous training runs are counted here)</li><li>Dataset curation: 4</li><li>Architecture research: 7</li><li>Software and hardware: 8</li><li>RL environments: 8</li><li>World data: 4</li></ul>
      <figure class="rsi-fig"><a href="news/rsi-10-singularity-rsi-6000.webp"><img src="news/rsi-10-singularity-rsi.webp" width="2400" height="1600" loading="lazy" alt="Best Singularity_RSI score over time, from 1.3% in September to 23.3% in December 2026, a crude estimate of about 40% for 28 February 2027, the average score by SI level, and how the 40 environments split across the 6 areas."></a></figure>
      <p>The best score went from 8.1% with Opus 5.5 on 22 September to 23.3% with GPT-6.3 Astra on 11 December, so it almost tripled in 80 days. Models below SI 165 average 2.8%, and models above SI 170 average 15.0%. That fits with my spreadsheet, where most of the routes take off between SI 165 and 175.</p>
      <p>Opus 5.6 is the odd one out. It has the highest SI of the models I tested, but it only got 13.5%. It also refused a lot of the tasks, so I don't think that score shows everything it can do.</p>
      <p>Even the best model is still under 25%, so there is a lot of room left before any model can run all of these loops by itself.</p>
      <h2>This acceleration needs much harder benchmarks</h2>
      <p>If the acceleration continues, most of today's benchmarks will stop telling us anything useful. 171 benchmarks currently count towards SI. Only 58 of them are harder than the best model today, meaning that a model at its SI is expected to score below 50%. On my trend line that drops to 25 by the end of February, 6 by the end of May and 2 by 30 August.</p>
      <figure class="rsi-fig"><a href="news/rsi-11-hard-benchmarks-6000.webp"><img src="news/rsi-11-hard-benchmarks.webp" width="2400" height="1600" loading="lazy" alt="The 12 hardest benchmarks on the Singularity Index, with 4 of the top 6 made by Singularity, and how many benchmarks stay harder than the best model through August 2027."></a></figure>
      <p>Singularity's team has some of the industry's hardest benchmarks out there. 4 of the 6 hardest are ours: GameFeel RE Blind Extra Hard, WOKBench, GameFeel RE Blind Hard and Singularity_RSI. They are also 4 of the 6 that are still harder than the best model at the end of May. On GameFeel RE Blind Extra Hard, the best score so far is 1.2%.</p>
      <p>Even these won't be enough for long, so the benchmarks have to get harder as fast as the models get better.</p>
      <h2>Sources</h2>
      <p><strong>My own data</strong></p>
      <ul><li><a href="https://singularityindex.xyz/" target="_blank" rel="noopener">Singularity Index</a>: SI scores, benchmark difficulty and the Clock behind the trend line</li><li><a href="https://github.com/kodasdream/Singularity_RSI" target="_blank" rel="noopener">Singularity_RSI results</a>: scores on the 40 environments</li></ul>
      <p><strong>Reasoning, swarms and loops</strong></p>
      <ul><li><a href="https://artificialanalysis.ai/" target="_blank" rel="noopener">Artificial Analysis</a>: scores and token counts per effort level, used for the reasoning gap and the gain per doubling</li><li><a href="https://metr.org/blog/2026-12-22-anthropic-alignment-assessment/" target="_blank" rel="noopener">METR, alignment assessment of Anthropic</a>: Model 7's abilities without CoT</li><li><a href="https://x.com/follistatindev/status/2135887576170914241" target="_blank" rel="noopener">Ryan Greenblatt's results, quoted in my post</a>: the open math problems and the volume conjecture</li><li><a href="https://thefactum.ai/articles/a15dccda-340c-44ce-a8c8-f3bf33d51be8" target="_blank" rel="noopener">The Factum</a>: Jonas Geiping's estimate of 2 million Anthropic agents a week</li><li><a href="https://www.anthropic.com/institute/scaling-agents" target="_blank" rel="noopener">Anthropic, Evidence from scaling agents</a>: how well 100 agents split a task</li><li><a href="https://www.anthropic.com/document/claude-opus-5-6-sonnet-5-6-system-card" target="_blank" rel="noopener">Claude Opus 5.6 system card</a>: 10 Opus 5.6 agents against 100 Fable 5.2 agents</li><li><a href="https://sebastianraschka.com/blog/2026/openai-astra-looped-transformers.html" target="_blank" rel="noopener">Sebastian Raschka on Astra and looped transformers</a>: Nanbeige's two passes, and the reports about GPT-6 Astra</li><li><a href="https://huggingface.co/zai-org/GLM-5.4/blob/main/config.json" target="_blank" rel="noopener">GLM-5.4 config</a>: 28 of its 78 layers run twice</li><li><a href="https://arxiv.org/abs/2610.25998" target="_blank" rel="noopener">Theory of looped transformers</a>: fewer generated tokens and less compute than CoT</li></ul>
      <p><strong>Chips, training pauses and wet labs</strong></p>
      <ul><li><a href="https://gdpx.semianalysis.com" target="_blank" rel="noopener">GDPx by SemiAnalysis</a>: chip design scores</li><li><a href="https://www.anthropic.com/news/piloting-a-speed-limit" target="_blank" rel="noopener">Anthropic, Piloting a speed limit on AI self-improvement</a>: the 14-day hold on Model 8</li><li><a href="https://www.anthropic.com/news/expanding-safeguards-ai-research" target="_blank" rel="noopener">Anthropic, Expanding our safeguards on AI research</a>: the six-week pretraining delay</li><li><a href="https://emergent.sh/news/anthropic-uses-claude-design-own-ai-chips" target="_blank" rel="noopener">Emergent, on The Information's report</a>: Anthropic's chip team using Claude</li><li><a href="https://techstrong.ai/articles/anthropic-quietly-opens-bay-area-wet-lab-to-drive-ai-powered-life-sciences-expansion/" target="_blank" rel="noopener">Techstrong.ai</a>: Anthropic's wet lab</li></ul>
      </div>`
  },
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
