# Error compounding across sequential, dependent LLM coding tasks, and carrying context between tasks

Scope: (a) how failure compounds when a feature is built as a chain of dependent coding jobs; (b) mitigations and which have measured effect; (c) how context is carried between jobs, and what fits a 32k local context. Target: single Mac Studio 64 GB, Ollama, open-weight models, one model resident, coder context 32k.

Research budget note: ~16 tool calls. Several items below come from abstracts or summaries only; these are flagged "(abstract only)" or "(secondary)". Arithmetic marked "(my calculation)" is not from a source.

## What do long-horizon studies show, and is per-step error independent or correlated?

### Takeaway
Success falls off steeply with task length, and the evidence says per-step errors are **not** independent: models get worse after their own earlier mistakes ("self-conditioning"), and in chained-PR benchmarks earlier flawed code spills over into later tasks. Isolated-task scores overstate chained-task success by up to ~20 percentage points. The naive 0.78^6 ≈ 22% figure is a reasonable first estimate for "all six pass unaided", but correlation cuts both ways: retries help less than independence predicts on jobs that are hard for structural reasons.

### Cited Findings
- **METR time horizon.** METR defines the "50%-task-completion time horizon" as the human-expert duration of tasks an agent completes at 50% success; measured on RE-Bench, HCAST and short novel software tasks; horizon has doubled roughly every 7 months since 2019, possibly faster since 2024. Claude 3.7 Sonnet ≈ 50 min in the original version; a later version gives o3 ≈ 110 min — [METR, arXiv 2503.14499](https://arxiv.org/html/2503.14499v3); [secondary summary](https://www.longtermwiki.com/resources/324cd2230cbea396).
- METR's 80%-success horizon is much shorter than its 50% horizon (e.g., Claude Opus 4.6 listed at ~14.5 h at 50% but ~1 h 3 min at 80%, Feb 2026; later recalculated to ~12 h at 50%). METR introduced "Time Horizon 1.1" in Jan 2026 — [Wikipedia: METR (secondary, unverified against metr.org)](https://en.wikipedia.org/wiki/METR). **Unverified**: a Wikipedia snapshot lists a top model with ≥16 h 50% horizon and ~3 h 80% horizon; I could not confirm against METR's dashboard.
- **Compounding formula.** Sinha et al. (NeurIPS 2025 / ICLR 2026): with constant per-step accuracy p and no self-correction, horizon at success rate s is H_s(p) ≈ ln(s)/ln(p); near p→1, H_0.5 ≈ ln(2)/(1−p), so small per-step accuracy gains yield hyperbolic growth in achievable length, with "sharp growth" past ~80% per-step accuracy. The authors call the independence assumption illustrative — [The Illusion of Diminishing Returns, arXiv 2509.09677](https://arxiv.org/html/2509.09677v2).
- **Self-conditioning (correlated errors).** Per-step error rate *rises* over a task; injecting errors into history lowers later-turn accuracy; even with a clean history, turn-100 accuracy is below initial (long-context degradation). "Self-conditioning does not reduce by just scaling the model size." — [arXiv 2509.09677](https://arxiv.org/html/2509.09677v2).
- **Thinking mitigates self-conditioning.** Qwen3 *thinking* models did not self-condition (turn-100 accuracy stable regardless of prior error rate); without chain-of-thought, Qwen3-32B and Gemma3-27B fail beyond ~6 steps in a single turn; Qwen3-32B (best dense Qwen3 tested) drops below 50% accuracy within ~15 turns in the K=1 setting — [arXiv 2509.09677](https://arxiv.org/html/2509.09677v2).
- Counterpoint: a practitioner critique argues constant-error/independence compounding curves are oversimplified — [HackerNoon (secondary, opinion)](https://hackernoon.com/why-ai-gets-worse-the-longer-it-works).
- **Chained PRs (SWE-STEPS, Apr 2026).** Builds chains of dependent PRs; evaluates conversational iterative coding and single-shot from a PRD. Isolated-PR evaluation inflates success "by as much as 20 percentage points" because it ignores spillover from earlier inefficient or buggy code; agent code shows higher cognitive complexity and technical debt than human code (abstract only; no breakdown) — [arXiv 2604.03035](https://arxiv.org/abs/2604.03035).
- **Feature-level difficulty.** FeatureBench (Feb 2026; 200 tasks, 24 Python repos, fail-to-pass + pass-to-pass tests): Claude Opus 4.5 + Claude Code 11.0% resolved (vs 74.4% on SWE-bench); GPT-5.1-Codex 12.5%; Qwen3-Coder-480B-A35B (OpenHands) 3.5% resolved / 24.55% passed; DeepSeek-V3.2 5.5% / 26.30%. Clear negative correlation between pass rate and lines of code required; from-scratch (L2) lower than add-to-existing (L1) (5.9% vs 11.4% Opus 4.5/OpenHands). Dominant failures: NameError from cross-file dependencies, models guessing interfaces instead of reading files (TypeError/AttributeError), then AssertionError (runs but wrong) — [FeatureBench, arXiv 2602.10975](https://arxiv.org/html/2602.10975v1).
- FeatBench (157 tasks, 27 repos, natural-language requirements only, no code hints): best resolved rate 29.94%; agents' "aggressive implementation" causes scope creep and widespread regressions — [FeatBench, arXiv 2509.22237](https://arxiv.org/html/2509.22237v2).
- Other chained/sequence benchmarks found (snippets only, not read): SWE-Bench-CL (chronological issue sequences per repo, forgetting/forward transfer) — [arXiv 2507.00014](https://arxiv.org/pdf/2507.00014); CodeFlowBench (function-level dependency tree, reuse own earlier functions) and SlopCodeBench (drift over long iterative modification) cited in [arXiv 2606.21804](https://arxiv.org/pdf/2606.21804); LoopsBench (dependency DAG of development units, tracks accumulated obligations and regressions) — [arXiv 2608.00267](https://arxiv.org/pdf/2608.00267).

### Inferences
- (my calculation) Independent model: 0.78^6 = 0.225. With up to k independent tries per job: per-job success 1−0.22^k → k=2: 0.952, six jobs 0.744; k=3: 0.989, six jobs 0.937. So retries are hugely valuable *if* failures are independent across tries.
- But the evidence (self-conditioning; spillover; job-specific structural traps such as cross-file NameErrors) implies failures cluster on particular jobs and particular code states. Retrying in a *fresh* context (no failed transcript in history) addresses self-conditioning; retrying the *same* job against the same structural trap does not. Practical consequence: diagnose repeated failures as "job is hard/ill-posed" rather than "unlucky", and prefer re-plan over blind retry after the 2nd failure.
- Spillover means a job can "pass" its own tests yet poison later jobs; per-job success rate measured in isolation overstates whole-feature success (SWE-STEPS: up to ~20 pp).
- For local ~30B-class models, Sinha et al. suggest thinking mode is important for multi-step execution within a turn (non-thinking 27–32B models fail beyond ~6 steps per turn).

### Gaps
- No source found that directly measures the correlation coefficient of failures across sequential coding jobs, or reports "N-job feature" end-to-end success for local 30B-class models.
- SWE-bench Pro numbers not retrieved (budget).
- SWE-STEPS details (per-step decay curves, any mitigations) only available in full paper; not read.

## Which mitigations have measured effect?

### Takeaway
Measured: test-based verification/selection among multiple candidates (large effect), tests-in-prompt (positive), thinking/reasoning (reduces self-conditioning), curated summaries of prior related work (positive; raw/unfiltered context neutral or harmful). Strongly recommended by practitioners but without published numbers: one-feature-at-a-time sessions, an immutable end-to-end feature checklist, baseline E2E check at the start of every session, git commits as rollback points. Human checkpoints and re-planning: I found no controlled measurements.

### Cited Findings
- **Best-of-n + selection.** CodeMonkeys (SWE-bench Verified): 10 candidate edits give 69.8% oracle coverage; random selection 45.8%; selection state machine with top-3 filtering 57.4% (closes ~half the random→oracle gap); majority voting with model-written tests also beats random. Ensembling leaderboard submissions reached 66.2% — [CodeMonkeys, arXiv 2501.14723](https://arxiv.org/pdf/2501.14723); [Stanford blog](https://scalingintelligence.stanford.edu/blogs/codemonkeys).
- **Tests in the prompt (TDD).** Giving GPT-4 and Llama 3 the unit tests alongside the problem raised success on MBPP/HumanEval (ASE '24; exact deltas not retrieved) — [Mathews & Nagappan, arXiv 2402.13521](https://arxiv.org/html/2402.13521v2). Tests-as-prompt benchmark WebApp1K: instruction following and in-context learning are the key capabilities — [arXiv 2505.09027](https://arxiv.org/pdf/2505.09027v1).
- **Thinking.** Removes self-conditioning in Qwen3 thinking models; greatly extends single-turn execution length — [arXiv 2509.09677](https://arxiv.org/html/2509.09677v2).
- **Curated prior experience.** SWE-ContextBench (1,100 base + 376 related tasks, 51 repos, 9 languages): accurately summarized and retrieved prior experience "can significantly improve resolution accuracy" and reduce runtime and token cost, especially on harder tasks; unfiltered or wrongly selected context gives limited or negative benefit (abstract only; no numbers) — [arXiv 2602.08316](https://arxiv.org/abs/2602.08316).
- **Anthropic long-running harness (practitioner, no metrics).** Observed failure modes: one-shotting too much and running out of context leaving features half-done and undocumented; later sessions seeing progress and declaring the job done; marking features complete after unit tests or curl without E2E verification. Fixes: initializer session writes `init.sh`, `claude-progress.txt`, initial commit, and a JSON feature list (200+ features, each with `category`, `description`, `steps`, `passes:false`); later agents may only flip `passes` — "It is unacceptable to remove or edit tests because this could lead to missing or buggy functionality." JSON chosen because the model is less likely to inappropriately edit it than Markdown. One feature per session "turned out to be critical". Each session: read git log + progress file + feature list, pick highest-priority unfinished feature, run `init.sh` and a basic E2E test to catch a broken state first. Browser-automation E2E testing "dramatically improved performance". No benchmark numbers reported — [Anthropic Engineering: Effective harnesses for long-running agents](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents).
- (secondary, unverified wording) Anthropic later reported context resets were needed for Sonnet 4.5 (which wrapped up prematurely near its context limit) but became "dead weight" on Opus 4.5; a later design split planning, generation and evaluation into three agents — [InfoQ](https://infoq.com/news/2026/04/anthropic-three-agent-harness-ai/); [Anthropic engineering (managed agents)](https://anthropic.com/engineering/managed-agents).
- **Regression risk is real at feature level.** FeatBench reports widespread regressions from scope creep — [arXiv 2509.22237](https://arxiv.org/html/2509.22237v2); FeatureBench uses pass-to-pass tests to catch them and notes "passed" rates far above "resolved" (plausible-but-incomplete solutions) — [arXiv 2602.10975](https://arxiv.org/html/2602.10975v1).
- **Spec-kit test-first ordering.** Constitution Article III: no implementation code before unit tests are written, approved and confirmed failing; file order "contract → integration → e2e → unit", then source to make tests pass; tasks.md marks independent tasks `[P]` — [github/spec-kit spec-driven.md](https://github.com/github/spec-kit/blob/main/spec-driven.md). (No efficacy data.)

### Inferences
- Order of expected value for a local single-model harness: (1) run the full regression suite + feature acceptance tests after every job (cheap, catches spillover); (2) fresh-context retries rather than continuing a failed transcript (counters self-conditioning); (3) re-plan remaining jobs from the *actual* repo state after each job (counters plan drift; plan written before code exists will name interfaces that turned out different — the FeatureBench "guessed interfaces" failure); (4) best-of-n only where a reliable selector (tests) exists — on one Mac with one resident model, n candidates cost n× wall-clock, so cap at 2–3 and use only for failed jobs.
- Git branch per job with commit on green gives cheap rollback; a failed job should reset to the last green commit before retry so the next try does not inherit half-done code (spillover).
- Human checkpoints: highest value at plan approval (before job 1) and at feature acceptance; per-job human gates add latency and are better replaced by automated gates unless a rule/test change is requested.

### Gaps
- No controlled study found comparing re-planning vs fixed plans, or human-checkpoint frequency, for multi-job coding.
- Reflexion/self-reflection effect sizes not retrieved in this session (budget); widely cited but not re-verified here.
- No measurements specific to local ~30B models on multi-job features.

## How do harnesses carry context between tasks, and what fits 32k?

### Takeaway
Every major harness converges on the same pattern: small durable files (progress log, decision/feature list, project brief/rules) plus git history, re-read at the start of each session; and a compact, ranked code map rather than whole files. Evidence warns that *more* context is not better: long inputs degrade performance non-uniformly, and verbose AGENTS.md-style files slightly *reduce* success while adding >20% cost. For 32k, budget roughly: ~1k repo map, ~1–2k feature summary + decision log + handoff, ~1k rules, leaving the bulk for the files actually edited, tool output and the model's own reasoning.

### Cited Findings
- **Context rot.** Chroma tested 18 models (incl. GPT-4.1, Claude 4, Gemini 2.5, Qwen3): performance declines as input length grows even on simple tasks, non-uniformly; distractors and semantic similarity matter; "how that information is presented matters more" than mere presence — [Chroma Research: Context Rot](https://trychroma.com/research/context-rot).
- **Context files can hurt.** Gloaguen et al. (ICLR 2026): across several agents/LLMs, context files (LLM-generated and developer-written) tended to *reduce* task success vs no repo context and increased inference cost by >20%; they broaden exploration and agents follow them; recommendation: human-written context files should state only minimal requirements — [Evaluating AGENTS.md, arXiv 2602.11988](https://arxiv.org/abs/2602.11988v1). Secondary report (unverified): −0.5% on SWE-bench Lite and −2% on AGENTbench for LLM-generated files; agents tested included Qwen Code — [arxiviq summary](https://arxiviq.substack.com/p/evaluating-agentsmd-are-repository).
- **Aider repo map.** Graph-ranks files (nodes) and dependency edges, then includes the most relevant symbols up to a token budget; `--map-tokens` defaults to 1k; map size adjusts dynamically and expands when no files are in the chat — [Aider docs: repo map](https://aider.chat/docs/repomap.html). (Tree-sitter use is not stated on that page; it is described elsewhere in Aider's docs/blog — not verified here.)
- **Cline Memory Bank.** Files: `projectbrief.md`, `productContext.md`, `activeContext.md` (current focus, recent changes, next steps, decisions — changes most), `systemPatterns.md`, `techContext.md`, `progress.md`. "I MUST read ALL memory bank files at the start of EVERY task." When context fills: update memory bank, start new conversation; no size limits given — [Cline docs: Memory Bank](https://docs.cline.bot/prompting/cline-memory-bank).
- **Anthropic harness.** Progress file + JSON feature list + git log as the cross-session memory; fresh agent re-orients from them — [Anthropic Engineering](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents).
- **Spec-kit.** Per-feature directory: `spec.md` (what/why, `[NEEDS CLARIFICATION]` markers), `plan.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`, `tasks.md`; `memory/constitution.md` holds project-wide principles — [spec-kit spec-driven.md](https://github.com/github/spec-kit/blob/main/spec-driven.md).
- **Curated > raw.** Summarized, correctly retrieved prior-task experience helps; unfiltered context limited or negative — [SWE-ContextBench, arXiv 2602.08316](https://arxiv.org/abs/2602.08316).
- **Long-context degradation in mid-size open models.** Even with clean history, turn-100 accuracy falls; frontier 200B+ open models largely avoid this with a healed history — [arXiv 2509.09677](https://arxiv.org/html/2509.09677v2).

### Inferences
- For a 32k local coder: pass a *structured, short* handoff per job rather than transcripts — (1) feature goal + acceptance criteria (few hundred tokens); (2) decision log of interfaces actually created by earlier jobs (exact signatures, file paths) — this directly targets FeatureBench's top failure (guessed/missing cross-file references); (3) a ranked repo map ~1k tokens (Aider-style, ctags/tree-sitter symbols) scoped to touched + dependent files; (4) last job's outcome and any known breakage; (5) minimal rules. Keep durable state in JSON where the model must not rewrite it (Anthropic's reasoning).
- Never carry failed-attempt transcripts forward (self-conditioning); carry only a one-paragraph "what was tried and why it failed".
- Keep AGENTS.md-style rules minimal; every extra instruction costs context and, per Gloaguen et al., may lower success.
- With one resident model, a separate "summarizer" model is costly; have the coder (or the harness deterministically, from git diff + symbol extraction) produce the handoff at end of job.

### Gaps
- No source quantified the optimal token split within a 32k budget; the split above is my inference.
- Codex, OpenHands, Kiro and Claude Code memory mechanisms were not fetched in this session (budget); only Cline, Aider, spec-kit, Anthropic harness verified.

## Is a feature-level acceptance test (outer loop) useful in addition to per-task tests (inner loop)?

### Takeaway
Yes, on the evidence available: per-task tests miss cross-task spillover and regressions, which are the dominant feature-level failure modes; Anthropic's harness centres on an immutable end-to-end feature checklist checked every session; feature benchmarks themselves are defined by outer fail-to-pass plus pass-to-pass suites. There is no controlled study isolating the double-loop effect with LLMs.

### Cited Findings
- Anthropic: agents marked features done after unit tests or curl without E2E checks; prompting for browser-level E2E testing "dramatically improved performance"; each session runs a basic E2E test before starting to catch broken states — [Anthropic Engineering](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents).
- Feature benchmarks use fail-to-pass (new behaviour) + pass-to-pass (regression) suites; passed-test rates far exceed full-resolution rates, i.e., partial solutions look plausible at test level — [FeatureBench](https://arxiv.org/html/2602.10975v1).
- Scope creep causes widespread regressions — [FeatBench](https://arxiv.org/html/2509.22237v2).
- Isolated evaluation overstates chained success by up to ~20 pp due to spillover — [SWE-STEPS](https://arxiv.org/abs/2604.03035).
- Spec-kit orders test creation contract → integration → e2e → unit, all before source — [spec-kit](https://github.com/github/spec-kit/blob/main/spec-driven.md).
- Tests supplied up front improve LLM code generation (function level) — [Mathews & Nagappan](https://arxiv.org/html/2402.13521v2).

### Inferences
- Recommended shape: write the feature acceptance tests (outer loop) at plan time, lock them (agent may not edit), expect them red until the last relevant job; after each job run outer tests to measure progress (count newly green) and the full regression suite to catch spillover. Inner per-job tests remain the job's pass gate.
- Outer tests also give the re-planner an objective signal of remaining work, and give best-of-n a selector at feature level.
- Risk: outer tests written before code exists may encode wrong interfaces; keep them at the behaviour/CLI/HTTP boundary rather than internal function signatures.

### Gaps
- No experimental comparison found of single-loop vs double-loop TDD with LLM agents.
