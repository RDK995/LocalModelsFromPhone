# Claude tier routing for a multi-agent coding harness (as of 2026-10-24)

Current routing being evaluated: coordinator = Opus 5.5; orchestrator = Opus; workers = Haiku / Sonnet / Opus by difficulty; verifiers = Haiku; reviewer = Sonnet floor, Opus when the diff contains Opus work; navigator + as-built = Haiku.

## 1. Capabilities, pricing, speed and context of each current model (and where Fable 5.1 sits)

### Takeaway
All four current models have a 1M context window, 128K max output and a June 2026 knowledge cutoff. They differ in price, speed and default effort. Fable 5.1 is the top tier: 2.5x Opus 5.5's per-token price, slower, and pitched at "demanding reasoning and long-horizon agentic work". But Opus 5.5 came out three weeks after Fable 5.1, and Anthropic says it matches Fable 5.1 on most tasks. On one independent index it scores higher than Fable 5.1 and costs less per task. Anthropic's own docs say to start with Opus 5.5 and move to Fable only when evals at higher effort still fall short.

### Cited Findings
- Official comparison table: Fable 5.1 "For demanding reasoning and long-horizon agentic work", latency "Slower", $10/$50 per MTok, default effort `high`. Opus 5.5 "For long-running agentic coding and knowledge work", "Moderate", $4/$20, default effort `medium`. Sonnet 5.5 "The best combination of speed and intelligence", "Fast", $2/$10, default `high`. Haiku 5.5 "For high-volume, latency-sensitive tasks such as classification, extraction, and routing", "Fastest", from $0.10/$0.50, default `medium`. All four: 1M context, 128K max output, reliable knowledge cutoff Jun 2026. — [Anthropic Models overview](https://platform.claude.com/docs/en/about-claude/models/overview.md)
- Anthropic guidance: "If you're unsure which model to use, start with Claude Opus 5.5 for most workloads. Use Claude Fable 5.1 for demanding reasoning and long-horizon agentic work, or when your evals on Claude Opus 5.5 at higher effort still fall short." — [Anthropic Models overview](https://platform.claude.com/docs/en/about-claude/models/overview.md)
- Cache reads cost 10% of base input in general, but 2.5% on Fable 5.1 and 5% on Opus 5.5 and Sonnet 5.5. Batch is 50% off. — [Anthropic Models overview](https://platform.claude.com/docs/en/about-claude/models/overview.md)
- Haiku 5.5 has two price cards: $0.10/$0.50 per MTok for prompts of 100K tokens or less, $0.50/$2.50 above that (Haiku 4.5 was $1/$5). It is aimed at "classification, routing, extraction, and sub-agent tasks" and is "substantially better at instruction following and at running as a sub-agent" than Haiku 4.5. — Anthropic claude-api skill model-migration guide (bundled docs, cached 2026-10-06; matches [Models overview](https://platform.claude.com/docs/en/about-claude/models/overview.md) "From $0.10")
- Release dates: Fable 5.1 on 2026-09-01 ([igeeksblog](https://www.igeeksblog.com/anthropic-claude-fable-5-1/), [Notebookcheck](https://www.notebookcheck.net/Claude-Fable-5-1-is-not-included-in-your-Pro-subscription.1385320.0.html)); Opus 5.5 on 2026-09-22 ([Thurrott](https://thurrott.com/a-i/anthropic/341913/anthropic-releases-claude-opus-5-5)); Sonnet 5.5 around late September 2026 (benchmark write-up dated 2026-09-29, [Apidog](https://apidog.com/blog/claude-sonnet-5-5-benchmarks/)); Haiku 5.5 on 2026-10-07 ([search summary of YourStory/Apidog coverage](https://yourstory.com/ai-story/claude-haiku-5-5-anthropic-small-ai-model)). The retirement dates in the [Models overview](https://platform.claude.com/docs/en/about-claude/models/overview.md) fit these: not sooner than Sep 1 / Sep 22 / Sep 28 / Oct 7, 2027.
- Several outlets report that Anthropic's launch post says Opus 5.5 reaches Fable 5.1-level performance on most tasks at 40% lower running cost than Opus 5. — [Thurrott](https://thurrott.com/a-i/anthropic/341913/anthropic-releases-claude-opus-5-5); [Blog du Modérateur](https://www.blogdumoderateur.com/claude-opus-5-5-anthropic/) (headline: "Anthropic promet le niveau de Fable 5.1 pour 40 % moins cher")
- Artificial Analysis Intelligence Index v4.3: Opus 5.5 = 58, Fable 5.1 about 53, Opus 5 about 51. Cost per AA benchmark task: Opus 5.5 $5.98 vs Fable 5.1 $7.63. The article adds that Opus 5.5 "uses more tokens than earlier Opus models". — [The Batch / DeepLearning.AI](https://www.deeplearning.ai/the-batch/claude-opus-5-5-leaps-forward)
- Anthropic's own knowledge-work quality threshold: Opus 5.5 passed 16 of 18 attempts; Fable 5.1 and Opus 5 failed every attempt. This is Anthropic's internal test, not an independent one. — [The Batch](https://www.deeplearning.ai/the-batch/claude-opus-5-5-leaps-forward)
- Opus 5.5 vs Opus 5 (Anthropic testing): at default `medium` effort it matched or beat Opus 5's `high` on multistep coding in a real repository, "in fewer steps and with about half the tokens", and on code review "catches more bugs with fewer false alarms". Thinking cannot be turned off. Fast mode costs $8/$40, runs up to 2.5x faster output, and is Claude API only. — bundled Anthropic model-migration guide; fast mode also in [The Batch](https://www.deeplearning.ai/the-batch/claude-opus-5-5-leaps-forward)
- Fable 5.1 behaviour: thinking is always on, turns can run "many minutes" on hard tasks, and prompts written for earlier models "are often too prescriptive". Parallel / asynchronous sub-agents are "dependable", and "Separate fresh-context verifier sub-agents tend to outperform self-critique." — bundled Anthropic model-migration guide (Migrating to Claude Fable 5.1)
- Safety fallback: Opus 5.5 and Fable route sensitive cyber/bio queries to Opus 4.8. — [The Batch](https://www.deeplearning.ai/the-batch/claude-opus-5-5-leaps-forward); [Claude Code model config](https://code.claude.com/docs/en/model-config)

### Inferences
- Fable 5.1 does not clearly beat Opus 5.5 on capability. It costs 2.5x per token and is slower. For this harness, Fable is at most a targeted tool, not a default. The best fit is the occasional ambiguous root-cause diagnosis, like the "why does job 0X keep getting stuck" analyses. Claude Code's docs list that kind of work as Fable's use case.
- Opus 5.5's price ($4/$20) is only 2x Sonnet 5.5's ($2/$10). Before this generation the Opus/Sonnet price gap was larger in practice. That makes "use Opus wherever judgement matters" much cheaper than it used to be.

### Gaps
- I found no published tokens/second figures for any of the four models, only Anthropic's relative labels (Slower / Moderate / Fast / Fastest).
- I could not open Anthropic's launch posts or system cards directly. Several figures come from secondary write-ups that cite them.

## 2. Coding benchmarks per tier, and tier differences in code review / bug finding

### Takeaway
Benchmarks show a large gap between Haiku 5.5 and Sonnet 5.5 on agentic coding (Terminal-Bench 4.0: 39.2% vs 70.6%; SWE-bench Pro: 64.8 vs 81.3). On standard coding benchmarks the Sonnet 5.5 vs Opus 5.5 gap is moderate and mixed: Sonnet even leads on Anthropic's Terminal-Bench run. On hard code-review cases, though, Opus 5.5 is clearly better than Sonnet 5.5 in the only head-to-head data found (CodeRabbit): it caught 8 of 13 hard bugs vs 6 of 13, with 66.7% vs 41.2% of its comments useful. Treat all of this as early: the sources are vendor or secondary, the samples are small, and different trackers disagree.

### Cited Findings
- SWE-bench Pro, per system-card figures reported by Apidog: Opus 5.5 89.9; Sonnet 5.5 81.3; Haiku 5.5 64.8; Sonnet 5 63.2. — [Apidog Sonnet 5.5](https://apidog.com/blog/claude-sonnet-5-5-benchmarks/); [Apidog Haiku 5.5](https://apidog.com/blog/claude-haiku-5-5-benchmarks/). Contradicted by [Benchmark List](https://benchmarklist.com/models/anthropic-claude-sonnet-5.5/), which shows Sonnet 5.5 at 61.0% on SWE-bench Pro. That may be a different harness or scaffold; I could not resolve the conflict.
- Fable 5.1 SWE-bench Pro 81.2% (Scale AI run, via aggregators). Anthropic did not headline a SWE-bench number for 5.1. The widely quoted ~94-95% SWE-bench Verified score belongs to Fable 5, not 5.1. — [search summary of emergent.sh / Benchmark List / BenchLM](https://benchmarklist.com/models/anthropic-claude-fable-5.1/). The Fable 81.2 and Opus 89.9 SWE-bench Pro figures come from different sources (Scale vs Anthropic system card), so they are not directly comparable.
- SWE-bench Multilingual: Opus 5.5 93.9; Sonnet 5.5 90.3; Haiku 5.5 83.7. SWE-bench Multimodal: 61.4 / 54.3 / 30.7. — [Apidog Sonnet](https://apidog.com/blog/claude-sonnet-5-5-benchmarks/); [Apidog Haiku](https://apidog.com/blog/claude-haiku-5-5-benchmarks/)
- Terminal-Bench 4.0, Anthropic launch tables: Sonnet 5.5 70.6% (max); Opus 5.5 66.4% (xhigh) / 64.8% (max); Haiku 5.5 39.2% (max); Sonnet 5 10.3%. — [Apidog Sonnet](https://apidog.com/blog/claude-sonnet-5-5-benchmarks/), [Apidog Haiku](https://apidog.com/blog/claude-haiku-5-5-benchmarks/). Independent runs are lower: Artificial Analysis 63.6% for Sonnet 5.5 ([Apidog](https://apidog.com/blog/claude-sonnet-5-5-benchmarks/)); Opus 5.5 59.6% "tied for first" ([The Batch](https://www.deeplearning.ai/the-batch/claude-opus-5-5-leaps-forward)); Vals.ai Fable 5.1 58.08% ±3.31 ([Vals.ai](https://www.vals.ai/comparisons/anthropic_claude-fable-5-1-vs-openai_gpt-5.6-sol)).
- Sonnet 5.5 effort sensitivity on Terminal-Bench: 20.0% at low up to 70.6% at max. — [Apidog Haiku](https://apidog.com/blog/claude-haiku-5-5-benchmarks/)
- Other coding rows: FrontierCode 1.1 Main: Opus 5.5 54.4, Sonnet 5.5 52.1 (xhigh) / 46.2 (max), Haiku 5.5 46.4 (max). CursorBench 4.0: Opus 5.5 57.8, Sonnet 5.5 55.5. ProgramBench (long context): Opus 91.2 vs Sonnet 79.7. — [Apidog Sonnet](https://apidog.com/blog/claude-sonnet-5-5-benchmarks/); [Apidog Haiku](https://apidog.com/blog/claude-haiku-5-5-benchmarks/)
- Anthropic: Sonnet 5.5 and Opus 5.5 "remain better choices for complex agentic coding tasks" than Haiku 5.5. This is quoted from the Haiku launch post by a secondary source. — [Apidog Haiku](https://apidog.com/blog/claude-haiku-5-5-benchmarks/)
- Anthropic, Sonnet 5.5 vs Sonnet 5: "On most agentic coding evals it scored higher at `medium` than Claude Sonnet 5 did at `high`, typically at under a fifth of the cost." — bundled Anthropic model-migration guide
- CodeRabbit, Opus 5.5 (2026-09-22). OSS set (80 known bugs): baseline 49/80, Opus 5.5 Standard 51/80 (38.6% precision), Max 50/80 (35.7%). Hard "Signal" set (13): baseline 5/13 (29.4% precision), Opus 5.5 Standard 8/13 (66.7%), Max 10/13 (52.0%). Tokens +40-60% vs baseline. Standard is "the suggested starting point". — [CodeRabbit Opus 5.5](https://www.coderabbit.ai/blog/opus-5-5-model-review)
- CodeRabbit, Sonnet 5.5 (2026-09-28). Signal set: thinking on 6/13 (41.2% precision), thinking off 5/13, Sonnet 5 4/13. About $0.47 per review vs $1.16 for Sonnet 5, about 2x faster. Opus 5.5 is stronger on hard cases, and Sonnet 5.5 "does not close that gap". Recommended as the main pass on every PR, with Opus 5.5 for high-risk changes. 4 of 13 hard cases beat every Sonnet setup tried. — [CodeRabbit Sonnet 5.5](https://coderabbit.ai/blog/sonnet-5-5-model-review)
- Anthropic on reviewer prompts (true from Opus 4.7 through Opus 5 and Sonnet 5): if a review prompt says "only report high-severity issues" or "be conservative", newer models follow it literally and measured recall falls. Ask the reviewer to report everything with confidence and severity, then filter in a separate step. — bundled Anthropic model-migration guide
- No independent precision/recall benchmark covers the 5.5 models yet. Factory's review benchmark was last updated April 2026 (top Claude entry Opus 4.6, F1 59.8%). — [Factory review benchmark](https://docs.factory.ai/benchmarks/review-benchmark) (via search summary; OLDER DATA)

### Inferences
- Haiku 5.5 as a code-writing worker is the weakest link in the current routing. Its agentic coding scores are roughly 55-80% of Sonnet 5.5's. Given the project's history of re-runs blamed on "AI variance", sending even "easy" coding tasks to Haiku probably costs more in re-tries than it saves.
- For review, the evidence favours Opus 5.5 over Sonnet 5.5, especially for finding hard bugs. That is exactly what a milestone gate needs: a missed bug there costs a whole fix cycle or a failed live run.

### Gaps
- No Fable 5.1 code-review benchmark was found.
- No published numbers exist for Haiku 5.5 as a reviewer or verifier.
- The CodeRabbit samples are small (13 hard cases), and the Sonnet 5.5 OSS judge scoring was still pending.

## 3. Anthropic guidance on subagent model choice, orchestrator-worker patterns, and Claude Code `model` frontmatter

### Takeaway
Claude Code subagents accept `model: sonnet | opus | haiku | fable | inherit | <full ID>` and a separate `effort` field. On a Claude subscription, the aliases currently resolve to the 5.5 models. Anthropic's model-choice advice is simple: smaller models for well-specified routine work, larger ones for ambiguous work, and default effort unless there is a reason. Anthropic's orchestrator-worker evidence (a strong lead with cheaper workers) is older (June 2025) and from research, not coding. It also warns that multi-agent setups use about 15x the tokens of a chat.

### Cited Findings
- Frontmatter `model` accepts "`sonnet`, `opus`, `haiku`, `fable`, a full model ID such as `claude-opus-5-5`, or `inherit`". The model is picked in this order: per-invocation parameter → frontmatter → `CLAUDE_CODE_SUBAGENT_MODEL` → main conversation's model. `CLAUDE_CODE_SUBAGENT_MODEL_FORCE=1` makes every subagent use one model and ignores frontmatter. A family alias such as `opus` resolves to the main conversation's exact model when that model is in the same family. "There is no per-subagent thinking setting." — [Claude Code subagents docs](https://code.claude.com/docs/en/sub-agents)
- Frontmatter `effort`: "Effort level when this subagent is active. Overrides the session effort level, but not the CLAUDE_CODE_EFFORT_LEVEL environment variable. Options: low, medium, high, xhigh, max". A per-invocation `effort` parameter exists from v2.1.292. — [Claude Code subagents docs](https://code.claude.com/docs/en/sub-agents)
- The docs' only explicit subagent model advice: "Control costs by routing tasks to faster, lower-cost models like Haiku", plus an example that redefines Explore with `model: haiku`. When the main session runs Fable, the built-in Explore subagent runs on Opus. — [Claude Code subagents docs](https://code.claude.com/docs/en/sub-agents)
- Alias resolution on the Anthropic API and subscription: `opus` → Opus 5.5, `sonnet` → Sonnet 5.5, `haiku` → Haiku 5.5, `fable` → Fable 5.1. On Bedrock/Google Cloud, `sonnet` → Sonnet 4.5 and `haiku` → Haiku 4.5. `opusplan` = Opus in plan mode, Sonnet in execution. — [Claude Code model config](https://code.claude.com/docs/en/model-config)
- Effort in Claude Code: default `medium` on Opus 5.5, Sonnet 5.5 and Haiku 5.5. `high` is for "Work where verification matters or edge cases are likely, such as fixing a bug in an existing codebase". `max` "may show diminishing returns and is prone to overthinking". "Opus 5.5 at `medium` matches or exceeds Opus 5 at `high`." — [Claude Code model config](https://code.claude.com/docs/en/model-config)
- Fable guidance in Claude Code: "Describe the outcome, not the steps"; "Hand it ambiguous problems: root-cause investigations, outage debugging, and architecture decisions"; "Skip the verification reminders". — [Claude Code model config](https://code.claude.com/docs/en/model-config)
- "Choose smaller models for more routine tasks and larger models for more complex or ambiguous tasks." "Larger models handle ambiguity better, while smaller models do better with specific execution instructions." "If Claude has all the pertinent context, clearly tried, and still got it wrong, that's a signal to pick a more capable model. If Claude got it wrong by skipping a file, not running the tests... pick a higher effort level." For most tasks, use the model's default effort. (2026-07-07; this predates the 5.5 models and mentions Opus 4.8.) — [Claude blog: Choosing a model and effort level](https://claude.com/blog/claude-model-and-effort-level-in-claude-code)
- Orchestrator-worker evidence (OLDER DATA, 2025-06-13): an Opus 4 lead with Sonnet 4 subagents beat single-agent Opus 4 by 90.2% on a research eval. Multi-agent systems use about 15x the tokens of chat. Coding has "fewer truly parallelizable tasks than research", so it is a weaker fit. — [Anthropic multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system)
- Anthropic on Opus 5 (likely carries to 5.5, which reuses those prompts as a starting point): Opus 5 reaches for subagents readily, which multiplies cost. "Separate verification steps carried over from prior models are likely redundant now" when they are self-verification instructions. Opus 5.5 guidance says to re-test the Opus 5 prompts rather than carry them over. — bundled Anthropic model-migration guide
- Haiku 5.5 and Sonnet 5.5 at `low`/`medium` effort "sometimes report a code change as done without running a check". Anthropic supplies a system-prompt paragraph to fix this. — bundled Anthropic model-migration guide (Haiku 5.5 and Sonnet 5.5 sections)
- Haiku 5.5 with long coding-agent system prompts at `low` effort "sometimes stops early and hands the task back". Going from low to medium roughly halved early stops and more than doubled output tokens. — bundled Anthropic model-migration guide
- Cognition's Devin Fusion pairs an Opus 5.5 lead with a Haiku 5.5 "sidekick" (66.2 on FrontierCode). — [Apidog Haiku](https://apidog.com/blog/claude-haiku-5-5-benchmarks/)

### Inferences
- The harness's design matches Anthropic's pattern: a strong lead, cheaper bounded workers, and separate fresh-context verifiers. Anthropic's Fable guidance explicitly favours fresh-context verifiers over self-critique. The open question is not the shape but the tier assignments.
- Set `effort` explicitly in each agent's frontmatter. The 5.5 defaults (`medium`) are lower than what earlier tuning probably assumed. Suggested: orchestrator/reviewer `high`; workers `medium` (`high` for bug-fix tasks); verifier/navigator `low` or `medium`.
- Any agent with `model: opus` gets Opus 5.5 automatically now. No ID change is needed unless the project pins full model IDs. If the harness ever runs on Bedrock/Google Cloud, `sonnet`/`haiku` silently map to 4.5-era models.

### Gaps
- Anthropic publishes no guidance on model choice for each role in a coding harness like this one (orchestrator vs reviewer vs verifier).
- I did not read the related Anthropic article "Building agents: When to fold subagents into your main agent loop".

## 4. Is a Sonnet reviewer floor adequate? Should the reviewer or orchestrator move? Is Haiku enough for verification?

### Takeaway
- **Reviewer:** Sonnet 5.5 is a reasonable first pass, but the evidence says Opus 5.5 finds noticeably more hard bugs with higher precision, at only 2x Sonnet's per-token price. Moving the reviewer to Opus 5.5 always, at standard or `high` effort, is the change most likely to improve quality.
- **Orchestrator and coordinator:** keep them on Opus 5.5. Fable 5.1 isn't worth the cost here.
- **Verifier:** Haiku 5.5 is adequate for mechanical re-runs, as long as its prompt forbids reporting anything it did not run and its context stays under 100K tokens.
- **Haiku as a coding worker:** this is the weakest assignment and should probably be raised to Sonnet 5.5.

### Cited Findings
- On hard bugs, Opus 5.5 Standard caught 8/13 at 66.7% precision vs Sonnet 5.5 (thinking on) at 6/13 and 41.2%. CodeRabbit recommends Sonnet 5.5 for every-PR passes and Opus 5.5 for high-risk changes. — [CodeRabbit Sonnet 5.5](https://coderabbit.ai/blog/sonnet-5-5-model-review); [CodeRabbit Opus 5.5](https://www.coderabbit.ai/blog/opus-5-5-model-review)
- Opus 5.5 at higher effort ("Max") caught more hard bugs (10/13) but at lower precision (52%) and with more comments. Standard had the best balance. — [CodeRabbit Opus 5.5](https://www.coderabbit.ai/blog/opus-5-5-model-review)
- Opus 5.5 on code review "catches more bugs with fewer false alarms" than Opus 5. — bundled Anthropic model-migration guide
- Anthropic recommends Opus 5.5 as the default for "long-running agentic coding and knowledge work", and Fable only when Opus 5.5 at higher effort falls short. — [Models overview](https://platform.claude.com/docs/en/about-claude/models/overview.md)
- Haiku 5.5's stated fit: "high-volume, latency-sensitive tasks such as classification, extraction, and routing" and sub-agent tasks. — [Models overview](https://platform.claude.com/docs/en/about-claude/models/overview.md); bundled migration guide
- Risk for verifiers: at low/medium effort, Haiku 5.5 sometimes reports a check as done without running it. Anthropic gives a prompt fix ("A syntax-only check, or a check command that failed to start, does not count... say which one you did not run and why"). — bundled Anthropic model-migration guide
- Haiku 5.5's price jumps 5x (to $0.50/$2.50) on prompts over 100K tokens. A Claude Code tips site observed a custom Haiku subagent starting at ~8K tokens per request (staying on the cheap rate), while the main session started at ~51K and crossed 100K. — bundled migration guide; [wmedia.es via search summary](https://wmedia.es/en/tips/claude-code-haiku-5-5-subagents)

### Inferences
- **Reviewer.** The current rule ("Opus only if the diff had Opus work") ties review strength to how hard the task looked beforehand, not to how risky the result is. Bugs from Sonnet- or Haiku-written code are just as costly at the milestone gate. The reviewer runs once per milestone or fix cycle, so it is a small share of total tokens. Moving it to Opus 5.5 always, at `high` or default effort, buys better catch rate and precision cheaply. The reviewer prompt should also not tell it to "only report high-severity" findings. Have it report everything with severity, and let the orchestrator filter.
- **Orchestrator.** The orchestrator plans, routes and judges evidence: ambiguous judgement work, which is what Opus is for. Moving it down to Sonnet saves little (half the per-token price) and adds risk to every task in a milestone. Moving it up to Fable 5.1 costs 2.5x per token, draws down a shared weekly cap faster on Max, and has no clear quality edge over Opus 5.5. Keep it on Opus 5.5 and set `effort: high` explicitly.
- **Coordinator.** Stays on Opus 5.5. One option: switch to `fable` only for one-off deep diagnoses (repeated live-run failures), since Claude Code docs name root-cause investigation as Fable's use case.
- **Verifier.** Re-running a given command and reporting exit code, output and files touched needs no judgement. Haiku 5.5 fits, and it is far better at instruction following than Haiku 4.5. Two safeguards are needed: (a) add Anthropic's "a check that did not run does not count" wording, and require the raw command output verbatim; (b) keep verifier inputs small so they stay under the 100K price break. If verifier reports ever turn out wrong, move it to Sonnet 5.5 at `low`/`medium`. That is still cheap.
- **Workers.** Consider making Sonnet 5.5 the floor for anything that writes code. Keep Haiku for genuinely mechanical edits only (renames, one-line fixtures, copying text). Anthropic says Sonnet 5.5 at `medium` beats Sonnet 5 at `high` at under a fifth of the cost, so the Sonnet floor is cheaper than it looks.
- **Navigator / as-built.** Haiku is appropriate. These are lookups and diagram-from-diff tasks with clear specs. As-built has to spot contradictions with claims; if it misses them, Sonnet is the next step.

### Gaps
- No direct evidence exists on Haiku 5.5's accuracy as a test re-runner or verifier. The recommendation is inferred from its stated strengths and known failure mode.
- No head-to-head of Sonnet 5.5 vs Opus 5.5 as a planner/orchestrator was found.

## 5. Cost and usage implications on a subscription plan

### Takeaway
On Pro/Max/Team, Claude Code defaults to Opus 5.5, and every model draws from one shared weekly limit. Fable 5.1 is capped at 50% of the weekly limit on Max and premium seats, uses that limit faster, and needs paid usage credits on Pro. Anthropic does not publish per-model rates for how fast each model uses up the limit. API prices are the best available proxy: Opus is 2x Sonnet, Sonnet is about 20x Haiku, and Fable is 2.5x Opus.

### Cited Findings
- "Pro, Max, Team, Enterprise, and Anthropic API: defaults to Opus 5.5." "Fable models are not the account-type default on any plan or provider." Depending on plan and seat tier, Fable can bill to usage credits; interactive sessions show a consent prompt, but "In non-interactive mode with the -p flag... Claude Code bills it without asking." — [Claude Code model config](https://code.claude.com/docs/en/model-config)
- Max and premium Team/Enterprise seats can spend "at most half of your weekly limit on Fable models without paying extra". This comes out of the same weekly limit, and Fable "burns through that limit faster". Pro and standard Team seats need usage credits for Fable 5.1. — [Notebookcheck (updated 2026-10-05)](https://www.notebookcheck.net/Claude-Fable-5-1-is-not-included-in-your-Pro-subscription.1385320.0.html)
- With the Opus 5.5 launch, Anthropic raised five-hour usage limits for Pro, Max and Team. — [search summary of Opus 5.5 launch coverage](https://thurrott.com/a-i/anthropic/341913/anthropic-releases-claude-opus-5-5)
- Larger models use more tokens on extra verification at a higher per-token price. On harder multi-step tasks the total cost per task can still be lower, because they need fewer steps. — [Claude blog: Choosing a model and effort level](https://claude.com/blog/claude-model-and-effort-level-in-claude-code)
- Multi-agent systems use about 15x the tokens of chat (2025 data). — [Anthropic multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system)
- Opus 5.5's cache-read price ($0.20/MTok, 5% of input) makes long sessions that re-read a cached prefix cheaper. Caches are per model, so switching models mid-chain loses the cache. — bundled Anthropic model-migration guide / claude-api skill

### Inferences
- The reviewer change (Sonnet → Opus every milestone) and a Sonnet floor for workers would raise weekly-limit use somewhat. But the biggest waste in this project's recent history is re-running failed tries and fix cycles, not per-task token cost. Anything that cuts re-tries (a better reviewer, no Haiku code-writing) probably saves usage overall. This is an inference; no measured data supports it.
- Avoid Fable in automated or `-p` runs. It bills credits without asking, and it shares the weekly cap.
- A cheap way to measure before deciding: run one milestone with the proposed routing and compare `/usage` (or token counts in transcripts) against a similar past milestone.

### Gaps
- Anthropic publishes no per-model rates for how fast each model uses the subscription limit, and no actual weekly limit numbers for Max.
- I found no published data on how much of a harness's tokens go to each role.
