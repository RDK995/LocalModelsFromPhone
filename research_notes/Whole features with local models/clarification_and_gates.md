# Clarifying-question elicitation by LLM agents, and human approval gate placement for coding agents

Context: one owner approving on an iPhone; local open-weight models (qwen3.8:27b thinking as the question-asker). Research done 2026-10-26. About 18 search/fetch calls; several numbers come from secondary write-ups and are flagged.

## Q1. Does asking clarifying questions improve code outcomes, and by how much? (code-specific studies)

### Takeaway
Yes. On underspecified tasks, asking clearly helps: about +8 to +10 points pass@1 on function-level benchmarks (ClarifyGPT), and up to +74% relative resolve rate on underspecified SWE-bench (Ambig-SWE). Asking does not fully close the gap to a fully specified task. Ambiguity on its own is very damaging: one benchmark reports pass@1 falling from 89% to 9%.

### Cited Findings
- **ClarifyGPT (FSE 2024).** It decides whether a requirement is ambiguous with a *code consistency check*: sample several solutions, run them on generated inputs, and treat disagreement as ambiguity. Only then does it ask targeted questions and refine the requirement. — [arXiv 2310.10996](https://arxiv.org/pdf/2310.10996); [FSE 2024 listing](https://2024.esec-fse.org/details/fse-2024-research-papers/89/ClarifyGPT-A-Framework-for-Enhancing-LLM-based-Code-Generation-via-Requirements-Clar)
- ClarifyGPT with real human participants raised GPT-4 pass@1 on MBPP-sanitized from 70.96% to 80.80%. With simulated users, the average across four benchmarks went from 68.02% to 75.75% (GPT-4) and from 58.55% to 67.22% (ChatGPT). — [ar5iv 2310.10996](https://ar5iv.labs.arxiv.org/html/2310.10996)
- ClarifyGPT argues that GPT-Engineer's fixed, generic question lists were often uninformative. Its own worked example asks a single targeted question ("ascending or descending?"). — [ar5iv 2310.10996](https://ar5iv.labs.arxiv.org/html/2310.10996)
- **HumanEvalComm (FSE 2026 journal-first).** It modifies HumanEval problems to be inconsistent, ambiguous or incomplete. Code LLMs still generated code instead of asking in more than 60% of responses. On the flawed descriptions, Pass@1 dropped 35–52% and test pass rate dropped 17–35%. — [arXiv 2406.00215](https://arxiv.org/pdf/2406.00215); [FSE 2026](https://conf.researchr.org/details/fse-2026/fse-2026-journal-first/21/HumanEvalComm-Benchmarking-the-Communication-Competence-of-Code-Generation-for-LLMs-)
- **ClarifyCoder.** Fine-tuning DeepSeek Coder raised the HumanEvalComm communication rate from 24.12% to 63.61%. The reported good-question rate is about 52%, and it reportedly kept 74.85% pass@1 on plain HumanEval. The last two numbers come via a secondary summary and were not checked against the paper. — [arXiv 2504.16331](https://arxiv.org/pdf/2504.16331); [alphaxiv overview](https://alphaxiv.org/overview/2504.16331v2)
- **Ambig-SWE (ICLR 2026; Vijayvargiya, Zhou, Yerukola, Sap, Neubig, CMU).** This is an underspecified variant of SWE-bench Verified with a simulated user who holds the full issue. It scores three abilities: detecting underspecification, asking targeted questions, and using the answers. Interaction improves resolve rate by up to 74% over the non-interactive "hidden" setting (Wilcoxon p<0.05 for all models). — [arXiv 2502.13069 v2 html](https://arxiv.org/html/2502.13069v2); [ICLR 2026 poster](https://iclr.cc/virtual/2026/poster/10009007)
- In Ambig-SWE, interaction recovered about 80% of full-spec performance for Claude Sonnet 3.5 and Haiku 3.5, 61% for Sonnet 4, 59% for Deepseek-v2 and 54% for Llama 3.1 70B. The interaction-vs-full gap stayed significant for every model. — [arXiv 2502.13069 v2](https://arxiv.org/html/2502.13069v2)
- **ClarEval (arXiv 2603.00187, Feb 2026).** It injects three kinds of ambiguity (missing goals, missing premises, ambiguous terminology). Its metrics are Average Turns to Clarify (ATC) and Key Question Coverage (KQC), across 11 agents. The abstract says strong coders such as "GPT-5-Coder" lack strategic communication. A search snippet says GPT-4o drops from 89.02% pass@1 on clarified tasks to 8.94% under ambiguity. That number is from the snippet only; I could not read the PDF body. — [arXiv 2603.00187](https://arxiv.org/abs/2603.00187)
- **ClarifyCodeBench (arXiv 2607.00711).** Reports a correctness drop of 7.8–19.8 points under ambiguous inputs. Seen only via an Emergent Mind summary, so unverified. — [Emergent Mind](https://www.emergentmind.com/papers/2607.00711)

### Inferences
- The size of the gain depends on how much information is actually missing. Benchmarks that strip key details (ClarEval) show huge losses. Realistic issue rewrites (Ambig-SWE) show moderate ones. Asking recovers much, but not all, of the loss.
- ClarifyGPT's "sample N solutions and check whether they disagree" detector does not rely on the model's self-report. That suits a local model that under-reports ambiguity (see Q2).

### Gaps
- No study I found measures clarification gains for whole-feature requests ("build feature X across files") as opposed to single functions or single issues.
- I could not read the full ClarEval PDF, so its per-model ATC/KQC numbers and its open-weight results are missing.

## Q2. Do models over-ask or under-ask? How do small and open-weight models do at deciding when to ask?

### Takeaway
Most models under-ask by default: they "almost never" interact unless prompted, even when they can tell the request is ambiguous. Open-weight models are the most miscalibrated in both directions. In Ambig-SWE, Qwen 3 Coder never asked unprompted, and Llama 3.1 70B asked even on fully specified issues. Prompting alone does not fix this reliably, so a harness should make the clarify step mandatory and structured rather than leave it to the model's judgement.

### Cited Findings
- **Ambig-SWE detection results (accuracy at Neutral / Moderate / Strong prompting to ask):** Claude Sonnet 4 0.74/0.74/0.89, Sonnet 3.5 0.60/0.84/0.76, Haiku 3.5 0.54/0.57/0.63, Deepseek-v2 0.69/0.57/0.51, Llama 3.1 70B 0.48/0.47/0.52, Qwen 3 Coder 0.50 at every level with false-negative rate 1.00, meaning it never asked. — [arXiv 2502.13069 v2](https://arxiv.org/html/2502.13069v2)
- Llama 3.1 70B over-asks: its false-positive rate was 0.46, 0.95 and 0.93 across the three prompt levels. Deepseek-v2's accuracy *fell* as the prompt pushed harder to ask. The authors say models "almost never" interact without explicit prompting, and they added a mandatory clarification step for Qwen 3 Coder. — [arXiv 2502.13069 v2](https://arxiv.org/html/2502.13069v2)
- **Question quality differs by model.** Deepseek-v2 asked very specific implementation questions that users often could not answer. Llama asked few and overly general ones. Claude models explored the codebase first and asked only what they could not find. The most useful questions were specific, actionable and task-level; questions answerable from the code added little. — [arXiv 2502.13069 v2](https://arxiv.org/html/2502.13069v2)
- **Average questions per interaction:** Llama 3.1 70B 2.61, Haiku 3.5 3.49, Sonnet 3.5 3.80, Sonnet 4 4.03, Deepseek-v2 4.57, Qwen 3 Coder 6.02 (once forced). — [arXiv 2502.13069 v2](https://arxiv.org/html/2502.13069v2)
- **Asking where the code lives can hurt weaker models.** Sonnet 3.5's resolve rate went from 37.9% to 59.5% when it got file locations, but Qwen 3 Coder's fell from 47.6% to 40.2%. — [arXiv 2502.13069 v2](https://arxiv.org/html/2502.13069v2)
- **"Knowing but Not Showing" (Su & Cardie, arXiv 2605.25284).** Models often recognise ambiguity when asked to judge it, but in normal QA they "overwhelmingly default to direct answers". Adding retrieved context makes them *less* likely to ask. — [arXiv 2605.25284](https://arxiv.org/abs/2605.25284)
- **AskBench (arXiv 2602.11199).** GPT-4o and Gemini 1.5 Pro often answered underspecified prompts directly; the authors blame RLHF pipelines that favour answering. Rubric-guided RL (GRPO) on a 7B Qwen-based model raised accuracy from about 33% to over 61% and checkpoint coverage from about 21% to about 68%. Models trained to be cautious over-asked on clear prompts, and a redundancy penalty tunes this trade-off. — [alphaxiv 2602.11199](https://www.alphaxiv.org/abs/2602.11199)
- **Anthropic's real-world Claude Code data.** On the most complex tasks, Claude stops to ask more than twice as often as humans interrupt it. Anthropic also notes Claude "may ask unnecessary questions or stop at the wrong moments". — [Anthropic, Measuring AI agent autonomy in practice](https://www.anthropic.com/research/measuring-agent-autonomy)

### Inferences
- For a local qwen-family asker, expect under-asking by default. When forced, expect many questions (Qwen 3 Coder averaged 6). A hard cap plus a forced "is anything missing?" step is probably needed. This is inference; qwen3.8:27b itself was not tested in any source.
- Have the model explore the repo *before* asking, and ban questions the code can answer. That matches the best-performing behaviour in Ambig-SWE and avoids asking the owner about file locations.

### Gaps
- No published results for Qwen3.x thinking models (or any 2026 open-weight model around 27B) on Ambig-SWE, HumanEvalComm or ClarEval.
- No evidence on whether thinking/reasoning mode improves ask-or-not calibration.

## Q3. How many questions; one at a time or batched; multiple-choice or open; stopping rules

### Takeaway
There is little hard evidence comparing one-at-a-time with batched questions, or multiple-choice with open questions, for coding agents. Practice and the theory converge on a few points: ask only questions whose answer changes what gets built; order them by impact; offer 2–5 concrete options plus a default; cap the total; and stop when the best remaining question is worth less than the owner's time. Question budgets in studies range from 1 (ClarifyGPT's example) to about 3–6 per task (Ambig-SWE averages).

### Cited Findings
- **Theoretical stopping rule.** "Active Task Disambiguation with LLMs" (ICLR 2025, arXiv 2502.04485) picks questions by expected information gain over the possible answers, scored as utility = EIG minus the cost of getting the answer. Seen only via secondary reviews, one of them AI-written. — [themoonlight review](https://www.themoonlight.io/review/active-task-disambiguation-with-llms)
- **Clarify-or-commit framing (arXiv 2601.06407).** Ask only when the expected gain in task outcome justifies the user's time. The full text was truncated, so this is partly unverified. — [arXiv 2601.06407](https://www.arxiv.org/pdf/2601.06407)
- **AskBench reward design as a practical stopping signal.** Rewards are −0.8 for a question that covers no rubric checkpoint and −2.0 for answering too early. It penalises redundant questions asked after all checkpoints are resolved. — [alphaxiv 2602.11199](https://www.alphaxiv.org/abs/2602.11199)
- **ClarifyGPT's consistency check** works as an operational ambiguity detector: if sampled solutions agree, it does not ask. — [arXiv 2310.10996](https://arxiv.org/pdf/2310.10996)
- **Practitioner guidance (blog, not peer reviewed).** Ask at most one question, escalating to a second only if needed and never a third. Ask about the ambiguity that constrains the others first. Offer 2–5 candidate interpretations instead of a blank field, and a single yes/no for irreversible actions. For low-stakes reversible work, make a labelled best guess with an easy correction. Gate on confidence (about 80% is "common") or on agreement across several runs, because LLM confidence is poorly calibrated. Before asking, check whether every answer leads to the same action, and don't ask if it does. Aim for answers in under 10 seconds. — [tianpan.co, Clarification dialogues that converge](https://tianpan.co/blog/2026-05-07-ai-clarification-dialogue-convergent-flows)
- **User tolerance (older, product-search domain).** In an online study of question-by-question clarifying systems, users answered on average 11–21 clarifying questions. Some quit from fatigue or because questions were irrelevant. — [arXiv 2008.00279](https://arxiv.org/pdf/2008.00279)
- **Interaction limits in the Ambig-SWE setup:** 30 turns by default, 100 for Sonnet 4 and Qwen 3 Coder. Detection was measured within the first 3 turns. The paper did not compare batched with sequential questions. — [arXiv 2502.13069 v2](https://arxiv.org/html/2502.13069v2)

### Inferences
- For a phone owner, one question per screen with 2–4 tappable options plus "other / you decide" is the lowest-burden format that fits the practitioner guidance. The harness already ships one question at a time (FR92). No controlled study backs this choice, so it is a design judgement.
- A workable stopping rule for a local model, by analogy with ClarifyGPT: generate N short plan or interpretation sketches; if they agree on the user-visible behaviour, stop asking. Otherwise ask about the dimension where they disagree most. Add a hard cap (e.g. 3–5) and an owner "enough, you decide" button. This is inference and has not been tested in a source.

### Gaps
- No controlled study found comparing batched with one-at-a-time, or multiple-choice with open clarifying questions, for code or agent tasks. The "11–21 questions tolerated" figure is from product search (2020) and probably overstates tolerance for a busy owner.
- No source evaluates an explicit "enough" button.

## Q4. Approval/automation bias and review fatigue: what is the evidence?

### Takeaway
The evidence for approval fatigue is strong in practice. Claude Code users accepted 93% of manual permission prompts, and Anthropic says this led them to stop scrutinising. Anthropic's own guidance is that effective oversight does *not* mean approving every action; it means being positioned to intervene when it matters. Human review quality drops with review size and time: the classic Cisco/SmartBear figures are under about 400 LOC and under 60–90 minutes per sitting. The automation-bias literature says training alone does not fix rubber-stamping.

### Cited Findings
- **Anthropic's engineering post on auto mode.** Users "accept 93% of" manual permission prompts, which produces approval fatigue where people stop closely checking. — [Anthropic Engineering, Claude Code auto mode](https://anthropic.com/engineering/claude-code-auto-mode)
- **Conflicting figure.** Press reports cite 97% approval of permission prompts versus 39% rejection of *plans* presented for approval. These are secondary sources; I could not find the primary Anthropic data. The plan-rejection figure, if accurate, suggests plan gates catch far more than per-action gates. — [DevOps.com](https://devops.com/anthropic-makes-claude-codes-auto-mode-the-default-betting-automation-beats-manual-review/); [InfoWorld](https://www.infoworld.com/article/4207959/anthropic-makes-claude-codes-auto-mode-default-for-paid-users.html)
- **Classifier vs humans (secondary, unverified).** Press reports say an Anthropic-controlled study found the auto-mode classifier caught 89% of deliberately dangerous commands versus 13.6% caught by human reviewers, with the gap widening as session time passed. — [DevOps.com](https://devops.com/anthropic-makes-claude-codes-auto-mode-the-default-betting-automation-beats-manual-review/)
- **Auto-mode classifier numbers (primary).** Full pipeline: 0.4% false-positive rate on 10,000 real actions, 17% false-negative rate on 52 real over-eager actions ("the honest number"), and 5.7% false negatives on synthetic exfiltration. After 3 consecutive or 20 total denials it escalates to the human. Anthropic says it is "not a drop-in replacement for careful human review on high-stakes infrastructure". — [Anthropic Engineering](https://anthropic.com/engineering/claude-code-auto-mode)
- **Anthropic's autonomy study.** New users (under 50 sessions) fully auto-approve about 20% of sessions, rising to over 40% by about 750 sessions. Interruptions rise from about 5% to about 9% of turns. Experienced users shift from approving each step to letting the agent run and intervening. Recommendation: do not mandate approving every action; "effective oversight doesn't require approving every action but being in a position to intervene when it matters". — [Anthropic, Measuring AI agent autonomy](https://www.anthropic.com/research/measuring-agent-autonomy)
- **"Oversight Has a Capacity" (arXiv 2606.08919).** Models the human reviewer as fatiguing: each escalation pushes toward rubber-stamping, so a guard's escalation policy degrades the human it depends on. Supports fatigue-aware and capacity-constrained deferral. — [arXiv 2606.08919](https://arxiv.org/pdf/2606.08919)
- **Automation bias.** Parasuraman & Manzey (2010) found that automation bias persists across experience levels and resists training alone. Seen via a secondary post. — [CustomerThink](https://customerthink.com/?p=1083077)
- **Blog-cited claims I could not verify.** A 2025 systematic review of 35 studies reportedly found that agreeing with wrong AI recommendations is the most consistent outcome. A 2023 radiology study reportedly found inexperienced readers' accuracy fell from about 80% to under 20% when the AI was wrong. Clear AI explanations may *increase* deference. — [dev.to, Automation bias](https://dev.to/brennhill/automation-bias-why-people-rubber-stamp-ai-and-how-to-fix-it-2587); [tianpan.co, Approval fatigue](https://tianpan.co/blog/2026-06-25-approval-fatigue-how-human-in-the-loop-gates-decay-into-rubber-stamps)
- **Code review limits (Cisco/SmartBear, 2006, about 2,500 reviews, 3.2M LOC; via secondary sources).** Defect detection falls above about 400 LOC per review and after about 60–90 minutes. Quoted inspection-rate limits vary from under 300 to 500 LOC/hour. The figures are specific to that team. — [SmartBear best practices](https://smartbear.com/learn/code-review/best-practices-for-peer-code-review/); [AgileConnection](https://agileconnection.com/article/largest-case-study-code-reviews-ever)

### Inferences
- On a phone, final review of a large diff is the gate most likely to be rubber-stamped, given the screen size and the 400-LOC/60-minute limits. Per-action prompts are the next most likely (93% acceptance). The spec/plan gate is short, decision-shaped and rejected far more often, so it carries the most real signal per minute of owner time.
- Keep few gates, and make each one show what changed since the last gate plus the specific risk, not the full artefact. Reserve hard stops for irreversible or outside-sandbox actions. Let automated checks (tests, classifier, reviewer agent) carry routine checks.

### Gaps
- No controlled study found specifically on approval of coding-agent output on mobile, or on how review accuracy changes with screen size.
- The primary source for the 39% plan-rejection and 89%-vs-13.6% figures was not found.

## Q5. Where do products place gates? (Claude Code, Devin, Copilot coding agent, Kiro, gpt-pilot)

### Takeaway
Products are converging on one or two real gates: approve the spec or plan up front, and review the final PR. Per-action approval is being replaced by classifiers and sandboxing (Claude Code auto mode, now default). Devin's plan gate is soft by default: it auto-proceeds after 30 seconds unless set to wait. Kiro gates each of three spec documents. Copilot puts the gate at the PR and requires a *different* human to approve.

### Cited Findings
- **Claude Code.** Tiered permissions: read-only tools are allowed; file edits inside the project are allowed without a classifier; shell commands, web fetches, external tools, subagents and out-of-project file operations go through the classifier (20+ block rules). Denials go back to the agent to find a safer path rather than stopping. Auto mode reportedly became the default for paid plans from 14 Aug 2026 (press). — [Anthropic Engineering](https://anthropic.com/engineering/claude-code-auto-mode); [InfoWorld](https://www.infoworld.com/article/4207959/anthropic-makes-claude-codes-auto-mode-default-for-paid-users.html)
- **Devin Interactive Planning.** Devin scans the codebase and proposes a plan with code citations and snippets. By default it "waits thirty seconds for feedback before automatically proceeding". A "Wait for my approval" option turns this into a hard gate for complex tasks. — [Devin docs, Interactive planning](https://docs.devin.ai/work-with-devin/interactive-planning)
- **GitHub Copilot coding agent.** Work arrives as a PR. You request changes via an @copilot comment or by pushing commits. Your own approval of a Copilot PR does not count toward required approvals, so someone else must approve. GitHub Actions workflows do not run on Copilot pushes until a human clicks "Approve and run workflows"; the docs say to watch changes under `.github/workflows/`. Admins can switch this off. — [GitHub docs, Review Copilot PRs](https://docs.github.com/en/copilot/how-tos/use-copilot-agents/coding-agent/review-copilot-prs)
- **Kiro.** Requirements, then design, then tasks, as three Markdown files in `.kiro/specs/`, with a review gate after each ("Review the Design", "Approve the Task Sequence"). Tasks then run in waves. The web version works in a sandbox and opens a PR. These are third-party guides and may be out of date. — [Verdent guide](https://www.verdent.ai/guides/agents/kiro-spec-driven-development); [Smithery kiro-specs](https://smithery.ai/skills/peterfile/kiro-specs)

### Inferences
- The industry pattern of a hard spec/plan gate, autonomous middle steps guarded by sandbox, tests and classifier, and a hard final-result gate fits a single phone owner. The one-owner setup cannot use Copilot's "second approver" rule, so an independent reviewer agent is the nearest substitute.
- Devin's 30-second soft gate is a design option for low-risk plans: the owner can intervene but isn't blocked.

### Gaps
- I did not fetch primary docs for Claude Code plan mode or for gpt-pilot/Pythagora's per-task review flow. In this session I found no source confirming how gpt-pilot gates each task.
- No product publishes data on how often its plan gate changes the outcome, apart from the unverified Claude Code 39% plan-rejection figure.
