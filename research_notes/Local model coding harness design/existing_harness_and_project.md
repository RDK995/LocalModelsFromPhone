# Existing coding-harness assets on this Mac: the Claude Code "harness" plugin, the OpenCode OpenWeight harness, and CodingHarnessv2

Scope note: this is local file research. Citations are local file paths with line numbers (`path:line` or `path:start-end`); byte sizes come from `wc -c` run on 2026-10-07. Token estimates use the usual ~4 characters per token rule of thumb and are estimates, not tokenizer counts. Hardware (from `sysctl`, 2026-10-07): Apple M1 Max, 64 GB unified memory (68,719,476,736 bytes). Installed Ollama models (from `ollama list`): qwen3.5:35b-a3b (23 GB), nemotron3:33b (27 GB), qwen3.8:27b (17 GB), devstral:24b (14 GB), qwen3-coder:30b (18 GB), qwen3.6:27b (17 GB).

## Q1. How does the Claude Code "harness" plugin flow work (stages, files, gates, tiers, verification, review, fix cycles, sign-off), and how big are its prompts?

### Takeaway
The plugin is not under `~/.claude/plugins/` (`~/.claude/plugins/data/harness-inline` is empty). It is loaded with `--plugin-dir` from `/Users/ryankenny/Tools/`, and three copies exist there. The agent set this session sees (orchestrator, worker, verifier, reviewer, navigator, as-built, references:planning, references:fix-cycle) matches `/Users/ryankenny/Tools/AgenticCodingHarness` (v0.2.0, last commit 2026-09-09). A newer "mechanical" variant (`/Users/ryankenny/Tools/MechanicalCodingHarness`, plus `-dev`, last commit 2026-10-02) moves most of the control flow into a Python state machine (`harnessctl.py`) and cuts each agent prompt to about 1–2 KB.

The flow has three parts:
- **Agreement, run by people:** roast-requirements, then architect, then optional scope-mvp.
- **A strong-model orchestrator for each milestone phase:** it plans tasks, routes each one to a worker tier, and has every result independently re-checked by a verifier.
- **A fresh-context reviewer:** a 2-cycle fix cap and human escalation sit behind it.

Its prompts are large: the orchestrator alone is about 9K tokens and the implement skill about 7K. Its working contexts ran to 145K–210K tokens, which is far beyond a 32–64K local window.

### Cited Findings

**Location and variants**
- `/Users/ryankenny/.claude/plugins/data/harness-inline` exists but is empty. The skill directories were found at `/Users/ryankenny/Tools/AgenticCodingHarness/skills/roast-requirements`, `/Users/ryankenny/Tools/MechanicalCodingHarness/skills/roast-requirements` and `/Users/ryankenny/Tools/MechanicalCodingHarness-dev/skills/roast-requirements`. — [filesystem search; /Users/ryankenny/Tools/]
- Install is `claude --plugin-dir /path/to/this/repo`. "No database, MCP server, or other external runtime is required." — [/Users/ryankenny/Tools/AgenticCodingHarness/README.md:7-21]
- Plugin manifest: name "harness", version 0.2.0. Its description covers roast, architect, optional MVP, milestone planning, Red-Green-Refactor and fresh-context review. — [/Users/ryankenny/Tools/AgenticCodingHarness/.claude-plugin/plugin.json]
- AgenticCodingHarness has agents as-built, navigator, orchestrator, reviewer, verifier, worker, and references/fix-cycle.md and references/planning.md. These match the agent types available in this session. — [/Users/ryankenny/Tools/AgenticCodingHarness/agents/]

**Stages and their outputs**
- Workflow order: (1) `/harness:roast-requirements`; (2) agree requirements, with no `Open Questions: None` until answered; (3) `/harness:architect` for new projects only; (4) optional `/harness:scope-mvp`; (5) `/harness:implement`; (6) milestones run on their own, each fresh-reviewed; (7) when all are DONE it "mechanically confirms requirement ownership" and runs no project-wide review. — [AgenticCodingHarness/README.md:23-56]
- Status `BLOCKED` is deliberate: an unresolved ambiguity, or two failed review cycles, means a human must decide. — [AgenticCodingHarness/README.md:65-68]
- State files: requirements.md, architecture.md (new projects), milestones.md, state.json ("authoritative workflow state"), mvp.md and full/ (MVP only), as-built/, tasks/ (task packets, "scratch"), reviews/ (review reports a fix cycle is answering, "scratch"), evidence/ (validation artifacts keyed by task/milestone and commit). — [AgenticCodingHarness/README.md:87-101]
- `state.json` carries statuses, stable ids, requirement ownership, review cycles and artifact paths. `milestones.md` is the compact human view, "checked against that authority on every transition". — [AgenticCodingHarness/README.md:103-111]

**roast-requirements**
- It scans for gaps: ambiguity, contradictions, unstated assumptions, boundaries, failure behaviour, edge cases, integrations, missing acceptance criteria, complexity, security, performance. — [AgenticCodingHarness/skills/roast-requirements/SKILL.md:20-34]
- It asks "only questions whose answers could materially affect the implementation". It repeats until "No unresolved question is likely to materially change the implementation", then needs explicit human agreement before writing the file. — [roast-requirements/SKILL.md:36-64]
- Gate: implementation must not start while `Open Questions != None`. — [roast-requirements/SKILL.md:79-89]

**architect**
- New projects only: "If the repository already has substantial source code, say so and stop". — [AgenticCodingHarness/skills/architect/SKILL.md:13-21]
- It gates on agreed requirements. — [architect/SKILL.md:23-37]
- Output: components C1, C2, … with single responsibilities, boundaries, data shapes, technology choices with rejected alternatives, risks, and a Mermaid diagram. — [architect/SKILL.md:41-60]

