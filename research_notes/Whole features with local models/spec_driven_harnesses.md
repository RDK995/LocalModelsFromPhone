# Spec-driven, BDD and test-first methods in LLM coding agents and harnesses

Research date: 2026-10-26. Budget-limited pass (~17 tool calls). Several systems in the brief (SWE-agent internals, OpenAI Codex, Cline, Plandex, Tessl approvals, BMAD details) were only partly covered. Each is listed under Gaps. Claims marked **[unverified]** come from secondary sources or from training knowledge that was not re-fetched in this session.

## 1. For each system: stages, approvals, task sizing and ordering, verification, feature-level test

### Takeaway
Most current "spec-driven" tools follow the same pipeline: requirements, then design or plan, then a task checklist, then implementation task by task. A human approves at each document boundary. Almost none of them has a built-in, executable feature-level acceptance test. Checking the result against the spec is left to the AI's own reading of a checklist, or to the user. Pipelines with real verification (Agentless, the TDD papers, E2EDev) use executable tests, not documents.

### Cited Findings

**GitHub spec-kit**
- Stages: Constitution → Specify → Plan → Tasks → Implement. The constitution is a "memory bank" of "immutable" principles applied to every change. One feature folder (specs/001-…) produced 8 files (spec, plan, tasks, research, data-model, api, component …). The tool creates one branch per spec. — [Böckeler, martinfowler.com, "Understanding SDD: Kiro, spec-kit, and Tessl"](https://martinfowler.com/articles/exploring-gen-ai/sdd-3-tools.html)
- Checklists record clarifications, constitution violations and research. They work as a "definition of done", but the AI interprets them, so compliance is not guaranteed. — [Böckeler](https://martinfowler.com/articles/exploring-gen-ai/sdd-3-tools.html)
- The current README lists `/speckit-constitution`, `/speckit-specify`, `/speckit-plan`, `/speckit-tasks`, `/speckit-implement` and a newer `/speckit-converge`, with the instruction "Repeat implement and converge until convergence reports `Converged`." Human review means running the commands one at a time and reviewing each output before continuing. There is no formal approval gate. — [github/spec-kit README](https://github.com/github/spec-kit)
- **[unverified, training knowledge]** spec-kit's spec-driven.md and default constitution include a "Test-First Imperative": tests are written, approved and confirmed failing before implementation. tasks.md marks tasks that can run in parallel with `[P]` and orders them setup → tests → core → integration → polish. Not re-fetched this session; check against [spec-driven.md](https://github.com/github/spec-kit/blob/main/spec-driven.md).
- One guide notes that spec-kit "deliberately leaves to you" the job of proving the generated code satisfies the spec. — [codemyspec spec-kit guide](https://codemyspec.com/blog/github-spec-kit-guide) (vendor blog)

**AWS Kiro**
- Three artifacts: requirements.md (user stories plus acceptance criteria), or bugfix.md (current, expected and unchanged behaviour); design.md (architecture, sequence diagrams, data flow, error handling, testing strategy); tasks.md (discrete trackable tasks). Feature specs come in Requirements-First and Design-First variants. "Quick Spec" generates all three artifacts "without approval gates", which implies the normal flow has gates. A Markdown Review mode lets you comment on passages and send the comments back to Kiro. — [Kiro docs: Specs](https://kiro.dev/docs/specs/)
- "Run all tasks" builds a dependency graph, groups independent tasks into waves, runs each wave's tasks concurrently, and runs the waves in sequence. — [Kiro docs](https://kiro.dev/docs/specs/)
- Requirements use GIVEN/WHEN/THEN acceptance criteria. Tasks are checklists linked back to requirement numbers. The UI runs tasks one at a time with "View changes" per task. Steering files: product.md, structure.md, tech.md. For a small bug it produced 4 user stories with 16 acceptance criteria ("a sledgehammer to crack a nut"). — [Böckeler](https://martinfowler.com/articles/exploring-gen-ai/sdd-3-tools.html)
- **[unverified]** EARS form ("WHEN <condition> THE SYSTEM SHALL <behaviour>") is cited by reviewers as Kiro's requirements notation. The Kiro specs page fetched today does not mention EARS. — [codemyspec ranking](https://codemyspec.com/blog/best-spec-driven-development-tools)
- Criticisms: lock-in (specs in .kiro/, models through Bedrock) and metered-credit pricing. A Hacker News thread reportedly called the pricing a "wallet-wrecking tragedy". — [codemyspec Spec Kit vs Kiro](https://codemyspec.com/blog/spec-kit-vs-kiro) (secondary, vendor)

**Tessl**
- A CLI that also runs as an MCP server. Specs map 1:1 to code files. Generated code carries the header "GENERATED FROM SPEC - DO NOT EDIT". `@generate` and `@test` tags; `tessl document --code` reverse-engineers a spec from code; `tessl build` generates code. It is the only one of the three tools aiming at "spec-anchored" or "spec-as-source". Regenerating from the same spec gave different code; a more specific spec made results more repeatable. — [Böckeler](https://martinfowler.com/articles/exploring-gen-ai/sdd-3-tools.html)

**Aider architect mode**
- An architect model describes the solution and a separate editor model turns that description into file edits. o1-preview (architect) + o1-mini (editor) scored 85% vs Sonnet alone at 84%. QwQ used alone "was unable to comply with even the simplest editing format". QwQ + Qwen2.5-Coder-32B as editor scored 74%. Pairing QwQ with other editors was the same as or worse than Qwen2.5-Coder-32B alone. — [aider.chat QwQ post, Dec 2024](https://aider.chat/2024/12/03/qwq.html)
- Approval: none built in. It is a two-model edit pipeline, not a task planner.

**Agentless**
- A fixed three-phase pipeline: localise, repair, then validate patches by running reproduction and regression tests. The LLM does not choose actions. It scored 32.00% (96 fixes) on SWE-bench Lite at low cost; v1 of the paper reported 27.33%. — [Agentless, arXiv 2407.01489](https://arxiv.org/html/2407.01489v2)
- Kimi-Dev (open-weight) was trained on the Agentless recipe and reached 60.4% on SWE-bench Verified, the best among workflow approaches. With SFT on 5k trajectories it reached 48.6% pass@1 as an agent. — [arXiv 2509.23045](https://arxiv.org/pdf/2509.23045v3)

**MetaGPT / ChatDev (role-based multi-agent: PM → architect → engineer → QA)**
- Self-reported: MetaGPT 3.9 vs ChatDev 2.1 on SoftwareDev executability. — [MetaGPT paper](https://arxiv.org/pdf/2308.00352)
- An independent evaluation found much lower executability: MetaGPT 0.112, ChatDev 0.368. — [Co-Saving, arXiv 2505.21898](https://arxiv.org/pdf/2505.21898)
- On E2EDev (a BDD benchmark), MetaGPT scored 0.00% requirement accuracy and 0.17% test accuracy with GPT-4o. 44% of its failures were code inconsistency (missing files, syntax errors), and over 43% of those happened when the programmer agent ignored the architect's file structure. 25% were missing requirements. — [E2EDev, arXiv 2510.14509](https://arxiv.org/html/2510.14509)

**gpt-pilot / Pythagora** (see section 5)

**Devin**
- Interactive planning: by default Devin waits 30 seconds for feedback, then carries out its plan. For complex tasks the user can choose "Wait for my approval". — [Devin docs: interactive planning](https://docs.devin.ai/work-with-devin/interactive-planning)

**Claude Code plan mode**
- A read-only phase: Claude reads files and proposes a plan without editing. After approval it runs with full tools. The user can approve, reject with a correction, or ask for refinements. — [claudelog plan mode](https://www.claudelog.com/faqs/what-is-plan-mode/) (third-party)
- No built-in task list or feature test. Verification is whatever the plan says.

**Roo Code orchestrator ("Boomerang")**
- An Orchestrator mode splits work into subtasks. Each subtask runs in its own context and mode (code, architect, debug …) and returns only a concise summary to the parent. — [Roo docs: boomerang tasks](https://docs.roocode.com/features/boomerang-tasks)
- From v3.15.2 the Orchestrator "strictly orchestrates": it no longer reads, writes or runs commands itself. — [Roo 3.15.2 notes](https://docs.roocode.com/update-notes/v3.15.2)
- **[unverified]** A Japanese changelog summary claims Roo Code service ended 2026-05-15. — [issoh.co.jp](https://www.issoh.co.jp/md/tech/6211)

**BMAD method**
- Installs agent personas (Analyst/PM/Architect/Scrum Master `bmad-sm`/Dev `bmad-dev`/QA) as modes, e.g. .bmad-core/ and .roomodes for Roo. **[unverified detail, training knowledge]** The PM writes a PRD and the architect writes an architecture doc. The Scrum Master shards these into "story files" that each carry full context for one dev task, and a human approves each story before the dev agent implements it. — [BMAD Roo guide (mirror, v4.24.1)](https://git.biohazardvfx.com/Nicholai/BMAD-METHOD/src/tag/v4.24.1/docs/agentic-tools/roo-code-guide.md)

**OpenHands**
- A general agent scaffold. Its local-LLM docs warn of "limited functionality" with local models. As of Dec 2025 they recommend Qwen3-Coder-30B-A3B-Instruct and Devstral Small 2 (24B). — [OpenHands local LLM docs](https://docs.openhands.dev/openhands/usage/llms/local-llms.md)

### Inferences
- The tools converge on requirements → design → tasks → implement, with human gates between documents. What sets them apart is how specs persist (spec-first vs spec-anchored) and whether anything executable checks the result. Kiro's "waves" and spec-kit's `[P]` tasks show that ordering is done with a dependency graph, not fixed-size chunks.
- Executable verification is the outlier, not the norm. Agentless (reproduction and regression tests), spec-kit's newer `converge`, and the research pipelines are the exceptions. A harness that already has an executable Gherkin feature test sits closer to the research pipelines than to the commercial SDD tools.

### Gaps
- SWE-agent's stages, OpenAI Codex's planning/approval flow, Cline's Plan/Act mode and Plandex's plan/review sandbox were not fetched. From training knowledge only **[unverified]**: Cline has Plan vs Act modes, and Plandex accumulates changes in a sandbox for review before applying them.
- spec-kit's exact clarify/analyze/checklist outputs and its test-first wording were not confirmed today.
- No source gave task-size rules (for example "one task = N files") for any tool.

## 2. Which have been tried with local / open-weight models, and results

### Takeaway
Open-weight models work best when the harness takes structure away from them: a fixed workflow (Agentless/Kimi-Dev) or a strong editor model (Aider). On end-to-end BDD feature benchmarks, open-weight 7–70B models score below already-low frontier numbers. No commercial SDD tool (spec-kit, Kiro, Tessl, BMAD) publishes results with local models.

### Cited Findings
- Kimi-Dev (open-weight) reached 60.4% on SWE-bench Verified with the Agentless workflow, vs 48.6% as a free-form agent. — [arXiv 2509.23045](https://arxiv.org/pdf/2509.23045v3)
- Devstral Small (24B, runs on a single RTX 4090 or a 32GB Mac) scored 46.8% on SWE-bench Verified under OpenHands. Under the same scaffold it beat DeepSeek-V3-0324 (671B) and Qwen3-235B-A22B. — [OpenHands blog](https://www.openhands.dev/blog/devstral-a-new-state-of-the-art-open-model-for-coding-agents); [Mistral](https://mistral.ai/fr/news/devstral)
- **[unverified]** Qwen3-Coder-480B-A35B is reported at 69.6% on SWE-bench Verified (scaffold unclear). — [ssojet blog](https://ssojet.com/blog/best-local-llms-coding)
- E2EDev evaluated open-weight Qwen2.5-70B and Qwen2.5-7B. Even the best setup (GPT-Engineer + Claude-Haiku 4.5) reached only 53.75% requirement accuracy and 69.41% test accuracy. Most systems scored 30–50%. — [E2EDev](https://arxiv.org/html/2510.14509) (per-model Qwen numbers not extracted; the table was in the unread part of the page)
- Aider: QwQ + Qwen2.5-Coder-32B architect/editor scored 74%. QwQ alone could not follow the edit format. — [aider.chat](https://aider.chat/2024/12/03/qwq.html)
- The TDD-for-code-generation paper validated its findings on Llama 3 as well as GPT-4. — [Mathews & Nagappan, arXiv 2402.13521](https://arxiv.org/abs/2402.13521)
- OpenHands warns of "limited functionality" with local LLMs. — [OpenHands docs](https://docs.openhands.dev/openhands/usage/llms/local-llms.md)

### Inferences
- The pattern across sources: local models gain the most from narrow, scripted steps and a separate formatting or edit role. Free-form multi-role agents (MetaGPT-style) do worst, and the loss of detail across hand-offs is exactly what weaker models handle badly.

### Gaps
- Per-model E2EDev scores for Qwen2.5-7B/70B are not captured (WebFetch offset 100000 not read).
- No published runs of spec-kit, Kiro, BMAD or Roo orchestrator with local models were found.

## 3. Evidence that tests or scenarios written first improve LLM code correctness (and BDD/Gherkin specifically)

### Takeaway
Giving the model tests along with the problem reliably helps on function-level benchmarks. Evidence at repository or feature scale is thin. For Gherkin specifically, the evidence is mixed: LLMs write valid Gherkin, but Gherkin as the prompt did not beat plain language on average in the one comparison found. Gherkin's best-supported role is as the executable acceptance check (E2EDev), not as a prompt format.

### Cited Findings
- "Including test cases leads to higher success in solving programming challenges." The tests were GPT-4 and Llama 3 on MBPP and HumanEval. A Coder agent sees the problem plus tests. A Remediation agent reads failures and gives feedback but writes no code. Prompts stop the model from editing the tests, and held-out tests are used for final checking. — [Mathews & Nagappan, arXiv 2402.13521](https://arxiv.org/abs/2402.13521) (exact pass-rate deltas not extracted)
- WebApp1K / "Tests as Prompt": 1,000 challenges in 20 domains where the tests are both the spec and the check. Instruction following and in-context learning are the key capabilities for TDD success. — [Cui, arXiv 2505.09027](https://arxiv.org/abs/2505.09027v1)
- LLM4TDD: an incremental loop in which the user seeds tests that correct behaviour, evaluated with ChatGPT on LeetCode. — [arXiv 2312.04687](https://arxiv.org/abs/2312.04687v1)
- TDD-Bench Verified (IBM, Dec 2024): 449 real issues. It asks whether LLMs can write fail-to-pass tests before the fix exists, and its Auto-TDD method beat prior work. **[unverified, AlphaXiv]** Correct tests cover more than 0.9 of changed lines; incorrect ones less than 0.6. — [arXiv 2412.02883](https://arxiv.org/pdf/2412.02883); [AlphaXiv](https://www.alphaxiv.org/benchmarks/ibm-research/tdd-bench-verified)
- Agentless uses reproduction tests to choose between candidate patches. — [arXiv 2407.01489](https://arxiv.org/html/2407.01489v2)
- **Gherkin as prompt:** a 2026 repository-level study reportedly found structured specs clearly beat natural-language-only prompts. Gherkin specs averaged about 6.8% *lower* pass rates than natural language, winning in 14 of 30 combinations (about 7.7% average gain when they won). — search excerpt of [Feng et al., arXiv 2605.02455, FSE Companion '26](https://arxiv.org/pdf/2605.02455). **[unverified]** The abstract page confirms the paper's "structured spec-driven engineering" thesis but not these numbers, and does not mention Gherkin.
- **Gherkin as acceptance check:** E2EDev has 46 web projects, 244 requirements and 703 Gherkin scenarios with Python step definitions, run with Behave. Requirement accuracy is mostly 30–50%, and no system exceeds about 54%. — [E2EDev](https://arxiv.org/html/2510.14509)
- LLMs write syntactically valid Gherkin 89–96% of the time, but only 13–59% of steps passed when executed. — [KTH thesis (DiVA)](https://www.diva-portal.org/smash/get/diva2:2013656/FULLTEXT01.pdf) (via search excerpt)
- Zero-shot Gherkin generation was about as good as few-shot across 7 LLMs. — [Fernandes et al., SBES](https://sol.sbc.org.br/index.php/sbes/article/view/36996)
- Earlier BDD work evaluated GPT-3.5/4, Llama-2-13B and PaLM-2 on writing acceptance tests. — [arXiv 2403.14965](https://arxiv.org/pdf/2403.14965)

### Inferences
- The strongest evidence is for tests as a *verifier and feedback signal* (tests the model cannot edit, held-out checks, fail-to-pass). Evidence for tests as a *better prompt* is weaker.
- Gherkin's step-binding layer is a known weak point. Valid scenarios often fail to run, because of step mismatches and runner rejections. That matches this project's history: stuck red gates, mislabelled steps, unpassable frozen step definitions.

### Gaps
- No controlled study found of Gherkin-first vs no-tests for multi-file feature generation by agents.
- No ATDD-specific LLM study found.

## 4. Common failure modes reported by spec-driven practitioners

### Takeaway
The repeated complaints are: too much markdown to review; specs too heavy for small changes; the agent ignoring or misreading specs (including the real code state); specs that are not maintained, so they drift; and non-deterministic generation from the same spec.

### Cited Findings
- **Review fatigue / verbosity:** spec-kit's files were "very verbose and tedious to review". The author would rather review code. — [Böckeler](https://martinfowler.com/articles/exploring-gen-ai/sdd-3-tools.html)
- **Over-long specs for small work:** Kiro turned a small bug into 4 stories and 16 criteria. spec-kit was "overkill" for a 3–5 point feature, and plain AI coding felt "much more in control". — [Böckeler](https://martinfowler.com/articles/exploring-gen-ai/sdd-3-tools.html)
- **Task lists that ignore real code state:** spec-kit's research notes described existing classes, yet the agent treated them as new specs and created duplicates. It also over-applied constitution articles. — [Böckeler](https://martinfowler.com/articles/exploring-gen-ai/sdd-3-tools.html)
- **Spec drift / spec-first only:** branch-per-spec means a spec lives for one change request, so spec-kit is "spec-first only, not spec-anchored over time". — [Böckeler](https://martinfowler.com/articles/exploring-gen-ai/sdd-3-tools.html)
- **Non-determinism:** the same Tessl spec produced different code. — [Böckeler](https://martinfowler.com/articles/exploring-gen-ai/sdd-3-tools.html)
- **False sense of control:** a big context window does not mean the agent uses all of it. — [Böckeler](https://martinfowler.com/articles/exploring-gen-ai/sdd-3-tools.html)
- **Constraint dilution across hand-offs:** detailed constraints fade as requirements pass through several agents. Programmers ignore the architect's file plan (43% of MetaGPT's inconsistency failures). — [E2EDev](https://arxiv.org/html/2510.14509)
- **Process weight:** **[unverified quote]** a Scott Logic review (Nov 2025) reportedly described "a sea of markdown documents, long agent run-times and unexpected friction". The original was not located. — cited in [codemyspec](https://codemyspec.com/blog/best-spec-driven-development-tools)
- Critique of the whole category: many tools "just generate a folder of markdown" and hand it to the same agent that was already guessing. — search excerpt, vendor blog [braingrid](https://www.braingrid.ai/blog/spec-driven-development-tools) (vendor, biased)

### Inferences
- Up-front verbose specs plus human approval at every document makes review the bottleneck. Executable checks (tests, Gherkin) move review from prose to pass/fail. They bring their own failure mode, though: tests or step definitions that cannot be passed.

### Gaps
- No quantitative practitioner survey of SDD failure rates was found.

## 5. gpt-pilot: task-by-task with human review — lessons and why it struggled

### Takeaway
gpt-pilot worked one task at a time: implement, test, review, fix, with a human reviewing each task. Its team learned that the starting description dominates everything after it, that one problem per prompt and small files help, and that humans need each task explained. They over-promised, then removed automated tests and self-review because "the technology just wasn't there yet", and refocused on asking the human targeted questions. They now cap reliable output at about 5k lines of code.

### Cited Findings
- Loop: take a task → implement → test (repeat until tests pass) → review → fix (repeat until approved) → deploy. The developer reviews each task or helps when the tool is stuck. The aim was AI writing about 95% of code and a developer about 5%. — [gpt-pilot README mirror](https://gitee.com/lr998/gpt-pilot)
- Lessons after 6 months (Feb 2024) — [Hacker Noon, Zvonimir Sabljic](https://hackernoon.com/after-6-months-of-working-on-a-codegen-dev-tool-gpt-pilot-this-is-what-i-learned):
  1. The initial description matters more than expected. A vague start misdirects every later step and is hard to fix late, so they added a "Spec Writer" agent to clarify first.
  2. Coding is not linear. Refactoring and revisiting earlier decisions is unsolved; they planned markers to roll back to the decision point that went wrong.
  3. Agents can review each other usefully, even when it is the same model: one high-level task reviewer plus a per-change reviewer before each file write.
  4. LLMs do best on one problem per prompt, so each human input is split into separate pieces.
  5. Verbose logging written into the code helps debugging.
  6. Many small modular files are easier than a few large ones.
  7. Humans can't help fix a 3,000-line codebase unless each task's changes and reasoning are explained.
  8. Humans respond better to targeted questions than open feedback fields.
  9. LLMs struggle to "think outside the box" when retrying. The fix was to list alternative solutions up front, store them, and pull the next one after a failure.
- Pythagora v1 reflection: they had predicted 30k lines of code in 2 days by about May 2024 and missed "by a huge margin". They removed automated tests and self code review ("The technology just wasn't there yet"), shifted to developer experience and more human-in-the-loop questions, and added one-click deploy. Practical scope is about 5k lines; "above the 5k LOC, the experience gets trickier". — [Pythagora v1 reflection, dev.to](https://dev.to/zvone187/pythagorav1-release-reflection-what-we-learned-current-state-next-steps-p4g)

### Inferences
- gpt-pilot's problems were not caused by task-by-task review itself. Its automated testing and self-review were too unreliable with 2023–24 models. Human review per task was kept. Interaction cost was the tension: users should not have to check in every few minutes.

### Gaps
- No quantitative per-task success rates or review-time data were published. The original blog.pythagora.ai posts were not fetched; the Hacker Noon copy was used.
