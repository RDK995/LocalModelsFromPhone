# Planning and decomposition of whole features with local open-weight models

Scope: (a) how well ~27-80B open-weight models plan or decompose features compared with frontier models; (b) evidence for planner/executor (architect/editor) splits; (c) up-front versus incremental planning, plus hybrid approaches. Target context: one 64 GB Mac Studio, Ollama, one model loaded at a time, coder qwen3-coder-next (no thinking, 32k context), reasoner qwen3.8:27b (thinking).

Research budget note: this was a 15-call pass. Several primary sources were seen only as abstracts or second-hand summaries. Each item below is marked where that applies.

## Q1. Benchmarks for feature-level / long-horizon planning, and how ~30B-class open models score against frontier models

### Takeaway
Feature-level benchmarks are much harder than bug-fix benchmarks for every model. Frontier agents fall from about 70-77% on SWE-bench Verified to about 11-30% on feature benchmarks (FeatBench, FeatureBench, SWE-EVO). The one feature benchmark with an open-weight row (FeatBench) puts small and medium open coders (Qwen3-Coder-Flash, DeepSeek V3.1) about 8-10 points behind GPT-5 under the same agent. Success falls to near zero once a change touches 5 or more files or more than 50 lines. That is the strongest evidence found for cutting features into small, single-file tasks.