**implement (the main loop)**
- Entry check: if the session already drove a milestone to DONE, it stops and tells the human to `/clear` (the "one session per milestone" rule). — [AgenticCodingHarness/skills/implement/SKILL.md:19-27]
- Gates: requirements must exist with `Open Questions` None. architecture.md, if present, must be `AGREED`. state.json is the authority. — [implement/SKILL.md:29-62]
- Planning: if milestones.md is missing, it invokes the orchestrator to generate milestones and then validates them with `scripts/check-state.py`. — [implement/SKILL.md:64-78]
- LOOP: TODO or IN_PROGRESS goes to an orchestrator IMPLEMENTATION phase, which returns REVIEW, SPLIT, CONTINUE or BLOCKED. CONTINUE is capped at 4 continuations per phase. — [implement/SKILL.md:103-120]
- Measured cost: "The cap was 3 while a phase ran until its context felt full — in practice 145k-210k tokens. The orchestrator now hands off at 20 turns." — [implement/SKILL.md:122-127]
- Interruption rule: a response missing its terminal field is `INTERRUPTED`. The harness never infers PASS from it. — [implement/SKILL.md:83-88, 147-161]
- Review: at REVIEW, the skill (not the orchestrator) invokes a FRESH reviewer with a report path `.harness/reviews/M<n>-cycle<c>.md`. If Review Cycles is already 2 with a BLOCKER or IMPORTANT finding open, it escalates (sets BLOCKED) instead of reviewing again. — [implement/SKILL.md:129-145]
- Completion gate, applied mechanically by the skill: every acceptance criterion has a PASS row in the reviewer's table, and no BLOCKER or IMPORTANT finding remains. Otherwise the verdict is treated as CHANGES REQUIRED. — [implement/SKILL.md:197-204]
- On CHANGES REQUIRED: if the scope is RECORD_ONLY, it applies state corrections and checks them with `check-state.py --record-only`. If SUBSTANTIVE, it invokes a fresh orchestrator for ONE fix cycle, passing the report PATH, not the body. — [implement/SKILL.md:227-262]
- Finalising: run as-built (if an architecture exists), set DONE, then `git add .harness && git commit -m "M<n> DONE…"`. No push, merge, branch deletion or squash. Then stop and tell the human to `/clear`. — [implement/SKILL.md:356-398]
- Reviewer inputs are only requirements, the milestone and its acceptance criteria, the diff, relevant surrounding code and validation results. It never gets implementation discussion. — [implement/SKILL.md:278-291]
- Reviewer tier: the review floor is sonnet. Cheap or Mid diffs get a sonnet review. A diff with Opus-routed, architecture, security or concurrency work gets an opus review. — [implement/SKILL.md:292-309]
- A second review reads the correction diff `git diff <Pre-correction> HEAD` but grades every acceptance criterion again. It widens back to the whole milestone if a correction touched a file no finding named. — [implement/SKILL.md:311-354]

**Orchestrator: what it does**
- Frontmatter: `model: opus`, `maxTurns: 30`. — [AgenticCodingHarness/agents/orchestrator.md:3-4]
- Core invariant: "never trust an agent's assertion that work is complete". — [orchestrator.md:14-16]
- One phase per invocation: generate milestones, implementation phase, one fix cycle, or escalation. It reads only the reference file its phase names. — [orchestrator.md:19-65]
- Implementation phase steps: read planning.md, check state size, read requirements, inspect repo, check size and shape (split if needed), open the milestone branch and record Baseline, break the work into tasks, route each by tier, have each validated independently, commit each accepted task, set REVIEW. — [orchestrator.md:50-56]
- Size and shape check:
  - 1–5 acceptance criteria: run it. 6–7: run it with a note. 8 or more: split.
  - Shape: at least one criterion must use a real entry point (CLI, HTTP or public API).
  - Six named complexity signals (more than 3 subsystems, concurrency/lifecycle, implementation plus live proof, more than 8 production files, more than 6 worker tasks, multiple outcomes). One signal means a seam check; two mean a split.
  — [orchestrator.md:125-172]
- Task packets are written once to `.harness/tasks/<milestone>-<task>.md` and passed by path to worker, verifier and retries. — [orchestrator.md:213-225]
- Navigation is delegated to the haiku `navigator`, which returns "pointers and verbatim excerpts, never summaries". The orchestrator then reads the cited ranges itself. — [orchestrator.md:227-260]

**Orchestrator: tier routing**
- Four questions decide the tier: clearly specified / bounded / low risk / easily verified. — [orchestrator.md:262-281]
- Cheap = haiku, when all four hold. Mid = sonnet, for ordinary implementation. Top = opus, for architecture, security, concurrency, cross-cutting, ambiguous or no-test-oracle work. — [orchestrator.md:282-292]
- A machine-readable routing record (`tier`, `model`, `reason_code`, `detail`) is required. — [orchestrator.md:282-292]
- Normally-Cheap work: tests written from stated assertions, docs, renames, fixtures, repetitive edits, small isolated functions. — [orchestrator.md:294-310]

**Orchestrator: retries and verification**
- Retry ladder: attempts 1–2 Cheap (haiku), attempt 3 Mid (sonnet), attempt 4 Top (opus), then human. Each attempt is a NEW invocation carrying a cumulative "Previous Attempt" block. It stops climbing early when two failures share an ambiguity cause. — [orchestrator.md:393-441]
- Escalation is "a model override on the same worker agent". — [orchestrator.md:436-441]
- Verification: the orchestrator does not re-run tests itself. A haiku `verifier` re-runs the packet's Tests command and reports command, exit status, output, files changed against "Files Allowed To Change", and whether tests were weakened. — [orchestrator.md:464-480]
- The orchestrator judges that evidence: the command matches the packet, the exit status agrees with the result, no out-of-scope files, `Tests Weakened` is NO. Judging "never moves to a cheaper agent". — [orchestrator.md:482-491]
- Dispatch mechanics depend on Claude Code features: `Agent` returns an agentId, results are collected with `TaskOutput(block: true, timeout: 600000)`, and every subagent is named with the plugin prefix. — [orchestrator.md:366-391]

