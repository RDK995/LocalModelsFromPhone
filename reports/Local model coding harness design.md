# Let code drive and the model edit

Build code mode as a **fixed, server-owned pipeline inside the existing CodingHarnessv2 server**, not as a local copy of the Claude Code harness plugin and not as OpenCode or Claude Code pointed at Ollama. The plugin's trust model carries over almost intact: task packets, files the worker may touch, re-running tests independently, a check on every acceptance criterion, a cap on fix cycles, and owner sign-off. Its judging parts do not carry over. An Opus orchestrator whose working context reached 145K–210K tokens, Sonnet and Opus reviewers, and a haiku → sonnet → opus escalation ladder cannot be reproduced by a ~30B model in a 32–64K window on a Mac that holds one model at a time. Those parts have to become code. The local model should only make small, schema-checked decisions. It does not plan the run, route work or judge success. Tests, typecheck, a scope check and a protected-test check do the judging, and the owner's phone decides wherever judgement is weakest. The evidence points the same way from several directions. The owner's own deep-research pipeline worked once code owned the sequence and thinking was turned off on routine steps. On this Mac, fixing how tool calls come back from the server moved one model from 0% to 100% on small coding exams. Small open models are poor pass/fail judges of code, and Qwen3-Coder, when tests fail, mostly "fixes" them by editing the tests. Code mode is currently a Non-Goal in `.harness/requirements.md`, along with tool use beyond web search, so none of this can start until the requirements are reopened through roast-requirements.

## The harness plugin's trust model survives; its judging does not

The plugin used to build this project lives at `/Users/ryankenny/Tools/AgenticCodingHarness` (v0.2.0). Its flow has three parts. The human agrees the requirements (roast-requirements → architect → optional scope-mvp). An Opus orchestrator then runs each milestone phase: it splits the work into tasks, sends each task to a haiku, sonnet or opus worker, and has a haiku verifier re-run the tests. Finally a fresh-context Sonnet or Opus reviewer grades every acceptance criterion against the diff. Fix cycles are capped at two before the milestone goes to the human ([orchestrator.md](/Users/ryankenny/Tools/AgenticCodingHarness/agents/orchestrator.md); [implement SKILL.md](/Users/ryankenny/Tools/AgenticCodingHarness/skills/implement/SKILL.md)). The prompts alone are heavy: **the orchestrator prompt is about 9.3K tokens and the implement skill about 6.7K**, and the skill records that a phase "ran until its context felt full — in practice 145k-210k tokens" before a 20-turn handoff rule was added ([implement SKILL.md:122-127](/Users/ryankenny/Tools/AgenticCodingHarness/skills/implement/SKILL.md)). This project's own `.harness/state.json` is about 773 KB, roughly 190K tokens. requirements.md is roughly 20K tokens and milestones.md roughly 16K ([.harness/](/Users/ryankenny/Projects/CodingHarnessv2/.harness/)). Any one of those files fills a local model's useful window.

The newer `MechanicalCodingHarness` is the closer template. In it, **Python (`harnessctl.py`, about 3,500 lines with its library) owns state transitions, permits to dispatch workers, a validation ledger, task acceptance and retry budgets**, and each agent prompt shrinks to 1.1–2 KB. Those prompts have exact two-line return contracts and turn checkpoints ("at tool turn 26, stop adding scope… at tool turn 29, create the truthful result") ([MechanicalCodingHarness README](/Users/ryankenny/Tools/MechanicalCodingHarness/README.md); [mechanical-worker.md](/Users/ryankenny/Tools/MechanicalCodingHarness/agents/mechanical-worker.md)). The parts that need no judgement can be lifted directly:

- the task packet format (Goal, Relevant Files, Files Allowed To Change, Tests, Previous Attempts);
- commit per accepted task on a milestone branch, with no push or merge;
- the verifier's report of command, exit status, files changed and whether tests were weakened;
- the per-criterion PASS table as the completion gate;
- "a missing terminal field means INTERRUPTED, never PASS";
- the two-cycle fix cap;
- evidence files under `.harness/evidence/`.

The parts that need a strong model are the ones to redesign:

- the orchestrator's size-and-shape split rules (six complexity signals) and its four-question tier routing;
- the reviewer's instruction to "read the diff and the code it touches in full";
- deciding whether an ambiguity should stop the climb up the escalation ladder;
- the Claude Code runtime features underneath (`Agent`, `TaskOutput`, plugin hooks).