### Cited Findings
- FeatBench has 157 tasks from 27 repositories. Inputs are natural-language requirements only. A task counts as resolved only if all new-feature (Fail-to-Pass) and existing (Pass-to-Pass) tests pass. — [FeatBench arXiv 2509.22237v2](https://arxiv.org/html/2509.22237v2)
- FeatBench resolved rates under the Trae-agent (autonomous, planning-based) framework: GPT-5 29.94%, DeepSeek V3.1 22.29%, Qwen3-Coder-Flash 20.38%, Doubao-Seed-1.6 15.92%. Under the Agentless pipeline: GPT-5 16.56%, Doubao 10.19%, DeepSeek V3.1 9.55%, Qwen3-Coder-Flash 7.00%. — [FeatBench v2](https://arxiv.org/html/2509.22237v2)
- In FeatBench, the planning-based agent beats the fixed pipeline (22.13% vs 10.83% on average). It costs far more tokens: about 1.07M-2.90M per task, against under 0.1M for Agentless. — [FeatBench v2](https://arxiv.org/html/2509.22237v2)
- FeatBench failure analysis, from 122 Trae-agent failures reviewed by hand: 73.6% broke existing behaviour ("regressive implementation"), 17.8% were incomplete, and 8.5% misread the requirement. The authors call the main pattern "aggressive implementation" or "scope creep", meaning extra code or refactoring beyond the request. — [FeatBench v2](https://arxiv.org/html/2509.22237v2)
- FeatBench task size: success peaks for single-file patches of 1-30 lines (top model 36%). It is near zero for patches over 50 lines or touching 5 or more files. Repo size matters too: GPT-5 scores about 60-70% on repos under 200 files or 50k lines, and about 10-30% on repos over 800 files or 300k lines. — [FeatBench v2](https://arxiv.org/html/2509.22237v2)
- FeatureBench (ICLR 2026, arXiv 2602.10975) has 200 tasks and 3,825 executable environments from 24 repositories. Claude 4.5 Opus solves 11.0% of FeatureBench tasks, against 74.4% on SWE-bench. — [FeatureBench abstract](https://arxiv.org/abs/2602.10975)
- Second-hand figures, not checked against the paper: GPT-5.1-Codex (medium) scores 12.5% on FeatureBench. On SWE-EVO (48 tasks, about 21 files per change), GPT-5.4 with OpenHands reaches 25%, against 72.8% on SWE-bench Verified. The same blog says current agents "plan shallowly and replan poorly". No open-weight FeatureBench scores were found. — [agentmarketcap blog, 2026-04](https://agentmarketcap.ai/blog/2026/04/10/featurebench-complex-feature-development-benchmark-github)
- Qwen3-Coder-Next is an 80B-parameter MoE model with about 3B active. Reported SWE-bench Verified scores range from 67.6% to 74.2% depending on the agent wrapper: 74.2% with SWE-Agent per Together AI, about 70-71% across third-party sites, and 67.6% in Uni-Agent's own run. These are bug-fix scores, not feature-planning scores. — [Together AI](https://together.ai/models/qwen3-coder-next); [DataLearner](https://www.datalearner.com/en/ai-models/pretrained-models/qwen3-coder-next/analysis); [Uni-Agent docs](https://uni-agent.readthedocs.io/en/latest/benchmark/inference.html)

### Inferences
- On bug fixing, the coder (qwen3-coder-next, about 70% SWE-bench Verified) is near frontier level. Feature work is a different and harder regime, where even frontier models solve under a third of tasks end to end. The gap between open and frontier models on feature work (FeatBench: about 8-10 points under the same agent) looks smaller than the gap between bug fixing and feature work for all models.
- FeatBench's size curve gives a practical rule for task granularity. Each coder task should aim for one file and under about 30-50 changed lines. Tasks touching 5 or more files are where success collapses.
- The main failure is breaking existing behaviour, not failing to build the new thing. So each task should run the existing tests (regression gate), and task wording should limit scope explicitly ("do not change X").

### Gaps
- No feature-level benchmark result was found for the exact models in use (qwen3-coder-next, qwen3.8:27b), or for GLM, gpt-oss or Devstral. DevBench, Commit0, ProjectEval, LoCoBench-Agent, Multi-SWE-bench and SWE-Lancer were not reached in this pass.
- No benchmark was found that scores the *plan itself* (decomposition quality) separately from end-to-end task success.

## Q2. Do planner/executor (architect/editor) splits help, especially a thinking planner with a non-thinking coder? Do the gains hold for smaller or local models?

### Takeaway
Yes, with moderate and consistent gains in the 2024-2025 evidence. Aider's architect/editor split added about 3-10 points on its code-editing benchmark. The biggest gain was for a weaker reasoning model paired with a good editor (o1-mini 61.1% to 71.4%). Plan-and-Act with 70B open models showed a planner adds a lot over executor-only (9.85% to 29.63% static, 44.24% with replanning). Mixed planner/executor pairs often beat same-model pairs. No direct measurement was found of a local ~27B thinking planner with a local coder.

### Cited Findings
- Aider architect/editor results (2024-09-26, Aider code-editing benchmark), solo versus best pairing: o1-preview 79.7% to 85.0% (with o1-mini or DeepSeek as editor, whole-file edits); Claude 3.5 Sonnet 77.4% to 80.5% (with itself); GPT-4o 71.4% to 75.2% (with itself); o1-mini 61.1% to 71.4% (with DeepSeek editor); GPT-4o-mini 55.6% to 60.2% (with itself). Aider notes "Deepseek is surprisingly effective as an Editor model." — [Aider blog: architect/editor](https://aider.chat/2024/09/26/architect.html)
- Second-hand figures, not verified on aider.chat: in April 2025, o3 as architect with GPT-4.1 as editor reached 83% on Aider Polyglot at lower cost than o3 alone. An earlier R1 + Claude 3.5 Sonnet architect pairing was reported to beat either model alone by "nearly 10%". The official leaderboard was last updated around 2025-08-13 and treats architect rows as system results, not single-model scores. — [codemyspec Aider review 2026](https://codemyspec.com/blog/aider-review-2026); [DataLearner](https://www.datalearner.com/en/blog/1051755633012011)
- Plan-and-Act (ICML 2025) uses a LLaMA-3.3-70B-Instruct planner and executor, fine-tuned, on WebArena-Lite. With a base executor: executor only 9.85%, static planner 29.63%, with dynamic replanning 44.24%. With a fine-tuned executor and synthetic data: 36.97%, then 43.63%, then 53.94%; adding chain of thought gives 57.58%. Caveat: this is web navigation, not code, and the models were fine-tuned. The paper's own text misquotes some deltas (see source). — [Plan-and-Act arXiv 2503.09572v3](https://arxiv.org/html/2503.09572v3)
- In PlanAhead (WebArena hard tasks, 2026), mixed planner/executor pairs generally beat same-model pairs. GPT-4.1-mini was the best planner, while Gemini 2.5 Flash and Qwen-2.5-VL-72B were better executors. Best result: GPT-4.1-mini planner with Gemini executor, achievement rate 10.7%. The absolute numbers are tiny (about 2.5-10.7%) and from only 5 runs. — [PlanAhead arXiv 2605.29927](https://arxiv.org/html/2605.29927)
- ADaPT (NAACL Findings 2024) decomposes only when the executor fails, recursively. It reports success up to 28.3% higher on ALFWorld, 27% on WebShop and 33% on TextCraft against plan-and-execute and iterative baselines. Its decomposition depth adapts to both executor ability and task complexity. These are abstract-level numbers; the baselines and cost were not checked. Text environments, not code. — [ADaPT (ar5iv)](https://ar5iv.labs.arxiv.org/html/2311.05772); [ACL Anthology](https://preview.aclanthology.org/dashboard/2024.findings-naacl.264)

### Inferences
- The Aider evidence fits the user's setup: reasoning model plans and describes the change, and a strong non-reasoning coder writes the edit. The gain was largest when the reasoner was weaker at producing edits itself (o1-mini, +10 points). A 27B thinking model planning for qwen3-coder-next resembles that case.
- ADaPT suggests decomposition depth should follow executor failure, not be fixed in advance. For a weaker local coder, a sensible rule is to split a task further only when the coder fails it.
- The architect/editor evidence comes from single-file exercise benchmarks. It shows the split helps edit quality. It does not show that a local planner can decompose a whole multi-file feature well.

### Gaps
- No measured result was found for a local ~27B thinking planner paired with a local coder on any coding benchmark.
- ReWOO and Plan-and-Solve were not fetched in this pass. Their gains, as remembered (ReWOO's token-efficiency claim; Plan-and-Solve beating zero-shot chain of thought on maths), are unverified here and come from 2023 non-code tasks.
- No source was found on the extra cost of switching between two models when only one can be loaded at a time (Ollama load/unload).

## Q3. Does thinking mode improve planning in Qwen3-class models, and what does it cost on Apple Silicon?

### Takeaway
No direct study was found that isolates thinking mode's effect on coding-task decomposition. The Qwen3 technical report gives separate thinking and non-thinking tables (Tables 11-14), but their exact coding numbers were not pulled in this pass. On speed, a 27B dense Qwen model on M3 Ultra runs at roughly 20-40 tokens/second (community oMLX benchmarks, not Ollama). Thinking time grows linearly with reasoning length, so a few thousand thinking tokens means minutes per plan.

### Cited Findings
- The Qwen3 report places thinking mode (multi-step reasoning) and non-thinking mode (fast responses) in one model. Thinking and non-thinking results are reported separately: Tables 11/12 for 235B-A22B, and Tables 13/14 for 32B. — [Qwen3 Technical Report arXiv 2505.09388](https://arxiv.org/pdf/2505.09388)
- In Plan-and-Act, adding chain-of-thought reasoning on top of planner+replanning gave +3.64 points on WebArena-Lite (53.94% to 57.58%). That is smaller than the gain from replanning (+10.31). — [Plan-and-Act v3](https://arxiv.org/html/2503.09572v3)
- Qwen 3.6 27B on M3 Ultra: estimated about 28 tokens/second at Q4_K_M (model-based estimate). Community oMLX runs measured roughly 20-37 tokens/second; one 120 tokens/second outlier looks anomalous. No Ollama thinking-mode measurement was found. — [willitrunai](https://willitrunai.com/can-run/qwen-3.6-27b-on-m3-ultra-96gb); [oMLX community benchmark](https://omlx.ai/benchmarks/0nb5chk0)
- Learning When to Plan (2025, Crafter): "always planning is computationally expensive and degrades performance on long-horizon tasks", while never planning "further limits performance". Learned, selective planning was better. Abstract-level only; no numbers retrieved. — [arXiv 2509.03581](https://arxiv.org/abs/2509.03581)

### Inferences
- At about 20-35 tokens/second, a 4,000-token thinking trace plus the plan takes about 2-4 minutes per planning call, before any model-swap time. That is a reason to plan less often (an outline once, then short re-plans) rather than run deep thinking before every task.
- The (non-code) evidence ranks replanning above extra reasoning. If time is tight, spend thinking tokens on checking the plan against actual code state after each task, not on a longer first plan.

### Gaps
- No measured comparison of Qwen3/3.x thinking versus non-thinking on planning or decomposition quality was found.
- No Ollama-specific numbers were found for qwen3.8:27b on a 64 GB Mac Studio. The harness's own logs would be the best source.

## Q4. Up-front plans versus incremental re-planning; hybrids; task granularity for smaller models

### Takeaway
The evidence is mixed but leans toward a hybrid. Re-planning after each step against the real state gave the largest single gain in Plan-and-Act (+10 to +15 points over a static plan, 70B models). Fully dynamic single-agent planning, though, tends to loop, lose track of progress, or mark steps done too early. In PlanAhead, structured static plans (checklist or narrative) were more consistent run to run, although dynamic planning matched or beat plain sequential static plans on success rate. For coding, the best-supported design is: outline up front as a checklist, detail each task just before doing it, re-plan using real test and compiler results, and split further only when a task fails (ADaPT).

### Cited Findings
- Plan-and-Act: the planner regenerates the plan after each executor action using the new environment state. A static planner "struggled" on tasks needing dynamic content. Replanning added +10.31 points (43.63% to 53.94%) over the best static planner, and +14.61 points with a base executor. — [Plan-and-Act v3](https://arxiv.org/html/2503.09572v3)
- PlanAhead (WebArena hard): dynamic agents "often enter action loops, lose track of task progress, or prematurely mark subtasks as completed." Its table shows dynamic planning matching or beating static *sequential* plans on achievement rate in each same-model setting. Static plans in other formats (checklist for Qwen-2.5-VL-72B, narrative for GPT-4.1-mini) gave much higher run-to-run consistency (for example Qwen 55% to 75%). The headline "static beats dynamic" claim is only partly supported by its own table. — [PlanAhead](https://arxiv.org/html/2605.29927)
- ADaPT contrasts its approach with plan-and-execute, which fails when one sub-task cannot be carried out. ADaPT decomposes further only on failure. — [ADaPT](https://ar5iv.labs.arxiv.org/html/2311.05772)
- Planning before every action degrades long-horizon performance and is expensive; never planning is worse. Selective planning wins (Crafter, abstract only). — [arXiv 2509.03581](https://arxiv.org/abs/2509.03581)
- Coding agents differ from many planning settings because they get outside, grounded feedback (compiler errors, test failures) instead of judging their own progress. This is a summary of a PDDL study; the paper was not opened. — [arXiv 2603.06064](https://arxiv.org/pdf/2603.06064)
- Granularity: FeatBench success is highest for single-file, 1-30-line patches and near zero beyond 50 lines or 5 or more files. — [FeatBench v2](https://arxiv.org/html/2509.22237v2)

### Inferences
- Pure up-front planning risks a stale plan: later tasks are written against code that doesn't exist yet, or exists in a different shape. Pure step-by-step planning risks drift and loops. A hybrid avoids both:
  1. A fixed feature outline and checklist, which is the scope fence against FeatBench-style scope creep.
  2. Detailed instructions for task N+1 written only after task N's code and test results are in.
  3. Re-planning triggered by grounded signals (failing tests, unexpected files), not self-assessment.
  4. Further splitting only on failure.
- Completion should be decided by tests, not the model. That counters the "marks subtasks done too early" failure.
- Task size for a local coder: one file per task where possible, at most about 30-50 changed lines, and never 5 or more files. Pass the existing tests as a regression check on every task.

### Gaps
- No study was found that compares up-front and incremental decomposition directly on *coding* or *feature* tasks. All re-planning evidence is from web or game environments.
- No practitioner write-ups (r/LocalLLaMA, Simon Willison, Latent Space) on plan staleness with local models were collected in this pass.
- No source was found that gives a recommended task size specifically for ~30B local coders. The granularity guidance above is inferred from FeatBench's curve for all models.