**Worker and reviewer contracts**
- Worker: `model: haiku`, `maxTurns: 40`, tools Read/Write/Edit/Bash/Grep/Glob. — [AgenticCodingHarness/agents/worker.md frontmatter]
- Task packet fields: Goal, Relevant Requirements, Acceptance Criteria, Relevant Files, Files Allowed To Change, Constraints (follow patterns, no unrelated changes, no new dependencies, don't weaken tests), Tests, Return, Previous Attempt(s), Escalated. — [agents/worker.md:18-58]
- Worker return contract: Summary, Files Changed, Tests Run, Validation Artifact, Result PASS|FAIL|BLOCKED|CONTINUE, Current Commit, Handoff Artifact, Completed/Remaining Work, Unresolved Issues. — [agents/worker.md:145-182]
- Reviewer: `model: sonnet`, `maxTurns: 50`. — [agents/reviewer.md frontmatter]
- It must NOT be passed chat history, rationale, previous reviewer opinions, worker chain-of-thought or orchestrator justification. — [agents/reviewer.md:54-63]
- It re-runs the milestone acceptance command once and saves output to `.harness/evidence/<milestone>-review.log`. — [agents/reviewer.md:72-92]
- "Read the diff and the code it touches in full. Never sample them." — [agents/reviewer.md:93-100]
- It works through an 11-item checklist and a per-criterion table (Implementation Evidence / Test Evidence / PASS|FAIL). Missing test evidence means FAIL. — [agents/reviewer.md:101-166]
- Findings use BLOCKER/IMPORTANT/OPTIONAL with Problem / Evidence / Why it matters / Suggested correction. — [agents/reviewer.md:168-192]

**Fix cycle**
- Records `Pre-correction: <sha>`, routes each finding as a correction task by the same tier rules, commits, validates, records the files changed, increments Review Cycles, and returns at REVIEW. It never returns DONE. — [AgenticCodingHarness/agents/references/fix-cycle.md:7-60]

**Planning rules**
- Milestones are "thin vertical slices"; the first is a walking skeleton. Each needs at least one acceptance criterion through a real entry point. — [agents/references/planning.md:52-60]
- Target size is 3–5 criteria; past 7 it becomes two milestones. — [agents/references/planning.md:116-130]
- Each requirement id maps to one owning milestone. Criteria get stable `<milestone>-AC<n>` ids, validated by `check-state.py`. — [agents/references/planning.md:32-50]

**Deterministic scripts**
- `scripts/check-state.py` (252 lines), `guard-bash.py` (125), `migrate-state.py` (172), `requirements_ids.py` (27). — [/Users/ryankenny/Tools/AgenticCodingHarness/scripts/, wc -l]

**Prompt sizes (AgenticCodingHarness, bytes, then ~tokens at chars/4)**

| File | Bytes | ~Tokens |
| --- | --- | --- |
| agents/orchestrator.md | 37,009 | 9.3K |
| skills/implement/SKILL.md | 26,986 | 6.7K |
| skills/scope-mvp/SKILL.md | 16,208 | 4.1K |
| agents/reviewer.md | 10,148 | 2.5K |
| agents/verifier.md | 8,369 | 2.1K |
| agents/worker.md | 7,404 | 1.9K |
| agents/as-built.md | 6,938 | 1.7K |
| skills/implement/references/milestones-template.md | 6,915 | 1.7K |
| agents/references/planning.md | 6,825 | 1.7K |
| agents/references/fix-cycle.md | 6,392 | 1.6K |
| skills/architect/SKILL.md | 5,589 | 1.4K |
| agents/navigator.md | 3,705 | 0.9K |
| skills/roast-requirements/SKILL.md | 2,970 | 0.75K |

Total of all agents, skills and references: 154,174 bytes. — [wc -c in /Users/ryankenny/Tools/AgenticCodingHarness]

**The mechanical variant**
- "Python commands validate state transitions, evidence, task acceptance, and persisted retry budgets. 'Mechanical' describes those command-level checks, not a model-free runner." — [/Users/ryankenny/Tools/MechanicalCodingHarness/README.md:3-6]
- Flow: plan-milestones and `harnessctl init-plan`, then a fresh Sonnet controller, then `execution-status`, then `next-action`. The controller proposes 1–6 scoped tasks, which `register-plan` validates. Each worker dispatch is authorised by a permit and recorded with ledger-backed validation. A separate verifier follows, then `accept-task` (hash, snapshot and scope check, then commit), then `enter-review` (frozen range), a fresh reviewer, `register-correction-plan`, and `phase-close`. — [MechanicalCodingHarness/README.md:17-82]
- "a fresh context does not reset budgets". Advisor calls are capped at two per milestone. — [MechanicalCodingHarness/README.md:84-88]
- Its agent prompts are tiny:

| File | Bytes |
| --- | --- |
| mechanical-worker.md | 1,738 |
| mechanical-reviewer.md | 1,962 |
| mechanical-verifier.md | 1,507 |
| milestone-planner.md | 1,266 |
| implement SKILL | 1,134 |
| mechanical-controller.md | 7,828 |

The Python behind them is about 3,548 lines (`scripts/harnessctl.py`, `harnesslib/*.py`, `code-nav.py`). — [MechanicalCodingHarness wc -c / wc -l]
- Mechanical worker prompt: "begin with `task-packet`. Its paths are a hard scope boundary". It runs tests through `harnessctl.py validation-run --purpose worker`. "At tool turn 26, stop adding scope… At tool turn 29, create the truthful result". It returns exactly `WORKER_RESULT: <path>` / `Result: PASS|FAIL|BLOCKED`. — [MechanicalCodingHarness/agents/mechanical-worker.md:10-41]
- Mechanical reviewer: `review-packet` with immutable base/head, a strict JSON result, and turn-budget checkpoints at 34 and 38. — [MechanicalCodingHarness/agents/mechanical-reviewer.md:10-41]

**Worked example: `/Users/ryankenny/Projects/CodingHarnessv2/.harness/`**
- It contains architecture.md, archive/, as-built/ (45 files, M1…M24), evidence/ (729 entries, including `implement-loop/` driver logs), milestones.md, plans/, requirements.md, research/, results/, reviews/ (15 reports), state.json, tasks/ (235 packets) and validation-ledger.json. — [ls of .harness]
- File sizes: requirements.md 80,714 B (~20K tokens); architecture.md 40,286 B (~10K); milestones.md 62,850 B (~16K); state.json 773,797 B (~190K tokens); validation-ledger.json 382,740 B. — [wc -c in .harness]
- `validation-ledger.json` and `results/` come from the Mechanical harness, whose `scripts/harnesslib/ledger.py` writes it. — [grep for "validation-ledger" in /Users/ryankenny/Tools/MechanicalCodingHarness]
- Ledger entries key a command plus HEAD plus an environment fingerprint, e.g. `bun test src/http src/ollama && bun run typecheck`. — [.harness/validation-ledger.json, first entry]
- An implement-loop log shows a milestone run as a detached Claude session the human attaches to: "[1] M22 (TODO) started -- watch it: claude attach c874aab1" / "is waiting for you (permission prompt)". — [.harness/evidence/implement-loop/loop-20261004T203249Z-41712.log:1-2]
- state.json milestone record fields: id, title, outcome, architecture, requirements, status, review_cycles, review_override, baseline{commit,branch}, as_built, criteria[{id,text,status,evidence[]}], tasks, reviews, findings, validation, follow_ups, split_from, complexity_signals, split_reason, split, blocked. — [.harness/state.json, milestone M1 and last milestone keys]
- Review cycles across 48 milestones: 38 needed 0 fix cycles, 8 needed 1, 1 needed 3, 1 needed 5. Human overrides of the 2-cycle cap were recorded for M1 and M10c3. M1's override: "Human authorised a third fix cycle beyond the 2-cycle cap (cycle 5)…". — [.harness/state.json milestones.*.review_cycles / review_override]
- Tier usage across task routing records: Cheap 175, Mid 285, Top 69 occurrences of `"tier"` in state.json. Per-task routing objects: Cheap 75, Mid 111, Top 25. — [.harness/state.json, grep/python count]
- M1 acceptance evidence mixes automated and owner checks, e.g. "HUMAN CHECK 2026-09-25 … Expo Go … showed 'Unmatched Route'… FAIL" followed by a cycle-2 fix commit and a re-test. — [.harness/state.json M1-AC1 evidence]
- Owner sign-off: the user's memory records that the "owner can close a milestone on their word; record it honestly". M33 is recorded as DONE "on owner sign-off". — [/Users/ryankenny/.claude/projects/-Users-ryankenny-Projects-CodingHarnessv2/memory/MEMORY.md]

### Inferences
- The plugin's trust model (independent re-run of tests, a scope check against allowed files, fresh-context review over the diff, per-criterion evidence tables, capped fix cycles, human escalation) can be written in code. Its routing and judging steps cannot be copied over unchanged: they assume a top-tier model that judges.
- The orchestrator's measured 145K–210K-token phases, and a state.json of about 190K tokens, cannot work at a 32–64K window. A local version needs code-owned state with tiny per-step views, as the Mechanical harness already started doing.
- The Mechanical harness is the closer template for a local-model harness. Its thin prompts (about 400–500 tokens each), Python-validated transitions, turn checkpoints ("at tool turn 26… 29"), exact two-line return contracts and ledger-backed validation are what small models need.
- Its tier ladder (haiku → sonnet → opus) has no direct local equivalent on one 64 GB machine. The routes would have to become "same model, more attempts / different prompt / thinking on", or "stop and ask the owner".

### Gaps
- I could not confirm from files which plugin copy (Agentic or Mechanical) built each CodingHarnessv2 milestone. The `validation-ledger.json`/`results/` output implies the Mechanical variant was used for later milestones; the agent list in this session implies the Agentic variant is currently loaded.
- The token estimates are character-based. No tokenizer was run.
- I did not read the full verifier.md, as-built.md or scope-mvp SKILL.md. They are summarised from frontmatter and headings only.

## Q2. What did /Users/ryankenny/Projects/OpenCodeOpenWeightHarness try, with which models and tiers, what is the :11435 proxy, what worked or failed, and is it abandoned?

### Takeaway
OpenWeightHarness was a large, highly governed attempt (978 commits, 2026-08-22 → 2026-09-24) to build a local multi-model software-engineering platform around a pinned OpenCode 1.18.21. It delivered:
- an M0 compatibility, sandbox and eval spike;
- a phone reasoning API (P1);
- most of P2: role exams, bindings, `/think`, `/investigate`, architect and reviewer commands.

It never got to autonomous `/code` or `/build`. Most of its effort went into measuring models and producing evidence. The :11435 port is its own "recovery proxy". The proxy lifts tool calls that models left as plain text into real `tool_calls`. With it in place, qwen3.8:27b went from 0% to 100% on all four small coding exam families.

The project is paused, not formally abandoned. P2-M14c was "paused by human" on 2026-09-24 pending a retrieval options study and a requirements change. The CodingHarnessv2 phone app then replaced its phone surface.

### Cited Findings

**Vision and scope**
- The vision is a "private, local-first, multi-model software-engineering platform built around a **pinned OpenCode stable 1.x release**". It should support strong models for requirements, architecture, debugging and review; "economical coding models for bounded implementation tasks"; parallel workers; sandboxed execution; and durable task state. — [/Users/ryankenny/Projects/OpenCodeOpenWeightHarness/OPENWEIGHTHARNESS_REQUIREMENTS_REVISED.md:7-30]
- OpenCode is meant to provide the agent runtime: sessions, TUI/CLI, custom agents, tools, permissions, LSP, MCP, ACP, diffs, undo, session events. The harness "must build only the capabilities OpenCode does not sufficiently provide". — [REQUIREMENTS_REVISED.md:57-80]
- Logical roles: requirements-roast, milestone-planner, architect, reasoner, coder.high, coder.standard, coder.fast, integrator, reviewer. "Agents must reference logical profiles, not physical model names." Example: `coder.standard` with `tool_use: required`, `structured_output: required`, `context_min: 32768`. — [REQUIREMENTS_REVISED.md:301-350]
- The "Initial baseline candidate" for coder was qwen3-coder:30b. "Do not assume that model parameter count predicts the correct role." — [REQUIREMENTS_REVISED.md:1450-1478]
- User modes: `/think`, `/investigate`, `/code` ("direct bounded implementation" in an isolated workspace with a sandbox, tests, diff and audit trail) and `/build`. `/build` was the full requirements-triage → roast → contract → approval → milestone planner → task DAG → workers → integration → completion oracle → independent review flow. — [REQUIREMENTS_REVISED.md:1024-1118]
- It planned custom OpenCode tools (`submit_requirements_contract`, `submit_milestone_plan`, `submit_task_plan`, `repo_context`, `sandbox_exec`, `request_scope_expansion`), a Task DAG, git worktree isolation and a model resource manager. — [REQUIREMENTS_REVISED.md:1186-1259, 1361, 1480-1540]
- The vision document is 74,781 bytes. — [wc -c]

**What was actually delivered**
- Delivered: "M0 — compatibility, security, and evaluation spike" (pinned OpenCode adapter, Lima-backed sandbox broker, network and host-execution boundaries, telemetry, manifests, eval corpus) and "P1 — phone reasoning surface". — [OpenCodeOpenWeightHarness/README.md:14-25]
- Architecture: phone → Tailscale Serve → Harness API (bearer auth) → sessions/queue → profile resolver → Ollama on 127.0.0.1:11434. Separately, the developer drives the OpenCode adapter and a sandbox broker into a Lima VM with no network, followed by an outcome-based grader. — [README.md:49-85]
- OpenCode configuration (`opencode.json`):
  - provider `@ai-sdk/openai-compatible` with baseURL `http://127.0.0.1:11435/v1`;
  - models llama3.2:3b, qwen3-coder:30b, devstral:24b, qwen3.6:27b, qwen3.8:27b, nemotron3:33b;
  - tools default-deny except read/grep/glob/todowrite/edit/write;
  - `bash: deny`, `webfetch: deny`;
  - agent `harness-coder`: "default-deny tools, no host-execution path".
  — [/Users/ryankenny/Projects/OpenCodeOpenWeightHarness/opencode.json:1-54]
- The coding agent therefore could not run bash or tests itself. Execution went through the sandbox broker or grader. — [opencode.json:28-32, 47-51; README.md:82-85]

**The :11435 proxy**
- "`ollama-proxy.ts` recovers tool calls that a serving path left in the assistant message body as plain text instead of lifting into `tool_calls` (P2-M7bb-T9)". `recovery-proxy-service.ts` wires it in front of OpenCode on fixed port 11435, Ollama's port plus one. It sets no `num_ctx`. It is loopback-only. — [harness/telemetry/inference/recovery-proxy-service.ts:5-41, 48-55]
- `opencode.json` "now hard-requires the recovery proxy (127.0.0.1:11435) for ALL inference… only the new sweep driver starts it… will get connection-refused rather than falling back". This was raised 2026-09-10. — [.harness/state.json:9309]
- CodingHarnessv2 later found OpenCode's config "points at a proxy on :11435 that is not running". — [/Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md:764-766]

**Model research and bindings**
- Model research tagged claims as METADATA, MEASURED or HYPOTHESIS. "external material generates hypotheses only". — [docs/research/model-capability-research.md:10-24]
- Installed models (local metadata):

| Model | Type | Active params | Context | Notes |
| --- | --- | --- | --- | --- |
| nemotron3:33b | MoE | ~3B | 131K | |
| qwen3-coder:30b | MoE | ~3.3B | 262K | non-thinking |
| qwen3.6:27b | dense | — | 262K | thinking |
| qwen3.8:27b | dense | — | 262K | thinking; reportedly "defaults to wildly overthinking" (HYPOTHESIS) |
| devstral:24b | dense | — | 131K | identified as Devstral Small 2505 |

  — [docs/research/model-capability-research.md:31-73]
- Finding F1: ranking by total parameters is inverted by MoE. — [model-capability-research.md:76-90]
- Role-exam bindings (2026-09-11):
  - architect → qwen3-coder:30b: 20/20 on the planning exam, tie with qwen3.8:27b broken on speed, 1.9 s vs 10.0 s.
  - investigator → qwen3.8:27b: 10/16 against qwen3-coder 8, nemotron 6, devstral 4, qwen3.6 4. Flagged as a 2-point margin on a 4-item exam with `tool_use` unverified.
  - reviewer → qwen3-coder:30b: 20/20, tie with nemotron broken on speed.
  — [.harness/evidence/P2-M7c-T7-bindings.md]
- The later checked-in bindings are architect=qwen3.8:27b, investigator=qwen3.8:27b, reviewer=nemotron3:33b, all with `structured_output` (and mostly `tool_use`) listed as `unverified_requirements`. — [config/role-model-bindings.json]
- A recorded accepted risk: nemotron3:33b as reviewer "completed 3 of 69 edit/write tool-call attempts", a "model-side tool-call deficiency concentrated in producing a usable file path". — [config/accepted-binding-risks.json]

**Coding exam results**
- Pre-fix control run (`P2-M7bb-run`):

| Model | add-test | fix | multifile | validate |
| --- | --- | --- | --- | --- |
| qwen3-coder:30b | 91.67 | 91.67 | 8.33 | 66.67 |
| qwen3.6:27b | 91.67 | 100 | 100 | 100 |
| qwen3.8:27b | 0 | 0 | 0 | 0 |
| devstral:24b | 0 | 0 | 0 | 0 |
| nemotron3:33b | 0 | 0 | 0 | 0 |

  — [.harness/evidence/P2-M7bb-run/coding-*-*.md]
- Rerun after the recovery proxy (`P2-M7bb-rerun`):

| Model | add-test | fix | multifile | validate |
| --- | --- | --- | --- | --- |
| qwen3.8:27b | 100 | 100 | 100 | 100 |
| qwen3.6:27b | 91.67 | 100 | 91.67 | 100 |
| qwen3-coder:30b | 100 | 91.67 | 16.67 | 83.33 |
| devstral:24b | 0 | 0 | 0 | 0 |
| nemotron3:33b | 0 | 16.66 | 0 | 8.33 |

  — [.harness/evidence/P2-M7bb-rerun/coding-*-*.md]
- The exams are small. Each family has 4 items worth 25 points each. Fixtures are "16 small, purpose-built fixture repositories". — [P2-M7bb-run/*.md item tables; README.md:129]
- nemotron path-corruption analysis: the verdict was "`MODEL_SIDE`. Confidence: high." qwen3-coder:30b as control had 198 errors in 632 filePath-bearing calls (31.3%). — [.harness/evidence/P2-M7bb-T20-origination-verdict.md:1-40, 694]
- The path-entropy ablation verdict was "INCONCLUSIVE". In it, nemotron's coding-fix produced no score (all four items timed out) and multifile scored 0/100. — [.harness/evidence/P2-M7g-path-entropy-ablation-verdict.md:113-139, 229]

**OpenCode capability verdicts (pinned 1.18.21)**

| Capability | Verdict | Detail |
| --- | --- | --- |
| server_api | pass | |
| event_stream (SSE) | pass | |
| diffs | pass | |
| tools | conditional | only on `/experimental/*`; execution not exercised |
| permissions | conditional | no ask/reply cycle raised |
| lsp | conditional | no language server started |
| acp | conditional | CLI stdio only |
| mcp | conditional | tool never appeared in the listing |

— [docs/architecture/opencode-capability-report.md:167-178]

**Process cost and current status**
- Scale: 978 commits. milestones.md is 307,779 B, state.json 2,025,700 B, requirements.md 79,091 B. — [git log | wc -l; wc -c .harness/*]
- Many milestones were split or blocked, including the human phone gate "P2-M12 — HUMAN GATE… Status: BLOCKED". — [.harness/milestones.md:3435-3437]
- Long chains of re-sits and verdict artifacts appear for exam measurement (P2-M7a … P2-M7i). — [.harness/milestones.md:120-1454]
- P2-M14c status: "IN_PROGRESS". The /think prompt, "sized… to the model's **whole context window**", returned "zero content tokens" on every leg: "a context-window-sized prompt is not something this Studio can generate against." — [.harness/milestones.md:4604-4625]
- "**PAUSED — Human, 2026-09-24.**" The word-search baseline "barely narrows (494 matching files…)". The study recommended "BM25-ranked excerpts, skip-and-continue, cap from a measured prompt-speed run" and needs a requirements change. "No implementation dispatch until requirements are re-agreed." — [.harness/milestones.md:4670-4677]
- Last commits: 2026-09-24, "P2-M14c: paused by human pending retrieval options study and requirements change" and "P2-M14c research: identify Graft as trailhq/Graft…". — [git log, OpenCodeOpenWeightHarness]
- CodingHarnessv2's requirements set "Any change to the OpenWeight harness" and "sending OpenCode coding jobs from the phone" as Non-Goals. — [/Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md:649-655]

### Inferences
- The OpenWeight project shows that, on this Mac, the biggest single reliability lever for local coding agents was the serving path, not the model. Tool calls left in text had to be recovered: qwen3.8:27b went from 0/400 to 400/400 points once the proxy lifted them.
- Among the installed models, qwen3.6:27b and qwen3.8:27b (dense) were the strongest coders on these tiny exams. qwen3-coder:30b (MoE) was strong on single-file tasks but weak on multifile (8–17%). devstral:24b (2505) and nemotron3:33b were unusable.
- The exams are tiny (four families of 4 items each), so these are hints, not rankings.
- Its context lesson — send less, not a whole-window prompt — matches CodingHarnessv2's later num_ctx and BM25 findings.
- The project's heavy governance (evidence-integrity rules, re-sits, verdict documents) burned most of its time on measurement. A new local code mode should reuse its findings (proxy, bindings data, sandbox and permission ideas) rather than its process.
- The project is effectively dormant. Its next step was a human-led re-roast that has not happened, and the phone surface moved to CodingHarnessv2.

### Gaps
- I did not find a measured end-to-end `/code` or `/build` run. The vision's coder roles appear never to have been bound: `role-model-bindings.json` has only architect, investigator and reviewer.
- I did not open the recovery proxy's implementation (`ollama-proxy.ts`) to confirm which text tool-call formats it parses.
- The exact cause of devstral:24b's 0% scores was not traced in the files I read.
- No web check of current OpenCode releases was made. The pinned version is 1.18.21.

## Q3. What CodingHarnessv2 infrastructure could a code mode reuse, and what local-model lessons were already learned on this Mac?

### Takeaway
CodingHarnessv2 is a Bun/TypeScript server talking straight to Ollama, a loopback search service, and an Expo Go phone app over Tailscale Serve. It already has most of the plumbing a code mode needs:
- swap-load with an explicit `num_ctx` so the model never reloads;
- one-at-a-time generations with a seq-numbered SSE log, resume and cancel;
- per-request `think` control with capability detection;
- a bounded tool loop (10 calls per reply);
- JSON-schema `format` steps;
- per-call timing logs;
- LaunchAgents and Tailscale Serve ops.

Its reports already record the key local lessons. Thinking is the dominant cost and must be off or capped per step. Context must be set explicitly and kept stable. Prompts should be small excerpts. Code, not the model, should own the control flow.

### Cited Findings

**Scope decisions**
- Goal: an iOS app in Expo Go that lists, loads and unloads Ollama models and holds streamed multi-turn chats over the tailnet. "The OpenWeight harness… and OpenCode are not in the request path." — [/Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md:3-13]
- The search service is separate and loopback-only "so that OpenCode, which will join the harness later as its coding agent, can share it". It is "designed so OpenCode can later use it (e.g. via an MCP or custom-tool wrapper)". — [.harness/requirements.md:15-18, 175-181]
- Non-Goals include "Chatting through OpenCode, or sending OpenCode coding jobs from the phone", "More than one model resident at once", "any tool use other than web search and page reading", and "Integrating OpenCode with the search service (future work)". — [.harness/requirements.md:645-657]
- Decision: a "New small server talking straight to Ollama… chosen over extending the harness and over routing chats through OpenCode. OpenCode was investigated: it cannot load/unload models, wraps prompts in a coding-agent system prompt with file-editing tools, and exists here only as the harness's pinned 1.18.21 copy whose config points at a proxy on :11435 that is not running." — [.harness/requirements.md:763-766]
- Decision: "OpenCode will join the harness later (human)". — [.harness/requirements.md:782-784]
- Other decisions: one model resident at a time, with load as a swap; 10 tool calls per reply; per-step time limits. — [.harness/requirements.md:759, 785-788]

**Ollama client**
- Request types include `format` (JSON schema or "json"), `options.num_ctx`, top-level `think`, and `keep_alive`. — [server/src/ollama/client.ts:53-77]
- Load and unload are done by `generate` with keep_alive -1 or 0, and load accepts an options/num_ctx override. — [client.ts:176-210]
- Thinking support is detected from `/api/show` capabilities and cached per model. An explicit `think` value is always sent; otherwise `think:true` is sent only if the model supports it. — [client.ts:144-147, 233-290]

**Model manager**
- Swap-load and unload run as background operations tracked in `state().operation`, with a busy-confirmation rule. — [server/src/models/manager.ts:1-7]
- "FR41: loading this model sends the research num_ctx so the first research call keeps the runner". — [manager.ts:167, 296]
- `supportsTools(name)`. — [manager.ts:184]

**Generation manager**
- "Admits one generation at a time… appends each event to a seq-numbered log… HTTP responses… are only subscribers: a subscriber going away never stops or wedges the generation". — [server/src/generations/manager.ts:1-10]
- Event types: thinking, content, done, error, step, sources. — [manager.ts:30-35]
- `MAX_TOOL_CALLS = 10`; logs are retained for 10 minutes for resume. — [manager.ts:62, 75]
- The tool loop offers tools while under the cap and feeds `role: "tool"` results back. — [manager.ts:264-360]
- `getEventLog(genId, fromSeq)` handles resume; `cancelGeneration` and `cancelActive` handle cancellation. — [manager.ts:470-503]

**HTTP routes**
- `/v1/state`, `/v1/models/load`, `/v1/models/unload`, `/v1/chat`, `/v1/generations/{id}/events`, `/v1/generations/{id}/cancel`, `/v1/icon`. — [server/src/http/server.ts:453-675]

**Deep research pipeline**
- It is "A fixed, server-owned sequence - not a model tool loop": brief → plan → breadth-first research with parallel prefetch → write. — [server/src/generations/research.ts:1-34]
- "Every model step is a narrow chat request with a JSON schema `format`, the same explicit `options.num_ctx`, `keep_alive: -1` and no tools. Only the answer content is parsed, never the thinking." — [research.ts:1-34]
- Note steps get "only an excerpt - title, first paragraph, top BM25 passages". — [research.ts:1-34]
- Defaults: `numCtx: 32768`, `routineNumPredict: 200`, `budgetMs: 480_000`. — [research.ts:103-108]
- Settings include retries for malformed or empty replies, `notesCapChars`, and a write reserve fraction. — [research.ts:56-80]
- Thinking guard: if the plan produces no answer content in time, it is cancelled and re-issued once with `think:false`. — [research.ts:85, 573]
- Structured per-call logs: `deep_research_model_call`, `deep_research_page_skipped`, `deep_research_note_dropped`, `deep_research_run_end` (with elapsed_ms), and a flag when "a `think: false` request still got `message.thinking` text back". — [research.ts:157-209]

**Ops**
- LaunchAgent plists for server, search and bundle host, plus install and proof scripts. — [ops/scripts/com.harness.server.plist, com.harness.search.plist, install-server-agent.sh, e2e-tailnet-proof.sh, restart-proof.sh]
- Tailscale Serve maps tailnet HTTPS :8443 → http://127.0.0.1:7789. Tailnet only, never Funnel, and the script never resets other mappings. — [ops/scripts/configure-tailscale-serve.sh:1-16]

**Lessons in the reports**
- "The run failed because of the model's hidden 'thinking', not because of the web." With `think: true` and no output cap on every step, "a 40–100 s tool decision works out to roughly 1,800–4,500 generated tokens" at about 45 tok/s. — [reports/Fast local deep research redesign.md:1-3]
- "Two tiny prompts took 114 seconds". The M16 run had 2,352 eval tokens at 35.4 tok/s over 1,433 s. — [Fast local deep research redesign.md:5-11]
- Ranked fixes:
  - Rank 0: log `load_duration`, prompt and eval counts and thinking length, and warm with the same num_ctx.
  - Rank 1: `think:false` plus a `num_predict` cap on routine steps, taking calls from 40–100 s to about 5–15 s (estimated).
  - Rank 2: a wall-clock cap, with thinking only on plan and write.
  - Rank 3: BM25 excerpts of 2–3K tokens.
  - Rank 6: a stable prompt prefix.
  - Rank 8: the MLX tag gives "About 2× decode" but "`format` silently ignored on MLX in 0.32".
  — [Fast local deep research redesign.md:15-27]
- "Ollama rebuilds the runner whenever the context size changes". — [Fast local deep research redesign.md:33]
- Use top-level `think:false` on `/api/chat`, never `options.think` or `/api/generate` (ollama#14793). — [Fast local deep research redesign.md:37-39]
- "Ollama has no thinking budget". — [Fast local deep research redesign.md:43]
- The page note call previously got up to 40,000 characters (~10K tokens). — [Fast local deep research redesign.md:47]
- The empty phone bubble was a lost stream. The fix is a 15 s SSE comment heartbeat, inside Bun's 255 s idleTimeout. — [Fast local deep research redesign.md:55-57]
- "The pipeline's shape was right, a fixed, code-owned sequence of small schema-constrained calls… What broke was one default… live probes must record latency next to correctness." — [Fast local deep research redesign.md:71]
- "code owns the control flow and the model makes only small, schema-constrained decisions". "The model's interface should be JSON decisions, not Ollama's `tools` field". It cites ollama#14601 (Qwen3 tool definitions rendered as Go structs) and ollama#10976 (thinking plus tools giving empty output or unclosed `<think>`). — [reports/Local LLM deep research techniques.md:3, 11]
- "Ollama defaults to a 4096-token context and silently truncates… send `options.num_ctx` on every request". Focused ~300-token prompts beat ~113K-token prompts (Chroma context-rot). — [Local LLM deep research techniques.md:26]
- "Use one model for every role… Swapping models on a Mac means reloading 12–60 GB of weights". — [Local LLM deep research techniques.md:32]
- Answer evaluation should run "as a separate call" (Jina). — [Local LLM deep research techniques.md:48]
- Outcome: M24 was proven live. The owner's WWII question and four AC29 questions each finished in 197–217 s with 3–5 cited read pages. — [git log d602c6d, CodingHarnessv2]
- The project ran from 2026-09-24 to 2026-10-07 with 450 commits and 45 archived milestones. — [git log; ls .harness/archive]

### Inferences
- A code mode can run inside the existing server as a new generation kind. It would reuse:
  - the generation manager (admit-one, seq log, SSE resume, cancel);
  - the model manager (warm load with the code mode's num_ctx);
  - the Ollama client (`think`, `format`, `num_ctx`, `keep_alive`);
  - the timing-log pattern;
  - Tailscale and LaunchAgent ops.

  The phone app would only need a new step/event view.
- The research.ts pattern transfers directly to a coding loop: server-owned steps, schema-constrained decisions, per-step `think` and `num_predict`, a stable num_ctx, excerpts rather than whole files, a wall-clock budget and salvage on deadline. It is a better base than an open-ended tool loop.
- The current 10-call web-tool loop is the model-driven alternative. For coding it would need much higher caps and a recovery layer for tool calls left in text (see the OpenWeight proxy).
- One-resident-model, plus the 64 GB M1 Max, means one local model for every role. Planner, worker, verifier and reviewer would be the same weights with different prompts and thinking settings, unlike the plugin's haiku/sonnet/opus ladder.
- Current Non-Goals forbid coding jobs from the phone and tool use beyond web search. A code mode needs a requirements change through the roast step.

### Gaps
- I did not read mobile/ source beyond file sizes. Which screens would need changes for a code mode is unverified.
- The search service's HTTP API (search/src) was not inspected in detail.
- No measured prefill speed (tok/s) for a 32–64K coding prompt on this M1 Max is in the files I read. Only decode figures of about 35–45 tok/s are recorded.

## Q4. Which parts of the plugin's flow depend on strong-model abilities and would need redesign for a ~30B local model at 32–64K context?

### Takeaway
The parts that break are:
- the single big orchestrator context that judges everything;
- long natural-language rules (prompts of 7–9K tokens, repeated "never" clauses);
- reading whole state, requirements and diffs;
- semantic review that must "read the diff in full";
- the tier-escalation ladder;
- Claude Code runtime features (subagents, TaskOutput, plugin hooks, permission prompts).

The parts that carry over are those already written as code or contracts:
- task packets with allowed-file scopes;
- independent re-run of tests and the scope check (verifier);
- the per-criterion completion gate;
- capped fix cycles;
- git branch and commit-per-task discipline;
- the Mechanical harness's Python state machine, ledger and turn checkpoints.

### Cited Findings
**What depends on strong models**
- The orchestrator is pinned to `model: opus` and must judge evidence ("Judging that evidence stays with you and never moves to a cheaper agent"). — [AgenticCodingHarness/agents/orchestrator.md:3, 482-491]
- Its contexts reached 145K–210K tokens per phase before the 20-turn handoff rule. — [skills/implement/SKILL.md:122-127]
- The orchestrator decides size and shape splits from six named complexity signals, plus "bounded planning judgment" for reconnaissance. — [orchestrator.md:125-172, 259-260]
- Routing requires judging four properties and naming a structural reason code. — [orchestrator.md:262-292]
- The reviewer floor is sonnet. "Use Opus only when the current diff contains… architecture/security work, or difficult concurrency." — [skills/implement/SKILL.md:298-309]
- The reviewer must "Read the diff and the code it touches in full. Never sample them", and runs an 11-item checklist including security and architectural drift. — [agents/reviewer.md:93-116]
- Ambiguity handling ("stop climbing — more capability does not resolve ambiguity") and blocking before routing ("its criteria contradict each other") are judgment calls. — [orchestrator.md:322-330, 429-433]
- Dispatch uses Claude Code's `Agent` and `TaskOutput` and plugin-prefixed subagent names. — [orchestrator.md:366-391]
- The Mechanical harness additionally needs "Hooks and the live foreground canary must pass preflight". — [MechanicalCodingHarness/README.md:118-127]

**What context the worked example would need**
- requirements.md is about 20K tokens, milestones.md about 16K, architecture.md about 10K and state.json about 190K. — [wc -c, /Users/ryankenny/Projects/CodingHarnessv2/.harness/]
- In the OpenWeight project, the same governance style produced state.json of 2.0 MB and milestones.md of 308 KB. — [wc -c, OpenCodeOpenWeightHarness/.harness/]

**What already exists in a small-model-friendly form**
- Mechanical prompts are about 1.1–2 KB, with exact two-line return contracts and turn checkpoints. — [MechanicalCodingHarness/agents/mechanical-worker.md:10-41; mechanical-reviewer.md:10-41]
- Python owns state transitions, permits, ledger-backed validation and acceptance. — [MechanicalCodingHarness/README.md:3-6, 17-82]
- Fixed role contracts that need no judgment to check: the task packet, the verifier's command/exit status/files-changed/tests-weakened report, and per-criterion PASS/FAIL rows. — [agents/worker.md:18-58; orchestrator.md:464-491; agents/reviewer.md:146-166]

**Local-model evidence on this Mac**
- Coding exams were 4-item families. The best local scores were about 92–100% on single-file tasks, but qwen3-coder:30b scored only 8–17% on multifile. — [OpenCodeOpenWeightHarness/.harness/evidence/P2-M7bb-run and P2-M7bb-rerun]
- Tool calls left as text broke agent loops until the proxy recovered them. — [OpenCodeOpenWeightHarness/harness/telemetry/inference/recovery-proxy-service.ts:5-12]
- Thinking makes every step slow unless it is turned off or capped. Ollama has no numeric thinking budget. — [CodingHarnessv2/reports/Fast local deep research redesign.md:1-3, 37-43]
- Whole-context-window prompts returned "zero content tokens". — [OpenCodeOpenWeightHarness/.harness/milestones.md:4614-4622]
- Focused prompts outperform huge prompts. — [CodingHarnessv2/reports/Local LLM deep research techniques.md:26]

### Inferences
**Redesign needed**
- Replace the LLM orchestrator with code. A deterministic controller (like harnessctl plus research.ts) should own milestone and task state, routing, retries, budgets and gates. The model is called only for narrow, schema-constrained decisions: propose a task list, edit within allowed files, write a test from a stated assertion, grade one criterion against cited evidence.
- Keep each prompt view small, around 2–8K tokens:
  - only the current task packet;
  - excerpts of the relevant files (BM25, grep, LSP-located spans);
  - the failing test output, trimmed;
  - never the whole state.json, requirements or milestones files.
- Review becomes per-criterion and per-file calls, not a single "read the full diff" pass. Code-run checks (tests, typecheck, lint, the allowed-files scope check, a weakened-test diff heuristic) carry most of the weight. The model's review is a supplement with a strict JSON output.
- The tier ladder becomes: retry the same model with the failure output, then retry with thinking on, then stop and ask the owner in plain words. Swapping to a different model costs a 12–60 GB reload and is outside the one-resident rule.
- Requirements roasting and architecture remain human-led, or the owner keeps doing them with Claude. The local model should run against already-agreed, small task packets. Escalation means "ask the owner", matching the plugin's BLOCKED and owner sign-off pattern.

**Carries over unchanged**
- The task packet format.
- Files-allowed scoping.
- Commit per accepted task on a milestone branch, with no push or merge.
- Independent test re-run.
- The per-criterion completion gate.
- The 2-cycle fix cap with human escalation.
- INTERRUPTED handling (missing terminal field means not a pass).
- Evidence logs under `.harness/evidence/`.
- Turn and step budgets with forced truthful results ("at turn 26 stop adding scope; at 29 write the result").

### Gaps
- No experiment on these files measured how a ~30B local model performs as worker, verifier or reviewer inside either plugin variant. The OpenWeight exams tested isolated small edits through OpenCode, not this harness flow.
- Whether OpenCode itself (with bash denied) or a custom server tool loop is the better execution runtime for code mode was not settled in local files. CodingHarnessv2 rejected OpenCode for chat, not for coding.
