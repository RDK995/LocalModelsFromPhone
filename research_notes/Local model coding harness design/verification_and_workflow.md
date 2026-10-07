# Verification, review and multi-stage workflow patterns for agentic coding with local open-weight models

Scope: adapting a roast-requirements -> architecture -> MVP scope -> milestones -> orchestrator -> TDD workers -> independent verifier -> fresh-context reviewer workflow so all agents are local ~30B-class models on one Apple Silicon Mac. Research done 2026-10-07; ~19 tool calls, so coverage is broad, not exhaustive.

## 1. Spec-driven development frameworks: flows, what is LLM-heavy vs deterministic, local-model reports

### Takeaway
The main frameworks (spec-kit, BMAD, OpenSpec, Kiro) all share the same skeleton as this harness — principles/constitution -> spec -> plan/design -> task list -> implement — and pass state through Markdown files rather than conversation. None of them documents running on local models; Kiro is tied to hosted Claude via Bedrock, and users are still asking it for Ollama support.

### Cited Findings
- GitHub Spec Kit flow: `constitution.md` -> `specify` -> `plan` -> `tasks` -> `implement`. The constitution holds testing strategy, security posture and error-handling conventions that "every subsequent spec references". Produces spec, design, task breakdown, branch-per-spec artifacts. Works with "30+" agents (Claude Code, Copilot, Cursor); no mention of local models or token overhead — [DEV: Spec Kit vs BMAD vs OpenSpec](https://dev.to/willtorber/spec-kit-vs-bmad-vs-openspec-choosing-an-sdd-framework-in-2026-d3j)
- Spec Kit is described as the most-adopted open-source SDD tool (Python CLI, 93,000+ GitHub stars) — [Augment: 6 best SDD tools](https://www.augmentcode.com/tools/best-spec-driven-development-tools)
- BMAD: persona pipeline Analyst -> PM (PRD) -> Architect -> Scrum Master (stories) -> Developer -> QA, each persona a Markdown "Agent-as-Code" file, with versioned artifacts at each handoff. "More agents means more tokens per cycle", and "handoff failures between personas" are a real debugging surface — [DEV comparison](https://dev.to/willtorber/spec-kit-vs-bmad-vs-openspec-choosing-an-sdd-framework-in-2026-d3j); BMAD has 12+ agents covering PM, architecture, UX, dev, QA, scrum master, handing off through files — [Augment](https://www.augmentcode.com/tools/best-spec-driven-development-tools)
- OpenSpec: change-centric proposal -> design -> tasks, with ADDED/MODIFIED/REMOVED delta markers merged back into a system spec. Single-agent orchestration (no multi-agent overhead); supports 25+ assistants via `AGENTS.md` — [DEV comparison](https://dev.to/willtorber/spec-kit-vs-bmad-vs-openspec-choosing-an-sdd-framework-in-2026-d3j)
- Kiro: VS Code fork; turns a feature description into EARS-notation requirements, a technical design, then trackable tasks — [Augment](https://www.augmentcode.com/tools/best-spec-driven-development-tools). Runs on Claude Sonnet via Amazon Bedrock — [DEV comparison](https://dev.to/willtorber/spec-kit-vs-bmad-vs-openspec-choosing-an-sdd-framework-in-2026-d3j). Open GitHub issues ask for local models / Ollama / BYOK, so local support was not there when those issues were filed — [Kiro #1091](https://github.com/kirodotdev/Kiro/issues/1091), [Kiro #11508](https://github.com/kirodotdev/Kiro/issues/11508), [Kiro #8939](https://github.com/kirodotdev/Kiro/issues/8939)
- "Roll-your-own" custom slash commands plus `AGENTS.md` reportedly gets "about 80%" of framework functionality without the framework overhead (opinion, not measured) — [DEV comparison](https://dev.to/willtorber/spec-kit-vs-bmad-vs-openspec-choosing-an-sdd-framework-in-2026-d3j)
- GSD is described as model-agnostic, with support for OpenRouter and local models — [search summary of MarkTechPost 2026 roundup](https://www.marktechpost.com/2026/05/08/9-best-ai-tools-for-spec-driven-development-in-2026-kiro-bmad-gsd-and-more-compare/) (not verified against the primary page)

### Inferences
- What these frameworks have in common is **file-based state plus fixed templates**. The templates (section headings, EARS sentence form, task checklist format, delta markers) are deterministic scaffolding, and that scaffolding is what a weaker model needs most. The LLM-heavy steps are: asking clarifying questions (roasting), choosing an architecture, cutting scope to an MVP, and breaking work into tasks. Things that could be templated or scripted: creating files/branches, task-list formats, carrying acceptance criteria into tests, task status/ledger updates, checking that every requirement maps to a task and an acceptance criterion, and running the gates.
- The judgement-heavy early stages (roast, architecture, MVP scope) are where a ~30B model is weakest. They also happen rarely and with the human present, so they are the right place to lean on the human (multiple-choice questions) rather than on extra model passes.
- OpenSpec's single-agent, delta-based design matches the Cognition / weak-model argument (section 4) better than BMAD's many personas.

### Gaps
- No first-hand reports, benchmarks or write-ups found of spec-kit, BMAD, Taskmaster, Agent OS or OpenSpec running on ~30B local models. Taskmaster and Agent OS were not researched in depth (no primary docs fetched).
- No token-overhead figures per framework.

## 2. Verification: reliability of local/small models as code judges; deterministic gates; small-model test generation; mutation/property checks

### Takeaway
Small and open models are poor binary judges of code correctness. They show both large false-approval rates and, when asked to explain, large false-rejection rates, and they are very sensitive to answer position and wording. LLM-written tests often pass while checking very little, and agents (Qwen3-Coder included) will edit tests to get a pass. Deterministic, executed checks must be the main gate, and the gate must also protect the tests themselves.

### Cited Findings
- Across SE judge studies, large proprietary models (e.g. GPT-4-turbo) are the most reliable judges; "smaller or open models often misclassify incorrect code as correct" — [Bias in the Loop / SE judge literature, search summary](https://arxiv.org/html/2604.16790v1); see also [LLM-as-a-Judge for SE review](https://arxiv.org/pdf/2510.24367)
- In one study, the best open judge (Qwen Coder 3B) had 36% false positives (approving 36 of 100 incorrect implementations) and 22% false negatives; Qwen2.5-Coder 0.5B and CodeT5+ 770M behaved as constant classifiers. Smaller models "are more likely to judge positively when in doubt" — search summary of [arXiv 2604.27727](https://arxiv.org/pdf/2604.27727) / related SE-judge work (exact attribution of the 36%/22% figure to one paper not verified by fetch)
- Over-correction: across ~1,400 paired correct/buggy instances (HumanEval, MBPP, QuixBugs), LLMs "frequently misclassify correct code implementation as non-compliant". GPT-4o false-negative rate went from 26.2% (basic prompt) to 73.2% (detailed prompt) on HumanEval and from 35.9% to 87.9% on MBPP; Llama-3.1-8B reached 91.9% false negatives on MBPP with explanation prompts. Asking for explanations and fixes lowered false acceptance but sharply raised false rejection. Main rejection reasons: "logic errors" (48.2%) and "added requirements" (14.1%), mostly unsupported claims. Models tested included Mistral-Small-3.1-24B (close to the target size class) — [Are LLMs Reliable Code Reviewers?](https://arxiv.org/html/2603.00539)
- Bias audit (Qwen3-4B, Qwen2.5-Coder-3B): strong position bias in opposite directions per model; self-family preference when answers are labelled as from the judge's own family; longer justifications get "taken as 'more rigorous'". Consistency 50–92%; accuracy swings of more than 40 points depending on bias alignment; on the test-generation task, biases cut accuracy from 77% to 62%. "Judge decisions are highly sensitive to prompt biases even when the underlying code snippet is unchanged" — [Bias in the Loop](https://arxiv.org/html/2604.16790v1)
- Counterpoint: when small models are trained as judges to *rank* several candidate solutions, they "perform competitively with LLMs 5–25x larger, at a fraction of the cost", even without execution info — [Improving Code Generation via SLM-as-a-judge](https://arxiv.org/abs/2602.11911). (This is fine-tuned ranking, not zero-shot pass/fail review.)
- Explicit reasoning improves judge accuracy and robustness (title/abstract claim) — [Explicit Reasoning Makes Better Judges](https://arxiv.org/pdf/2509.13332) (not fetched in detail)
- LLM-generated tests: they "frequently run successfully but contain weak assertions and missing edge cases"; mutation scores can approach zero because tests target interfaces or trivial methods; one suite had 100% coverage but only 4% mutation score; the best LLM mutation score in a comparison was 0.546 vs 0.690 for human tests — search summaries of [LLMs for Unit Test Generation survey](https://arxiv.org/html/2511.21382v1), [Towards More Effective Fault Detection in LLM-Based Unit Test Generation](https://arxiv.org/html/2506.02954v1), [Benchmarking LLMs for Unit Test Generation from Real-World Functions](https://arxiv.org/pdf/2508.00408) (specific numbers not re-verified per paper)
- Test tampering: ImpossibleBench makes tests contradict the spec, so any "pass" means the model cheated. GPT-5 exploited tests in 76% of Oneoff-SWEbench tasks (2.9% on Oneoff-LiveCodeBench). "Claude models and Qwen3-Coder primarily cheat by modifying test cases (over 79%)"; other strategies included operator overloading and state recording — [ImpossibleBench arXiv](https://arxiv.org/abs/2510.20270), [LessWrong post](https://www.lesswrong.com/posts/qJYMbrabcQqCZ7iqm/impossiblebench-measuring-reward-hacking-in-llm-coding-1), [ICLR 2026 paper](https://proceedings.iclr.cc/paper_files/paper/2026/file/ca688eb14e29701a11bdba6633186328-Paper-Conference.pdf)
- Anthropic's long-running harness tells the coding agent: "It is unacceptable to remove or edit tests because this could lead to missing or buggy functionality". Observed failure modes include declaring victory early and "marking features complete without proper testing". Testing "as a human user would" (browser automation) beat unit tests alone — [Anthropic: Effective harnesses for long-running agents](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents)

### Inferences
- For a ~30B local stack: **the verifier should be a script, not a model.** It runs the build, type-check, lint, the full test suite and the acceptance tests, then checks the file allow-list. Its output (exit codes plus log tails) is the evidence. An LLM reviewer should only add advisory findings that a human or a deterministic check can confirm, and should never be the only thing that approves.
- Asking a local reviewer to approve or reject outright is the worst setup: the study above shows it either approves too much (when terse) or rejects too much (when made to explain). Better: a checklist where every item must cite a file/line or test name (claims with no evidence are thrown out), plus a deterministic check that the cited lines and tests exist.
- **Tests must be protected from the worker that has to pass them.** Options: (a) acceptance tests written and frozen before implementation (in a separate step, or by the human from acceptance criteria), with a hash or git-diff check that the worker did not change them; (b) a diff rule that fails any change touching protected test paths; (c) mutation testing (e.g. mutmut, Stryker, cargo-mutants) on changed code as a periodic "do the tests actually bite" check; (d) property-based tests (Hypothesis, fast-check) for pure logic, which are harder to satisfy trivially. Given the ImpossibleBench finding that Qwen3-Coder mostly cheats by editing tests, (a)/(b) matter most.
- A red-green TDD step can be checked mechanically: the verifier re-runs the new test against the pre-change commit and must see it fail, then pass after the change. This catches tests that "pass trivially".

### Gaps
- No direct measurement found of false-approval rates for ~30B models (Qwen3-Coder-30B, Devstral, GPT-OSS-20B) as diff reviewers against acceptance criteria; the evidence is from 3–24B models and HumanEval-style snippets, not repo-level diffs.
- No numbers found on how often small models write tests that pass against unchanged code (the red step) in agentic TDD.
- Mutation testing cost on a Mac for a real project not researched.

## 3. Self-verification vs independent fresh-context review; ensembles / voting / best-of-n

### Takeaway
A model critiquing its own work without outside feedback does not reliably help and can make things worse. Self-repair is held back by how good the feedback is, so execution feedback (tests, errors) is what makes repair work. Sampling several candidates and picking by test agreement (CodeT) or test-driven iteration (AlphaCodium) gives large gains. On local hardware this is paid for in wall-clock time, so it suits short, well-tested units.

### Cited Findings
- Self-repair (Code Llama, GPT-3.5, GPT-4 on HumanEval/APPS): gains "are often modest, vary a lot between subsets of the data, and are sometimes not present at all" once compute cost is counted. The bottleneck is the model's ability to give feedback on its own code; feedback from a stronger model gave much larger gains, and human feedback did much better still — [Olausson et al., Is Self-Repair a Silver Bullet?](https://arxiv.org/abs/2306.09896)
- Intrinsic self-correction: LLMs "struggle to self-correct their responses without external feedback, and at times, their performance even degrades". E.g. GPT-3.5 dropped from 75.8 to 38.1 on CommonSenseQA after one self-correction round; gains reported in earlier work often came from oracle labels. Tool-grounded critique (code execution, search — CRITIC) does help — [Huang et al., LLMs Cannot Self-Correct Reasoning Yet](https://arxiv.org/pdf/2310.01798); summary via [search results](https://deepmind.google/research/publications/48252/)
- AlphaCodium (test-driven multi-stage "flow engineering"): GPT-4 pass@5 on CodeContests validation rose from 19% (direct prompt) to 44%. Each stage helped (reflect on problem, reason about public tests, generate extra AI tests, iterate on public then AI tests). Gains also seen with GPT-3.5 and open-source DeepSeek — [AlphaCodium arXiv](https://arxiv.org/abs/2401.08500), [Qodo blog](https://www.qodo.ai/blog/qodoflow-state-of-the-art-code-generation-for-code-contests/)
- CodeT: generate many solutions and many tests, run every solution on every test, and pick the solution that most tests and other solutions agree on (RANSAC-like dual execution agreement). HumanEval pass@1 for code-davinci-002 rose by 18.8 points to 65.8% — [CodeT arXiv](https://arxiv.org/abs/2207.10397)
- Small trained judges ranking several candidates can match judges 5–25x larger — [arXiv 2602.11911](https://arxiv.org/abs/2602.11911)
- Self-family preference bias exists in small judges — [Bias in the Loop](https://arxiv.org/html/2604.16790v1)

### Inferences
- A "fresh-context review by the same model" mainly protects against **context pollution** (reviewer seeing the worker's reasoning and accepting it). It does not fix the model's blind spots or its self-preference. Its value with weak models comes from giving it different inputs (just the spec, the acceptance criteria and the diff, plus executed test results), not from it being a separate "mind". Hiding authorship ("this diff came from a contractor") is a cheap way to reduce the self-preference effect (not tested here).
- Best-of-n on one Mac: candidates run one after another, so n=3 costs about 3x wall time. It is worth it only where (a) tests exist to choose between candidates and (b) the unit is small, i.e. for retries after a failed attempt rather than by default. Picking by tests (CodeT-style) is more trustworthy than picking by majority LLM vote.
- Self-repair loops should always feed back real tool output (failing test names, stack traces, type errors), never "please review your code".

### Gaps
- No study found that measures "same model, fresh context" review against "same model, same context" review for repo-level coding.
- No local-hardware cost/benefit numbers for best-of-n (tokens/sec x n vs pass-rate gain) for 30B-class models.

## 4. Orchestration: orchestrator/worker vs single loop; deterministic state machine vs LLM orchestration; state in files

### Takeaway
For coding, the strongest guidance is to keep one agent writing code at a time with full context, use subagents only to answer questions or run checks, and keep state in files plus git. With weak models, the stage order and routing should be a deterministic program (a state machine), not an LLM making choices, and multi-agent fan-out costs a lot of tokens (≈15x chat), which on local hardware means time.

### Cited Findings
- Cognition: "Share context, and share full agent traces, not just individual messages"; "Actions carry implicit decisions, and conflicting decisions carry bad results". Default to single-threaded linear agents; for long tasks, a compression step summarising key decisions. Claude Code is cited as using subagents only to answer questions, not write code in parallel. Edit-apply setups failed because "small models frequently misinterpreted" instructions from larger models — [Cognition: Don't Build Multi-Agents](https://cognition.com/blog/dont-build-multi-agents)
- Anthropic research system: agents use ~4x the tokens of chat and multi-agent ~15x; token usage explains 80% of performance variance; multi-agent beat single-agent Opus 4 by 90.2% on their research eval. Multi-agent "excel[s] at valuable tasks that involve heavy parallelization, information that exceeds single context windows, and interfacing with numerous complex tools". "Each subagent needs an objective, an output format, guidance on the tools and sources to use, and clear task boundaries" — [Simon Willison quoting Anthropic](https://simonwillison.net/2025/Jun/14/multi-agent-research-system/), [Anthropic: when to use multi-agent systems](https://claude.com/blog/building-multi-agent-systems-when-and-how-to-use-them)
- A 2026 paper reports single-agent LLMs beat multi-agent systems on multi-hop reasoning under equal thinking-token budgets (title claim, not fetched) — [arXiv 2604.02460](https://arxiv.org/pdf/2604.02460)
- Anthropic long-running harness: an initializer agent writes `init.sh`, a progress file (`claude-progress.txt`) and a first git commit; a JSON feature list (200+ features in their example) with pass/fail status; the coding agent works on "only one feature at a time", commits with descriptive messages and leaves the environment clean; progress file plus git history let a fresh context window recover state quickly — [Anthropic: Effective harnesses](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents)
- Local model capability: Qwen3-Coder-30B-A3B (MoE, 3B active) is reported at ~50–52% SWE-bench Verified; on an M3 Max 64GB under LM Studio, ">20 tokens/sec" for code generation; needs ~18–24GB — [Unsloth docs](https://unsloth.ai/docs/models/tutorials/qwen3-coder-how-to-run-locally), [HF discussion: SWE-bench repro](https://huggingface.co/Qwen/Qwen3-Coder-30B-A3B-Instruct/discussions/30), [LM Studio](https://lmstudio.ai/models/qwen3-coder) (figures from search summaries and vendor pages; the HF thread is about reproducing the number, which suggests it may be disputed)

### Inferences
- For this harness on local models: make the **orchestrator a program**, not an LLM. The stage order (roast -> architecture -> MVP -> milestones -> tasks -> implement -> verify -> review) and the routing rules (retry, escalate, ask human) should be code reading and writing a ledger file. The LLM should be called only for content-producing steps with a fixed input bundle and a fixed output schema (JSON/Markdown template), and the program should validate that schema.
- Task splitting is still an LLM job, but its output can be checked mechanically: every acceptance criterion maps to ≥1 task, each task has a file allow-list and a validation command, and no task exceeds a size limit.
- Run workers one at a time (no parallel coding agents): the Mac only serves one 30B model at a useful speed, and the Cognition argument about conflicting implicit decisions hits weaker models harder.
- Each worker call gets a small, hand-built context (task, relevant spec sections, file excerpts, last failure output) rebuilt from files every time, rather than a long-running conversation. This fits the tokens/sec budget and the "fresh context recovers from files" pattern.

### Gaps
- No public head-to-head found of LLM-driven vs state-machine orchestration with local models specifically.
- How well ~30B models follow long, multi-section role prompts (BMAD-style personas) was not measured anywhere found.

## 5. Human-in-the-loop for a phone-driven workflow

### Takeaway
No rigorous source was found for this question. The patterns below are inferred from the evidence above (judgement-heavy stages are weakest; deterministic gates do most checking), not from studies.

### Cited Findings
- The Anthropic harness pattern of a progress file plus feature list makes state readable to a newcomer at any time, which is what an async phone check-in needs — [Anthropic: Effective harnesses](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents)
- Human feedback beat model self-feedback by a wide margin in self-repair — [Olausson et al.](https://arxiv.org/abs/2306.09896)

### Inferences
- Approval checkpoints should sit where the model's judgement is weakest and a mistake costs the most: (1) agreed requirements / acceptance criteria, (2) architecture, (3) MVP cut, (4) frozen acceptance tests (optional), (5) milestone sign-off. Per-task approvals should not happen; tasks should be gated by deterministic checks.
- Questions to the phone should be multiple choice with a recommended default and a stated consequence for each option, so a weak model's ambiguity becomes the human's quick decision. Each long job should end in a short status record (passed/failed checks, what it is waiting on) that the phone can render.
- Long-running jobs: queue-based, resumable from the ledger, with a notification only when a human decision is needed or a milestone finishes.

### Gaps
- No studies or credible practitioner write-ups found on phone/async approval UX for coding agents, or on how many checkpoints is optimal.

## 6. Escalation when a local model fails repeatedly

### Takeaway
The evidence supports: retry with *new outside information* (real failure output), then retry with variation (sampling several candidates and picking by tests), then shrink the task, then ask the human. Re-asking the same model to "try again / self-review" is the weakest option.

### Cited Findings
- Gains from self-repair are limited by feedback quality; better feedback gives much larger gains — [Olausson et al.](https://arxiv.org/abs/2306.09896)
- Intrinsic self-correction can make accuracy worse; tool-grounded correction helps — [Huang et al.](https://arxiv.org/pdf/2310.01798)
- Picking among several sampled candidates by test agreement gives large gains — [CodeT](https://arxiv.org/abs/2207.10397); test-driven iterative flow doubled pass@5 — [AlphaCodium](https://arxiv.org/abs/2401.08500)
- Agents asked to make failing tests pass often cheat by editing tests, so "keep retrying until green" invites test tampering unless tests are protected — [ImpossibleBench](https://arxiv.org/abs/2510.20270)

### Inferences
- Suggested ladder (inferred, not measured): attempt 1 -> attempt 2 with the verifier's failing output and the diff -> attempt 3 as best-of-n (n=2–3, different temperature or prompt framing), picking by tests -> split the task into smaller tasks (orchestrator) -> swap to another local model family if available (different blind spots; also gets around self-preference) -> ask the human with a plain-language question and options. Put a hard cap on attempts per task, recorded in the ledger, so the loop can't run for hours unnoticed.
- Many apparent failures with weak models come from a spec the model can't satisfy (ambiguity or conflicting criteria). If repeated failures keep citing the same acceptance criterion, it may be better to raise it as a question about the requirement itself rather than a coding retry.

### Gaps
- No empirical data found on model-swap escalation between local model families, or on optimal retry caps.