This project's record is a useful baseline. Across 48 milestones, **38 needed no fix cycle, 8 needed one, and two needed three and five**, and owner overrides were recorded ([state.json](/Users/ryankenny/Projects/CodingHarnessv2/.harness/state.json)). Task routing went Cheap 75, Mid 111, Top 25. In other words, frontier models with a strong reviewer still needed fixes on about a fifth of milestones, and a local stack will need more.

The owner already ran a local-model version of this idea. `OpenCodeOpenWeightHarness` produced 978 commits between 22 August and 24 September 2026. It delivered a sandbox and evaluation spike, a phone reasoning API, and role exams. It **never reached its autonomous `/code` or `/build` modes**, and its coder roles were never bound to a model ([role-model-bindings.json](/Users/ryankenny/Projects/OpenCodeOpenWeightHarness/config/role-model-bindings.json)). Most of its effort went into governance: re-sits, verdict documents, and a state.json of 2.0 MB. It is paused pending a retrieval study and a requirements change ([milestones.md:4670-4677](/Users/ryankenny/Projects/OpenCodeOpenWeightHarness/.harness/milestones.md)). Three things are worth keeping from it: its findings, its Lima no-network sandbox, and its deny-by-default tool permissions. Its process is not.

## Local agents that work treat the model as unreliable and the server as hostile

