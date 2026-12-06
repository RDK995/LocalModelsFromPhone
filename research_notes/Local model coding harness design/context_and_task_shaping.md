# Context engineering and task shaping for weaker / smaller-context local LLMs in agentic coding

Scope: techniques for keeping a ~30B-class MoE (32K-64K usable context, ~40 tok/s decode, slow prefill on Apple Silicon) productive in an orchestrator -> fresh-context-worker -> verifier harness. Researched 2026-10-07. Caveat throughout: most measured evidence comes from frontier or GPT-4-class models; evidence specific to <120B open-weight models is noted where it exists.

## 1. Codebase context: repo maps, retrieval, agentic search

### Takeaway
There is little head-to-head measured evidence comparing repo maps, embeddings and grep for small models. What is measured: a compact, *summarised* search interface beats both raw iterative search and no search (SWE-agent), and a bounded file viewer (~100 lines) beats both very small windows and whole-file dumps. Aider's ranked repo map defaults to only ~1K tokens. For a 32K-64K worker, the orchestrator should pre-localise (give the worker the files/symbols), and the worker should get small, summarised search tools, not big dumps.

### Cited Findings
- SWE-agent ablation (SWE-bench Lite, GPT-4): "summarized search" (lists matching files/lines, not full content) 18.0% resolved; iterative search (step-through results) 12.0%; no search tools 15.7%. So a *badly designed* search tool is worse than none. — [SWE-agent paper, Table 3](https://arxiv.org/html/2405.15793v3)
- SWE-agent ablation: file viewer window of 100 lines 18.0%; 30 lines 14.3%; full file shown 12.7%. Showing whole files hurt most. — [SWE-agent paper](https://arxiv.org/html/2405.15793v3)
- Aider repo map: tree-sitter parses files into ASTs to extract definitions and references; a file-dependency graph is ranked to pick the most-referenced symbols that fit a token budget; shows key symbols plus "critical lines" per definition rather than whole files. Default budget is 1,000 tokens (`--map-tokens`). Aider's article gives no quantitative effectiveness benchmark. — [Aider: repo map](https://aider.chat/2023/10/22/repomap.html)
- Anthropic recommends "just-in-time" retrieval (keep lightweight identifiers such as file paths, load content via tools at runtime) combined with some upfront context; Claude Code does a hybrid: CLAUDE.md dropped in upfront, glob/grep for navigation. — [Anthropic: Effective context engineering](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents)
- Agentless uses a fixed hierarchical localisation (files -> classes/functions -> edit lines) instead of letting the model explore; reached 27.33% (82/300) on SWE-bench Lite with GPT-4o at ~$0.34/issue, beating contemporary open-source agents; line-level localisation accuracy was reported at 34.3%. Later Claude 3.5 Sonnet runs: 40.7% Lite / 50.8% Verified. — [Agentless repo](https://github.com/openautocoder/agentless); summary figures via [Emergent Mind SWE-bench Lite summary](https://www.emergentmind.com/topics/swe-bench-lite-287687ae-2efa-4e10-b36b-2ea90e25ec7e) (secondary source)
- Coherence-collapse study (16,758 trajectories, 7 models, SWE-agent/OpenHands/LiveSWEAgent): 60-69% of failures on SWE-agent and OpenHands "reach and edit the correct functions yet still produce incorrect patches" — i.e., localisation is often *not* the bottleneck for failures; edit/consistency is. — [Coherence Collapse, arXiv 2603.24631](https://arxiv.org/abs/2603.24631)

### Inferences
- For a small-context worker, the cheapest high-value move is to have the orchestrator (or a stronger model) do localisation and pass a short list of files + line ranges + relevant signatures, Agentless-style; the worker then needs only a narrow viewer and a summarised grep.
- A repo-map-like symbol outline at ~1-2K tokens is a reasonable fixed budget inside a 32K window; full-file dumps should be avoided (SWE-agent's full-file viewer was the worst variant).
- Search tool output must be capped and summarised (file:line hits, counts, "too many results, refine") — raw grep output that floods context is the iterative-search failure mode.

### Gaps
- No found study directly compares BM25 vs embeddings vs ctags/LSP vs grep for <120B models in an agent loop at fixed token budgets.
- No quantitative benchmark of Aider's repo map vs no map was found.

## 2. Edit formats

### Takeaway
For small/local models the evidence favours the simplest, most familiar formats plus a *forgiving applier*. Whole-file is most reliable for format compliance but costly in decode time (bad at ~40 tok/s for large files); search/replace works well for ~30B+ coders; very small models gain little from any format choice. Tolerant patch application is worth more than format choice (9x error change in Aider's test).

### Cited Findings
- Aider edit formats: `whole` (return full file; simplest, slow/costly), `diff` (SEARCH/REPLACE blocks; efficient), `diff-fenced` (path inside fence; for Gemini models that fail the diff fencing), `udiff` (simplified unified diff, made to reduce GPT-4 Turbo "lazy" elision), `editor-diff`/`editor-whole` (slimmed prompts for architect/editor split). — [Aider: edit formats](https://aider.chat/docs/more/edit-formats.html)
- Aider code-editing leaderboard (open-weight results): Qwen2.5-Coder-32B 72.9% pass, 100% well-formed edits using `whole`; Qwen2.5-Coder-14B 69.2% (`whole`, 100%); Qwen2.5-Coder-7B 57.9% (`whole`); DeepSeek Coder V2 72.9% with `diff`, 97.7% well-formed; Llama-3.1-405B 66.2% with `whole` vs 63.9% with `diff`; Qwen2.5-Coder-3B 39.1%, 0.5B 14.3%. — [Aider edit leaderboard](https://aider.chat/docs/leaderboards/edit.html)
- Aider's unified-diff study (GPT-4 Turbo, 89-task refactoring "laziness" benchmark): SEARCH/REPLACE 20% -> udiff 61%; lazy-comment tasks 12 -> 4; older GPT-4 26% -> 59%. Design principles: FAMILIAR (git-diff-like), SIMPLE (no line numbers/escaping), HIGH LEVEL (encourage replacing whole functions), FLEXIBLE. Disabling flexible/fuzzy patching caused a 9x increase in editing errors. — [Aider: unified diffs](https://aider.chat/2023/12/21/unified-diffs.html)
- Diff-XYZ benchmark (Qwen2.5-Coder 0.5B-32B, GPT-4o/4.1 family, Claude 4 Sonnet, Gemini 2.5 Flash; formats udiff, udiff-h (no line numbers in hunk header), udiff-l (explicit ADD/DEL/CON markers), search-replace): search-replace best for diff *generation* in larger models (Qwen-32B ~0.68 EM with search-replace vs ~0.24 with plain udiff); applying diffs becomes reliable around 7B (0.59 EM) and 32B (0.85 EM), 0.5B scores 0; smaller models benefit from explicit markers (udiff-l) but "smaller open models benefit little from any formatting choice." — [Diff-XYZ, arXiv 2510.12487](https://arxiv.org/html/2510.12487v1)
- SWE-agent ablation: file editor with a lint guardrail (reject syntactically broken edits and show the error) 18.0% vs 15.0% without linting vs 10.3% with no edit command at all; "cascading edit failures" were 23.4% of unresolved failures. — [SWE-agent paper](https://arxiv.org/html/2405.15793v3)
- Coherence collapse: agents sometimes produce a patch bit-identical to the gold patch mid-trajectory and then destroy it; "edit-commit checkpointing" recovered all five such cases. — [arXiv 2603.24631](https://arxiv.org/abs/2603.24631)

### Inferences
- Recommended default for a 30B-class coder: search/replace blocks with a fuzzy/whitespace-tolerant applier, a lint/compile check on every edit that rejects and explains failures, and fallback to whole-file for small files (< ~150-200 lines) or after repeated apply failures. Avoid line-number-based edits (Aider's SIMPLE principle; line numbers drift).
- At ~40 tok/s decode, whole-file rewrites of a 500-line file (~5K tokens) cost ~2 minutes of decode per edit — a strong practical reason to prefer search/replace for the worker even though whole-file is most format-reliable.
- Checkpoint (git commit/stash) after each edit that passes tests so the harness can roll back thrashing.

### Gaps
- No primary-source measurements found for Morph / Relace "fast apply" models with local coders; the "Diffs vs Whole Files" Flutter/Dart paper (arXiv 2609.05779) was found but could not be read, so its results are not reported.
- No direct comparison of OpenAI-style `apply_patch` format on local models found.

## 3. Tool interface design for weak models

### Takeaway
Fewer, clearer tools with guardrails and compact, instructive outputs measurably help (SWE-agent ACI); a bash-only minimal agent (mini-SWE-agent) is competitive for strong models. Lita's "Agent Complexity Law" suggests the gap between simple and elaborate scaffolds *shrinks as models get stronger* — i.e., weaker models still benefit more from structure. Constrained decoding removes malformed calls but not wrong content.

### Cited Findings
- SWE-agent ACI ablations (numbers in sections 1-2): summarised search, 100-line windowed viewer, lint-guarded edits, and collapsing old observations each added 1.7-6 points on SWE-bench Lite. The paper reports "subpar" results with open models (Llama 3, DeepSeek Coder), partly due to 8K context. — [SWE-agent paper](https://arxiv.org/html/2405.15793v3)
- mini-SWE-agent: ~100 lines of Python, bash as the only tool, no special tools; the project reports >74% on SWE-bench Verified with strong models and is the basis of the official SWE-bench "bash only" leaderboard. — [mini-swe-agent GitHub](https://github.com/swe-agent/mini-swe-agent); [SWE-bench leaderboards](https://www.swebench.com/)
- Qwen3-Coder-Next reported 71.1% on SWE-bench Verified with MiniSWE-Agent scaffold. — [Qwen3-Coder-Next tech report](https://arxiv.org/html/2603.00729v1)
- Qwen3-Coder-30B-A3B-Instruct (the target model class): ~50-51.6% SWE-bench Verified with OpenHands (100 turns). Reported scores vary with OpenHands release. — [HF discussion: SWE-bench Verified repro](https://huggingface.co/Qwen/Qwen3-Coder-30B-A3B-Instruct/discussions/30)
- Lita ("Light Agent"): minimal agent competitive or better than workflow-based and agentic baselines on Aider Polyglot and SWE-bench with fewer tokens; proposes "Agent Complexity Law": performance gap between simple and complex agent designs shrinks as the model improves. — [Lita, arXiv 2509.25873](https://arxiv.org/abs/2509.25873)
- Anthropic tool guidance: tools with "minimal overlap," "self-contained, robust to error, and extremely clear"; "if a human engineer can't definitively say which tool should be used ... an AI agent can't be expected to do better." — [Anthropic context engineering](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents)
- Manus: don't add/remove tools mid-task (breaks KV cache, and earlier turns reference missing tools); instead mask tool logits with a state machine / response prefill to constrain allowed actions. — [Manus context engineering](https://manus.im/blog/Context-Engineering-for-AI-Agents-Lessons-from-Building-Manus)
- Constrained decoding on 0.6B-4B models across 14 structured-output tasks: schema validity rose from 78.6-92.9% to 100%, but semantic (content) errors remained, with a scale-dependent gap. — [arXiv 2609.23742](https://arxiv.org/html/2609.23742v1)
- Overthinking study authors propose native function-calling as a mitigation that pushes models toward acting rather than deliberating. — [arXiv 2502.08235](https://arxiv.org/abs/2502.08235)

### Inferences
- For a 30B MoE worker: a small fixed toolset (read-range, summarised search, search/replace edit with lint, run-tests/bash) defined once and never changed mid-task; restrict per phase by masking/validation, not by changing the tool list.
- Use grammar/JSON-schema constrained decoding (llama.cpp GBNF, MLX/outlines/xgrammar) for the tool-call envelope so malformed calls go to ~0; still validate arguments (paths exist, line ranges valid) and return teaching errors.
- Error messages should state what was wrong and the corrected usage (SWE-agent's lint-guard pattern), and keep failed attempts visible (Manus).

### Gaps
- A claim that constrained decoding let Llama-3.2-3B beat unconstrained Llama-3.1-70B on function calling appeared only in a search summary without a verifiable primary source; omitted from findings.
- No measured comparison of "one tool call per turn" vs parallel tool calls for small models was found.

## 4. Context budget management

### Takeaway
Measured: collapsing old observations helped SWE-agent (+3 points); OpenHands' condenser halved per-turn cost with no performance loss (54% vs 53%). Context rot is real for open models too (Qwen3 8B/32B/235B tested). Keep a stable prefix for KV-cache reuse (critical given slow prefill on Apple Silicon), keep notes in files, and hand subagents short summaries back.

### Cited Findings
- SWE-agent: keeping only the last 5 observations in full (older collapsed) 18.0% vs full history 15.0%. — [SWE-agent paper](https://arxiv.org/html/2405.15793v3)
- OpenHands context condenser: summarises when history exceeds a threshold, retaining user goals, progress, remaining tasks, critical files and test failures; up to 2x per-turn cost reduction, linear rather than quadratic cost growth; SWE-bench Verified 54% vs baseline 53%. Condenses only when needed to preserve prompt-cache benefits. — [OpenHands condenser blog](https://openhands.dev/blog/openhands-context-condensensation-for-more-efficient-ai-agents)
- Chroma "Context Rot": 18 LLMs including Qwen3-8B, -32B, -235B; performance becomes increasingly unreliable as input grows even on simple tasks; distractors reduce accuracy and compound, non-uniformly; low needle-question similarity degrades faster; coherent haystacks hurt more than shuffled ones; even repeating words degrades with length. — [Chroma: Context Rot](https://www.trychroma.com/research/context-rot)
- Manus: KV-cache hit rate is "the single most important metric"; ~100:1 input:output token ratio in agent loops; keep prompt prefix stable (no timestamps), append-only, deterministic serialisation; use the file system as external memory; "recite" goals by rewriting a todo.md at the end of context to avoid drift across ~50 tool calls; keep errors in context; add slight variation to avoid few-shot pattern ruts. — [Manus blog](https://manus.im/blog/Context-Engineering-for-AI-Agents-Lessons-from-Building-Manus)
- Anthropic: tool-result clearing as the lightest compaction; compaction should keep architectural decisions, unresolved bugs, implementation details; structured note-taking/memory files; sub-agents may use tens of thousands of tokens but return "a condensed, distilled summary ... (often 1,000-2,000 tokens)." — [Anthropic context engineering](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents)

### Inferences
- Slow prefill makes KV-cache reuse the dominant latency lever locally: fixed system prompt + fixed tool definitions + task brief at the start, then append-only; avoid rewriting earlier turns (which forces re-prefill) except at deliberate compaction points. Masking old tool outputs mid-history invalidates the cache from that point, so do it in batches (e.g., when crossing ~60-70% of window) rather than every turn.
- Fresh-context workers fit the evidence: each starts with a short, stable brief; worker returns a ~1-2K-token structured result; orchestrator stores state in files (plan/todo, notes) rather than in its own context.
- Treat ~50-60% of nominal context as the practical working budget given context rot; for 32K that is roughly 16-20K of live content.

### Gaps
- No measured study of KV-cache reuse gains specifically on llama.cpp/MLX agent loops was found in this pass.
- Cognition's "Don't build multi-agents" argument (shared context vs subagents) was not fetched; counterpoint not documented here.

## 5. Task granularity and decomposition

### Takeaway
Real-world issue fixes that agents solve most often are tiny: SWE-bench Verified "easy" tasks average ~1 file / ~5 lines, medium ~1.3 files / ~14 lines, hard ~2 files / ~56 lines. Fixed pipelines (Agentless) were competitive with agent loops at much lower cost for GPT-4o-class models; Lita suggests weaker models benefit more from structure. Aim worker tasks at 1-2 files and tens of lines, with an explicit verification command.

### Cited Findings
- SWE-bench Verified difficulty: 38.8% "<15 min", 52.2% "15 min-1 h", 8.4% "1-4 h", 0.6% ">4 h". — [OpenAI: Introducing SWE-bench Verified](https://openai.com/index/introducing-swe-bench-verified/)
- By difficulty: easy avg 1.03 files / 5.04 lines changed; medium 1.28 files / 14.1 lines; hard 2.0 files / 55.78 lines. — [Jatin Ganhotra: SWE-bench Verified easy/medium/hard](https://jatinganhotra.dev/blog/swe-agents/2025/04/15/swe-bench-verified-easy-medium-hard.html)
- Agentless localize-repair-validate pipeline outperformed contemporary open-source agents on SWE-bench Lite (27.33%, GPT-4o) at ~$0.34/issue. — [Agentless repo](https://github.com/openautocoder/agentless)
- Lita's Agent Complexity Law: simple-vs-complex scaffold gap narrows as models improve (implying it is larger for weaker models). — [Lita](https://arxiv.org/abs/2509.25873)
- Aider architect/editor split uses `editor-diff`/`editor-whole` formats with simplified prompts so the editor model only applies an already-decided change. — [Aider edit formats](https://aider.chat/docs/more/edit-formats.html)

### Inferences
- Target per-task size for a 30B-class worker: one or two files, roughly <=50 changed lines, a named test/command that proves it, and pre-supplied localisation. Larger changes should be split by the orchestrator.
- Plan-then-execute (stronger planner/orchestrator, weaker editor) matches both the Aider architect/editor pattern and Agentless's success; the worker should not have to decide *what* to change, only *how*.

### Gaps
- No controlled study found measuring local-model success rate as a function of task size (files/lines) in an agent loop; the size targets above are inferred from SWE-bench difficulty distributions, not from a local-model experiment.
- Plan-and-Solve and CodePlan primary results were not fetched in this pass.

## 6. Thinking / reasoning budgets

### Takeaway
More reasoning is not better in agent loops: "overthinking" (reasoning instead of acting) correlates negatively with SWE-bench success, reasoning-tuned models overthink more, and picking lower-overthinking trajectories gained ~30% performance at 43% less compute.

### Cited Findings
- Analysis of 4,018 SWE-bench Verified trajectories: three patterns — Analysis Paralysis, Rogue Actions (multiple actions without waiting for feedback), Premature Disengagement; higher overthinking scores correlate with lower resolve rates; reasoning models overthink more than non-reasoning ones; choosing the lower-overthinking solution improves performance by almost 30% while cutting compute 43%; native function calling and selective RL suggested as mitigations. — [Cuadron et al., arXiv 2502.08235](https://arxiv.org/abs/2502.08235)

### Inferences
- For the worker loop, default to no/low thinking on routine steps (read, search, apply edit, run tests) and allow a capped thinking budget for planning or diagnosing a failing test. At ~40 tok/s, a 4K-token thinking block is ~100 s per step — a direct latency cost on top of the accuracy risk.
- Enforce one action per turn and wait for the observation (counter to "Rogue Actions").

### Gaps
- No measurement found specifically for Qwen3-class hybrid thinking/non-thinking modes on agentic coding steps.

## 7. Loop / failure detection and recovery

### Takeaway
Production harnesses converge on simple pattern detectors (repeated identical action+observation, repeated identical errors, monologue, ping-pong) with in-band nudges, plus checkpoints to undo thrashing. Thresholds need to allow legitimate polling.

### Cited Findings
- OpenHands StuckDetector flags: same action-observation repeated 4+ times; same action-error 3+ times; agent monologue 3+ messages without action; alternating ping-pong 6+ cycles; repeated context-window errors. Matching is semantic (tool name + content, ignoring timestamps). — [OpenHands Stuck Detector docs](https://docs.openhands.dev/sdk/guides/agent-stuck-detector)
- Known limitation: hardcoded thresholds kill agents legitimately waiting on long-running processes. — [OpenHands issue #5355](https://github.com/OpenHands/OpenHands/issues/5355)
- Several harnesses (Gemini CLI, OpenHands, Roo, Crush, goose) added loop detection; the pydantic-ai harness PR describes breaking detected loops in-band rather than raising. — [pydantic-ai-harness PR #336](https://github.com/pydantic/pydantic-ai-harness/pull/336)
- Edit-commit checkpointing recovered all five cases where an agent had reached the gold patch then overwrote it. — [Coherence Collapse](https://arxiv.org/abs/2603.24631)
- Manus: leave failed actions and stack traces in context so the model updates away from them. — [Manus blog](https://manus.im/blog/Context-Engineering-for-AI-Agents-Lessons-from-Building-Manus)

### Inferences
- Harness policy: detect (identical-call/identical-error counters, path-existence validation for hallucinated files, turn and wall-clock budgets) -> inject a corrective message once -> if still stuck, end the worker and have the orchestrator re-brief in fresh context (narrower task, more localisation) -> escalate to a stronger model or human after N attempts. Keep the best-passing checkpoint so a thrashing worker can't lose prior progress.

### Gaps
- No measured comparison of escalation strategies (retry same model vs re-brief vs escalate) for local models was found.