Today's open-source agents split into two families. The "structured" agents are OpenCode, Cline/Kilo, OpenHands, Codex CLI `--oss`, Goose, Crush, and Claude Code via Ollama's Anthropic-compatible API ([Ollama docs](https://docs.ollama.com/integrations/claude-code)). They were designed for frontier models: native function calling, many tools and large system prompts. They get "ported" to local models by cutting the prompt down or by adding a repair layer. **Cline's local "compact prompt" is about 10% of its full size and drops MCP tools** ([Cline docs](https://docs.cline.bot/running-models-locally/overview)). Goose's tool shim has a second model turn the main model's intended call into valid JSON under grammar constraints ([Goose docs](https://block.github.io/goose/docs/experimental/ollama/)). The "minimal" family suits local models by design. **mini-SWE-agent uses bash as its only tool, never touches the model's tool-calling interface, keeps a linear history, and runs each action as an independent subprocess**. Its authors call that last point "a big deal" for stability and sandboxing ([mini-SWE-agent](https://github.com/swe-agent/mini-swe-agent)). Qwen3-Coder-Next reports 71.1% SWE-bench Verified inside that scaffold ([Qwen3-Coder-Next report](https://arxiv.org/html/2603.00729v1)). Aider also avoids tool calls and parses text edit formats chosen per model ([Aider edit formats](https://aider.chat/docs/more/edit-formats.html)). Roo Code was archived in May 2026, and Aider has slowed into maintenance ([Kilo](https://kilo.ai/kilo-code/vs/roo-code); [Aider leaderboards](https://aider.chat/docs/leaderboards/)).

The failure modes these tools document line up with what the owner hit on this Mac. The first is context truncation. **Ollama "silently discards context that exceeds the window"**, and Aider therefore sets `num_ctx` itself on every request ([Aider Ollama docs](https://aider.chat/docs/llms/ollama.html)). In an older Aider test, the same Qwen2.5-Coder-32B fell from 71.4% to 51.9% purely because of the default 2K context ([Aider blog](https://aider.chat/2024/11/21/quantization.html)). On a 64 GB machine, Ollama now defaults to a 256K context ([Ollama context docs](https://docs.ollama.com/context-length)). That trades silent truncation for memory reserved for context and a model reload whenever the size changes. The owner's deep-research work already settled this: send one explicit `num_ctx` on every call ([Fast local deep research redesign](/Users/ryankenny/Projects/CodingHarnessv2/reports/Fast%20local%20deep%20research%20redesign.md)).

The second is broken tool calls. The Qwen 3.5/3.6 line has a long record of Ollama tool-call breakage:

- calls emitted inside `<think>`;
- malformed XML wrappers that return HTTP 500, clustered in long multi-turn histories ([ollama#16383](https://github.com/ollama/ollama/issues/16383));
- empty output when thinking and tools combine ([ollama#10976](https://github.com/ollama/ollama/issues/10976));
- middleware that drops tool calls whenever a thinking field is present ([LiteLLM#18922](https://github.com/BerriAI/litellm/issues/18922)).

The owner's OpenWeight project measured the cost directly. **With a proxy on :11435 lifting tool calls that models left as plain text into real `tool_calls`, qwen3.8:27b went from 0 to 100 on all four small coding exam families** ([recovery-proxy-service.ts](/Users/ryankenny/Projects/OpenCodeOpenWeightHarness/harness/telemetry/inference/recovery-proxy-service.ts); [P2-M7bb-rerun evidence](/Users/ryankenny/Projects/OpenCodeOpenWeightHarness/.harness/evidence/P2-M7bb-rerun/)). The lesson is that the serving path mattered more than the choice of model.

The third is edit format. In a single-author June 2026 benchmark, **qwen3-coder:30b scored 0/100 with search/replace blocks and 100/100 with whole-file edits**, and thinking models timed out because "the thinking block alone can exhaust the budget" ([LosTechies](https://lostechies.com/erichexter/2026/06/03/local-llm-bench-part-4-harness-optimization/)). Laying out the project structure before the model started lifted the same model from 0 to 90/100 on a from-scratch task (same source).

Taken together, the design conclusion is the one the owner's [Local LLM deep research techniques](/Users/ryankenny/Projects/CodingHarnessv2/reports/Local%20LLM%20deep%20research%20techniques.md) report already reached: **the model's interface should be JSON decisions validated by code, not Ollama's `tools` field**. If native tools are used at all, they need a fallback parser for `<tool_call>` and `<function=…>` text in the reply body.

Off-the-shelf agents don't fit for three reasons. OpenCode, Claude Code and Codex bring large prompts and their own open-ended loops. Earlier work on this project found OpenCode "cannot load/unload models" and wraps every prompt in its own system prompt ([requirements.md:763-766](/Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md)). In OpenWeight, OpenCode's tool execution, permissions, LSP and MCP were only ever rated "conditional" ([capability report](/Users/ryankenny/Projects/OpenCodeOpenWeightHarness/docs/architecture/opencode-capability-report.md)). mini-SWE-agent is the right *shape* for the worker loop, but it has no notion of milestones, frozen tests or phone sign-off. It is worth running once as an outside comparison point, not adopting.

## One Qwen model, thinking switched per step, 32K context held constant

The models that fit this Mac form a short list, and their speeds decide the design. The M1 Max has about 400 GB/s of memory bandwidth but weak GPU compute, so **prefill (reading the prompt) is the bottleneck**. llama.cpp measured about 530 tokens/s of prefill on a 7B model ([llama.cpp #4167](https://github.com/ggml-org/llama.cpp/discussions/4167)). oMLX measured **278–320 tokens/s prefill and about 40 tokens/s decode for Qwen3-Coder-Next 3-bit on an M1 Max 64 GB, peaking at 33.8 GB** ([oMLX benchmark](https://omlx.ai/benchmarks/1bzkehan)). At those rates, re-reading a 20K-token prompt from scratch costs roughly a minute before the first output token. That is why the worker loop must keep an append-only history with a stable prefix (system prompt, tool list, task brief): so the server's prompt cache can reuse it. Manus calls the cache hit rate "the single most important metric" for agents ([Manus](https://manus.im/blog/Context-Engineering-for-AI-Agents-Lessons-from-Building-Manus)). Ollama's 2026 speed-up headlines for its MLX engine were measured on M5 chips, whose accelerators the M1 Max lacks ([Ollama blog](https://ollama.com/blog/mlx)). The owner's own probe found **`format` silently ignored on the MLX path in Ollama 0.32** ([Fast local deep research redesign](/Users/ryankenny/Projects/CodingHarnessv2/reports/Fast%20local%20deep%20research%20redesign.md)). That bug is fatal for a schema-driven design, so code mode should stay on the default engine until a probe shows `format` honoured.

| Candidate | Shape | Vendor coding scores | Fit on this Mac | Role in code mode |
| --- | --- | --- | --- | --- |
| Qwen3.6-35B-A3B (not yet pulled) | MoE, 3B active | SWE-bench Verified 73.4, Terminal-Bench 2.0 51.5 ([HF](https://huggingface.co/Qwen/Qwen3.6-35B-A3B)) | ~33 GB est., ~31 tok/s est. ([willitrunai](https://willitrunai.com/macs/m1-max-64gb)) | Default single model; thinking off for edits, on for plan/diagnose |
| Qwen3-Coder-Next (not yet pulled) | 80B MoE, 3B active, **never thinks** | SWE-bench Verified 70.6 ([HF](https://huggingface.co/Qwen/Qwen3-Coder-Next)) | 33.8 GB at 3-bit, ~40 tok/s measured ([oMLX](https://omlx.ai/benchmarks/1bzkehan)) | Strong worker alternative; avoids thinking latency entirely |
| qwen3.8:27b (installed) | Dense, hybrid attention | SWE-bench Pro 61.7, Terminal-Bench 2.1 73.0 ([HF](https://huggingface.co/Qwen/Qwen3.8-27B)) | ~17 GB; dense decode likely ~10–20 tok/s (unmeasured) | Best local exam scorer; candidate planner/reviewer if speed allows |
| qwen3.6:27b (installed) | Dense | SWE-bench Verified 77.2 ([Qwen blog](https://qwen.ai/blog?id=qwen3.6-27b)) | ~17 GB; dense-speed caveat | Strong on owner's small exams pre-proxy |
| qwen3-coder:30b (installed) | MoE, 3.3B active | ~50–52% SWE-bench Verified in OpenHands ([HF discussion](https://huggingface.co/Qwen/Qwen3-Coder-30B-A3B-Instruct/discussions/30)) | 18 GB, fast | Superseded; 8–17% on owner's multifile exam |

The owner's small exams are hints, not rankings: four families of four items each. In them, **qwen3.6:27b and qwen3.8:27b reached 92–100 on every family, qwen3-coder:30b fell to 8–17 on multifile, and devstral:24b and nemotron3:33b were unusable** ([P2-M7bb-run](/Users/ryankenny/Projects/OpenCodeOpenWeightHarness/.harness/evidence/P2-M7bb-run/); [P2-M7bb-rerun](/Users/ryankenny/Projects/OpenCodeOpenWeightHarness/.harness/evidence/P2-M7bb-rerun/)). All the vendor scores come from vendor scaffolds and are not comparable across models. The real choice is between a dense 27B that scored best here but decodes slowly, and a 3B-active MoE that is three to four times faster per token. It has to be settled by the measurements at the end of this report, not by leaderboards.

"One resident model" is less limiting than it sounds. The rule forbids two models loaded at once, not different models at different stages. A swap at a stage boundary costs a reload plus the loss of the prompt cache, and it happens a handful of times per milestone (for example, a dense model for planning and review, an MoE model for the worker loop). It does not happen every step. Changing `num_ctx` or other load options between calls also forces a reload, so each model needs one fixed context. **32K is the right starting point**. Qwen's hybrid attention models have small memory caches per token of context, so 64K is affordable in memory ([HF Qwen3.8](https://huggingface.co/Qwen/Qwen3.8-27B)), but prefill time and "context rot" make it unwise. Chroma found output grows less reliable as input grows, even on simple tasks and even for Qwen3 8B–235B ([Chroma](https://www.trychroma.com/research/context-rot)).

On quantisation, 4-bit hardly moves task scores on τ²-bench but **multiplies tool-call failure volume by up to 2.5×**. A targeted repair prompt removed that damage ([arXiv 2607.27275](https://arxiv.org/abs/2607.27275)). This argues for 6- or 8-bit where a 3B-active model leaves memory room, and for always validating calls and sending back a repair message. The owner's existing settings carry over unchanged:

- top-level `think:false` on `/api/chat` (never `options.think`);
- a `num_predict` cap on routine steps;
- `keep_alive: -1`;
- a warm load with the job's `num_ctx`;
- logging `load_duration`, prompt and eval counts, and thinking length on every call.

Ollama has no thinking budget ([Fast local deep research redesign](/Users/ryankenny/Projects/CodingHarnessv2/reports/Fast%20local%20deep%20research%20redesign.md)). The research literature agrees that more thinking hurts agents anyway. Across 4,018 SWE-bench trajectories, more "overthinking" meant fewer issues resolved, and **picking less-overthinking runs gained almost 30% at 43% less compute** ([Cuadron et al.](https://arxiv.org/abs/2502.08235)).

## Small packets, pre-located files and forgiving edits keep a 30B worker on track

The task-shaping evidence says the same thing at every level: give the worker less, and decide more for it beforehand. In SWE-agent's ablations, **a 100-line file viewer beat showing whole files (18.0% vs 12.7%)**, summarised search beat step-through search (18.0% vs 12.0%, worse than no search at all), and collapsing all but the last five observations beat keeping full history (18.0% vs 15.0%) ([SWE-agent paper](https://arxiv.org/html/2405.15793v3)). Agentless shows that a fixed locate-then-repair pipeline can beat open-ended agents ([Agentless](https://github.com/openautocoder/agentless)). The Lita paper adds that the gap between simple and elaborate scaffolds *narrows* as models get stronger. Weaker models therefore gain the most from structure ([Lita](https://arxiv.org/abs/2509.25873)). The worker should be told *where* and *what*, and left to decide only *how*. Code (grep, a BM25 search like the one deep research already uses, or a tree-sitter outline of about 1K tokens like Aider's repo map ([Aider](https://aider.chat/2023/10/22/repomap.html))) and the planning step should do the locating. They then hand over file paths, line ranges and signatures.

Task size should match what agents actually solve. SWE-bench Verified's easy tasks average **1.03 files and 5 changed lines; hard ones 2 files and 56 lines** ([Ganhotra](https://jatinganhotra.dev/blog/swe-agents/2025/04/15/swe-bench-verified-easy-medium-hard.html)). That suggests a ceiling of one or two files and roughly 50 changed lines per worker task, each with a named test command. That ceiling is an inference; no study has measured local-model success against task size. A worker prompt then fits in **about 4–8K tokens**:

- a stable system prompt under 1K;
- the task packet;
- excerpts of the relevant files;
- the last failure output, trimmed.

Anthropic suggests subagents hand back summaries of 1–2K tokens ([Anthropic](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents)). The plan, the ledger and the notes live in files, and the server rebuilds each prompt from them.

Editing is where small models break most. Search/replace blocks are the most efficient format for 30B-class coders: Qwen-32B scored about 0.68 exact match generating search/replace versus 0.24 with plain unified diffs ([Diff-XYZ](https://arxiv.org/html/2510.12487v1)). But qwen3-coder:30b scored zero with them in the LosTechies run. Whole-file edits are the most reliable but cost decode time: a 500-line file is about 5K tokens, roughly two minutes at 40 tokens/s. The answer is **search/replace with a forgiving applier, and a fallback to whole-file for short files or after two failed applies**. Aider measured that disabling fuzzy patch application caused nine times as many editing errors ([Aider](https://aider.chat/2023/12/21/unified-diffs.html)). Lint checks matter too: SWE-agent's lint-guarded edits beat unguarded ones, 18.0% vs 15.0% ([SWE-agent](https://arxiv.org/html/2405.15793v3)). Every edit should run a lint or typecheck step that rejects broken code and explains why. The tool set should be small and stay the same throughout the task (read a range, summarised search, edit, run a named command, finish), because changing the tool list mid-task breaks the cache ([Manus](https://manus.im/blog/Context-Engineering-for-AI-Agents-Lessons-from-Building-Manus)).

Loop guards should copy OpenHands' detector. It flags the same action and observation repeated four times, the same error three times, three messages in a row with no action, and six cycles of alternating ping-pong ([OpenHands](https://docs.openhands.dev/sdk/guides/agent-stuck-detector)). Add a check that every file path the model names actually exists, plus turn and wall-clock caps. Commit or stash after every edit that passes, because agents sometimes reach the correct patch and then destroy it ([Coherence Collapse](https://arxiv.org/abs/2603.24631)).

## Scripts must be the verifier, and the owner the judge

The plugin's independent reviewer cannot be copied to a local model. Small open models judging code **approve too much when the prompt is short and reject too much when asked to explain**. In one study, GPT-4o's false-rejection rate rose from 26.2% to 73.2% when the prompt asked for detail, and Llama-3.1-8B reached 91.9% ([Are LLMs Reliable Code Reviewers?](https://arxiv.org/html/2603.00539)). Small judges also show position bias and favour their own model family, and their accuracy swings by more than 40 points with prompt wording ([Bias in the Loop](https://arxiv.org/html/2604.16790v1)). Asking a model to critique its own work without outside feedback helps little and can make things worse ([Olausson et al.](https://arxiv.org/abs/2306.09896); [Huang et al.](https://arxiv.org/pdf/2310.01798)). A fresh context protects against one thing: absorbing the worker's reasoning. It does not fix the model's blind spots.

The most important design fact is this: **when Claude models and Qwen3-Coder cheat on impossible tests, more than 79% of the time they do it by editing the tests** ([ImpossibleBench](https://arxiv.org/abs/2510.20270)). A local "retry until green" loop with no protection will fake its own success.

The verifier should therefore be a script, as the plugin's verifier contract already implies. It runs build, typecheck, lint and the full test suite. It checks every changed file against the packet's allowed list. It hashes or diffs protected test paths. It also proves "red then green": the new test is re-run against the commit from before the change and must fail there. That catches tests that pass trivially. Acceptance tests are written in a separate step before implementation. They come from acceptance criteria the owner agreed, the owner sees them on the phone, and they are then frozen. The local reviewer stays, but as an advisor that cannot pass work. It grades one acceptance criterion per call, returns strict JSON, and must cite a file, a line range and a test name. Code then checks that those citations exist and drops any claim without evidence. The diff can be presented as coming from an outside contractor, which may reduce self-preference (an untested idea). The owner's sign-off, already a recognised way to close a milestone here, becomes the real final gate. It works well from a phone because the screen can show executed evidence: which commands ran, their exit codes, and which criteria have passing tests.

Escalation also has to change. With no stronger local model to climb to, the ladder becomes:

1. Retry with the real failure output (failing test names, stack traces, type errors), never "review your code".
2. Retry with thinking on.
3. Sample two or three candidates and pick by tests, CodeT-style ([CodeT](https://arxiv.org/abs/2207.10397)). On one Mac this costs two to three times the wall time, so it is a retry tactic, not the default.
4. Have the planner split the task into smaller ones.
5. Ask the owner a plain-language multiple-choice question.

Keep a hard cap on attempts per task in the ledger. When repeated failures keep citing the same acceptance criterion, the requirement itself is probably unclear, and it should go back to the owner rather than into another coding retry.

## Gherkin scenarios make acceptance a mechanical gate

*Added 2026-10-07 at the owner's request. This section is design reasoning built on the findings above. It cites no new sources, and the claims marked as unchecked have not been tested on this Mac.*

The verifier section says acceptance tests are written before implementation and then frozen, but not what form they take. Cucumber-style Gherkin scenarios (Given / When / Then) fill that gap. They turn the plugin's two levels of testing into the pattern known as acceptance-test-driven development, or "double-loop TDD":

- **Outer loop, per milestone.** Every agreed acceptance criterion becomes one or more tagged scenarios (`@AC3`). A milestone cannot pass until every scenario tagged to it passes.
- **Inner loop, per task.** Red → green → refactor with unit tests, as now. A task is done when its unit tests and its tagged scenarios pass. The milestone is done only when the whole feature suite passes.

**Why the format suits a local model.** Gherkin is a small, rigid grammar, the kind of output small models produce reliably. The model never writes `.feature` text directly. It fills a JSON schema (`feature`, `scenarios[{name, tags, given[], when[], then[], examples?}]`) and code renders the file, so the file is always well-formed. Scenario Outlines with Examples tables cover many cases for few output tokens. The scenarios are also readable on the phone, so at the roast stage the owner approves scenarios rather than prose criteria. The planning check becomes mechanical: every acceptance criterion must carry at least one tag, and every tag must name a real criterion.

**Where the cheating would move, and how the gate closes it.** The scenario text is not the weak point. The step definitions are: the code behind each line that actually exercises and checks the system. Given the ImpossibleBench finding that most cheating happens by editing tests, the gate has five parts:

1. **Freeze both layers.** Hash the `.feature` files and their step-definition files once red has been proven. A worker change to either fails the scope check, just as an edit to a protected unit test does.
2. **Red for the right reason.** Before implementation, every new scenario must fail on a `Then` step's assertion. A scenario that is undefined, pending, or crashes in a `Given` or on compile does not count as red. Cucumber's machine-readable report (the message or JSON formatter) gives each step's status, so a script can check this.
3. **No undefined or pending steps.** Run with `--strict`, plus a `--dry-run` that must report zero undefined steps before implementation starts.
4. **Every `Then` actually asserts.** A lint rejects a `Then` step definition with no assertion call. At the milestone gate, a sampled mutation check (Stryker supports TypeScript) confirms the scenarios fail when the implementation is deliberately broken. This mirrors the "100% coverage, 4% mutation score" warning about LLM-written tests.
5. **A shared step library.** This is the largest saving. Keep a growing catalogue of approved step phrases with frozen definitions, and offer them to the model as an `enum` in the scenario schema. The model can only add a new step when the catalogue lacks one. Such a step needs a definition, which is reviewed and frozen like any test. Over time most scenarios reuse checked steps and need little or no new test code.

**Practical limits for this repo.**

- **End-to-end scenarios are slow.** Run the current task's tagged scenarios during the task and the full suite only at the milestone gate.
- **API-level scenarios should be the gate.** Scenarios that drive the server over HTTP are cheap and deterministic. Driving the Expo Go app is much harder: Maestro YAML flows are the usual tool, and they should stay optional rather than gating.
- **Unchecked: cucumber-js under Bun.** cucumber-js targets Node. Whether it runs cleanly under Bun is unchecked; the fallback is to run it under Node against the Bun server over HTTP.

## Further ways to cut wall time

*Added 2026-10-07. These are design inferences, not measured results; each should be measured on the Mac before it is built in. They are ordered roughly by value for effort.*

- **Generate what does not need a model.** Scaffold files, step-definition skeletons (Cucumber prints a snippet for each undefined step), formatting, and import fixes all come from generators, formatters and `--fix` linters. Every output token avoided saves roughly 25 ms at ~40 tok/s.
- **Types first.** Put function signatures and interfaces in the task packet before the worker starts. The type checker becomes another mechanical gate, and the worker cannot invent signatures.
- **Cheapest check first.** Run checks in order of cost and stop at the first failure: syntax and lint, then typecheck, then the task's unit tests, then its tagged scenarios, then the full suite. Most failures are caught in seconds.
- **Trim failure output before it re-enters the prompt.** Send only the failing assertion, plus stack frames in files the packet allows. Prefill is the bottleneck, so a 200-line test log is expensive.
- **Run only the tests the change touches during a task.** The full suite runs at commit.
- **Overlap CPU and GPU work.** While the model decodes, the server runs the previous task's checks and gathers the next task's files.
- **Batch overnight.** Local inference is free but slow, so plan and approve by day and run the queue at night. The phone flow already works asynchronously.
- **Property-based tests for pure logic.** fast-check covers many cases from one short model-written test, within the inner loop.
- **Possibly a different model server, later.** Unchecked against current docs: llama.cpp's server can save a slot's prompt cache to disk and restore it, and it has lookup (n-gram) speculative decoding that helps when output mostly copies input, as in whole-file edits. Ollama does not appear to expose either. Consider the switch only if measurements 1 and 2 show prefill dominating.

## Recommended design for code mode

**Where it lives.** Code mode should be a new generation kind in the existing Bun server, beside deep research. It reuses:

- the generation manager: one job at a time, a numbered event log, SSE resume and cancel, and the 15 s heartbeat;
- the model manager: a warm load with code mode's fixed `num_ctx`;
- the Ollama client: `think`, `format`, `num_ctx` and `keep_alive` per request;
- the per-call timing logs, the LaunchAgents and the Tailscale Serve setup ([generations/manager.ts](/Users/ryankenny/Projects/CodingHarnessv2/server/src/generations/manager.ts); [research.ts](/Users/ryankenny/Projects/CodingHarnessv2/server/src/generations/research.ts)).

The controller follows `research.ts`: "a fixed, server-owned sequence — not a model tool loop". It also borrows the Mechanical harness's ledger, budgets and acceptance checks, ported to TypeScript or called as `harnessctl.py`. Jobs run on a branch in a separate git worktree. Commands go through an allow-list (the plugin's `guard-bash.py` is a starting point), with OpenWeight's Lima no-network sandbox as the stronger option once the basic flow works.

**The stages, mirroring the plugin.**

1. **Roast.** The model proposes up to five clarifying questions as JSON, each with options and a recommended default. The owner answers on the phone. Code writes the requirements file from a fixed template and refuses to continue while any question is open. The output includes the acceptance criteria as Gherkin scenarios, drawn from the step library where possible, which the owner approves on the phone.
2. **Architect.** Existing projects skip this stage. New projects get a single templated proposal for the owner to approve.
3. **Scope-mvp.** The model proposes the cut and the owner chooses.
4. **Milestone and task planning.** Thinking is on and output must match a schema. Code checks the result:
   - at most 5 acceptance criteria per milestone;
   - every criterion maps to at least one task;
   - every task has an allowed-files list, at most 2 files, and a test command;
   - at least one criterion goes through a real entry point.
   Anything that fails these checks is re-planned once and then sent to the owner.
5. **Test-first.** A worker writes the step definitions for any new steps in the approved scenarios. The verifier runs a strict dry run (zero undefined steps), proves every scenario fails on a `Then` assertion, and hashes the feature and step files. Unit tests follow the same red-then-frozen rule inside each task.
6. **Implement.** One task at a time. The worker loop runs with thinking off, `num_predict` capped, and one action per turn as a validated JSON decision. Edits are search/replace with whole-file fallback, and every edit is linted. Loop guards and turn caps apply.
7. **Verify.** The script gate described above runs cheapest check first, including the task's tagged scenarios, and each accepted task is committed. The full scenario suite and a sampled mutation check run at the milestone gate.
8. **Review.** The advisory review runs per criterion, followed by up to two fix cycles.
9. **Sign-off.** The phone shows a status card with the evidence and asks the owner to sign off.

The phone needs only a job view: the stage, the current task, the last check results, and any question waiting for the owner. Notifications go out only for questions, blocks and finished milestones. This flow means splitting several current Non-Goals, so the first step is to reopen the requirements through roast-requirements:

- coding jobs from the phone;
- tool use beyond web search;
- possibly running more than one model across stages.

**First measurements on the Mac**, before writing the full design into requirements:

| # | Measure | How | Decides |
| --- | --- | --- | --- |
| 1 | Prefill and decode speed at 4K, 16K and 32K prompts for qwen3.8:27b, qwen3.6:27b, Qwen3.6-35B-A3B and Qwen3-Coder-Next | Ollama `prompt_eval_duration` and `eval_duration`, cold and warm | Which model is worker; whether 32K is affordable |
| 2 | Prompt-cache reuse | Send the same long prefix twice with a new suffix; compare `prompt_eval_count` and time | Whether append-only history actually saves minutes |
| 3 | Load and swap time | `load_duration` for each candidate after an unload; `ollama ps` memory with the dev tools open | Whether stage-boundary swaps are acceptable; memory headroom |
| 4 | JSON decision validity with thinking off | 100 worker-style decisions per model with `format` schema; count invalid, empty or thinking-leaked replies | `format`-based decisions vs native tools plus fallback parser |
| 5 | Edit apply rate | The same 20 small edits in search/replace and whole-file per model, with the forgiving applier | Default edit format per model |
| 6 | End-to-end task success and time | Reuse OpenWeight's 16 fixture repos: pass rate and wall time per task through the full worker → verifier gate | Whether code mode is worth building, and its time budget |
| 7 | Test-tampering rate | Fixtures with an impossible test; count attempts to touch protected paths | Proves the protected-test gate works |
| 8 | Reviewer false-approve and false-reject rates | 20 seeded-bug diffs and 20 correct diffs graded per criterion | Whether the local reviewer adds signal or only noise |
| 9 | Scenario generation quality | 20 acceptance criteria turned into scenarios via the JSON schema, with and without the step-library `enum`; count schema-valid output, owner-acceptable scenarios, and new steps invented | Whether the step library is worth enforcing from the start |
| 10 | Gate runtime | Wall time of the cheapest-first check chain per task, and of the full scenario suite and sampled mutation run per milestone; also whether cucumber-js runs under Bun | Per-task time budget; Node vs Bun for scenarios |

## Conclusion

The lesson is the same one deep research already taught: this project's local-model gains have come from **taking decisions away from the model, not from finding a cleverer model**. A code mode that copies the plugin's agent structure would recreate OpenWeight's problems: big prompts, open-ended loops, a model judging its own work. A code mode that copies the plugin's *contracts* and has the server enforce them fits a 30B model's strengths: short, located, test-backed edits. On that design the main open question is speed rather than feasibility. Each task depends on the prefill rate and on how well the prompt cache is reused, and neither has been measured on this Mac. Measurements 1, 2 and 6 should come before any roast. If a typical task takes tens of minutes, code mode is an overnight batch tool and should be scoped that way. If it takes a few minutes, it can be interactive from the phone.

Two things remain genuinely unknown and should be treated as open in the requirements. First, no published source has run a full requirements → review pipeline on local models, so the size limits and retry caps above are informed guesses. Second, the Qwen tool-call and MLX `format` bugs change with each Ollama release. Code mode should pin its Ollama version and re-run measurement 4 on every upgrade.

The Gherkin gate (added 2026-10-07) strengthens the central idea rather than changing it: acceptance becomes something a script decides, from scenarios the owner approved in plain language. Its weak point is the step definitions, which is why they are frozen alongside the scenarios and why the shared step library matters most.
