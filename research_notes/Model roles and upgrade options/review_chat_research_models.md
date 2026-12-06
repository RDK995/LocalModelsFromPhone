# Local supporting models (review/judge, code chat, research) on M1 Max 64 GB via Ollama — October 2026

Context gathered locally (2026-10-24, `ollama list` / `ollama --version` on the target Mac — local observation, not a web source):
- Ollama version **0.32.14**.
- Installed sizes: `qwen3-coder-next:latest` 51 GB; `qwen3.8:27b` 17 GB; `qwen3.6:27b` 17 GB; `qwen3.6:35b-a3b` 22 GB; `qwen3.5:35b-a3b` 23 GB; `nemotron3:33b` 27 GB; `qwen3-coder:30b` 18 GB; `devstral:24b` 14 GB.
- **Flag:** the "qwen3.7 35b" installed is `aratan/qwen3.7-abliterated-35b-q4` (a community *abliterated* build, 22 GB), and there is also `huihui_ai/Qwen3.6-abliterated:27b`. Abliterated = safety-refusal removal by weight editing; these are not official Qwen releases. I found no evidence of an official open-weight Qwen3.7 35B-A3B (search found only proprietary Qwen3.7 Plus / Max) — see Gaps. Do not treat these as official candidates for a judge role.

Source quality warning for the whole file: much 2026 "best local model" coverage is SEO blogs repeating vendor-reported numbers. I mark vendor-reported figures as such.

## Q1. Evidence on LLM-as-judge / code-review accuracy for open models, and whether a different model family reduces correlated errors

### Takeaway
The strongest code-specific judge evidence (CodeJudgeBench, ACL 2026) says **thinking models clearly beat non-thinking models at judging code**, and non-thinking judges sit near coin-flip on hard code-judging tasks; same-provider judges measurably inflate scores of same-provider models, so a different-family judge is the standard mitigation — but for code, an execution-based check (tests) is the real ground truth and the judge should be a secondary signal.

### Cited Findings
- CodeJudgeBench (Jiang et al., arXiv 2507.10535; published ACL 2026) evaluated 26 LLM-as-judge models on code generation, code repair and unit-test-generation judging. Thinking models (Qwen3, QwQ, DeepCoder-14B, AceReason-14B, RM-R1, Claude 3.7/4, Gemini 2.5) consistently outperform non-thinking ones; authors attribute the gap mainly to self-verification and more tokens spent analysing code — [arXiv](https://arxiv.org/abs/2507.10535v1); [ACL Anthology](https://aclanthology.org/2026.acl-long.888/)
- Same paper: non-thinking models, including Claude 3.5 and judge-fine-tuned models such as Prometheus-14B, scored below 60% accuracy, near the 50% random baseline — [arXiv PDF](https://arxiv.org/pdf/2507.10535)
- Same paper: Qwen3-8B (thinking) can beat specially trained judge models up to 70B — [papers.cool summary](https://papers.cool/arxiv/2507.10535)
- Same paper: judging unit-test generation is hardest, code generation next, code repair easiest; pairwise judging beats pointwise scalar scoring; accuracy is sensitive to response order, variable naming and misleading comments (significant randomness) — [arXiv PDF](https://arxiv.org/pdf/2507.10535)
- Dataset is public (subsets codegen / coderepair / testgen) — usable for a local trial of candidate judges — [Hugging Face dataset](https://huggingface.co/datasets/mattymchen/codejudgebench/blob/main/README.md)
- "Correlated Errors in Large Language Models" (arXiv 2506.07962): models' errors are substantially correlated, and LLM judges sometimes significantly inflate accuracy of models from the same provider; recommends calibrating each model-judge pair against ground truth — [arXiv](https://arxiv.org/pdf/2506.07962)
- Practitioner write-ups (2026) recommend a judge from a different model family, or a cross-family panel, to avoid self-preference; one reports a judge ensemble that "agreed because all judges were the same family" — [tianpan.co](https://tianpan.co/blog/2026-06-03-the-llm-judge-ensemble-that-agreed-because-all-judges-were-the-same-family); [Towards Data Science](https://towardsdatascience.com/the-llm-judge-that-kept-agreeing-with-itself) (secondary sources; magnitude claims such as "10–25% bias" are unsourced)
- RewardBench 2 (2026): Together AI reports a DPO-fine-tuned gpt-oss-120B judge beating GPT-5.2 on agreement with human preference labels (vendor blog; measures preference agreement, not code correctness; 120B does not fit alongside the job model here) — [Together AI](https://www.together.ai/blog/fine-tuning-open-llm-judges-to-outperform-gpt-5-2)
- JudgeBench numbers available are for older open reward models only (e.g. Skywork-Reward-Gemma-2-27B 64.3, InternLM2-20B-Reward 63.4) — **older data, pre-2025 models** — [BenchLM](https://benchlm.ai/models/skywork-reward-gemma-2-27b-judgebench)

### Inferences
- The current reviewer (`qwen3.8:27b`, thinking OFF) is in the configuration CodeJudgeBench found weakest. The job model (`qwen3-coder-next`) is also Qwen family, so reviewer and generator share a provider — the exact case the correlated-errors paper flags for inflated (false-accept) verdicts.
- Different-family candidates that fit in memory next to the 51 GB job model are limited to ~20 GB-class models: Gemma 4 26B-A4B or 31B (Google), Devstral Small 2 (Mistral), gpt-oss-20b (OpenAI), Laguna XS 2.1 (Poolside), Nemotron 3 (NVIDIA; note many Nemotron variants are post-trained from Qwen/Llama bases — family independence would need checking on the model card). None has published CodeJudgeBench numbers that I found.
- Because the harness already has red/green test gates, the judge's errors matter most where tests can't decide; a cheap local trial on the harness's own replay records (known-good / known-bad verdicts) plus a CodeJudgeBench subset is the only way to get real false-accept/false-reject rates per candidate.

### Gaps
- No published CodeJudgeBench / JudgeBench / RewardBench 2 scores found for Qwen3.6, Qwen3.8, Gemma 4, Devstral Small 2, Laguna or Nemotron 3. No 2026 open-judge leaderboard found.
- Could not find a code-specific study quantifying the cross-family benefit (only general judge studies).
- CriticBench and SWE-bench-style verifier results for these models: not found in this pass.

## Q2. JSON schema adherence with Ollama structured outputs, and thinking off vs on

### Takeaway
Ollama `format` with a JSON schema uses grammar-constrained decoding, so schema validity is mechanically enforced — but there was a real bug (fixed in Ollama 0.31.2, July 2026; this Mac runs 0.32.14) where `format` was silently ignored for Qwen3.5/3.6-family models when thinking was off. Separately, forcing JSON from the first token hurts reasoning-heavy accuracy; the mitigation is "reason first, constrain late", which in Ollama means thinking ON with `format` applied to the final content.

### Cited Findings
- Ollama structured outputs constrain the response to a JSON schema passed via `format` in `/api/chat` / `/api/generate` and the client libraries — [Ollama blog](https://registry.ollama.ai/blog/structured-outputs)
- Ollama issue #14645: "format is ignored when think is disabled for qwen3.5 series". With `think=False`, `format` (json or schema) was ignored and prose returned; with `think=True` it worked. Cause: Ollama waits for `</think>` before enabling format masking, but the Qwen3.5 template pre-injects an empty `<think></think>` when thinking is off. Reported 0.17.6; still present through 0.21.0; Gemma 4 fixed separately in 0.21.1 (#15678); reporter also said Qwen3.6 and (from 0.30.0) older Qwen3 affected. **Closed as fixed via PR #15901, confirmed fixed in 0.31.2 (Jul 2026)** — [GitHub #14645](https://github.com/ollama/ollama/issues/14645)
- Earlier report (Jul 2025, qwen3:4b): with `format: "json"` + `think: true`, no thinking field appeared — i.e. thinking may be dropped when format is set, on that older version — [Zenn](https://zenn.dev/7shi/articles/fa36989a04c9ed) (conflicts with #14645 behaviour; version-dependent)
- Ollama thinking docs: `think` can be boolean or named levels (e.g. gpt-oss low/medium/high); `/api/show` reveals each model's allowed values; `values: [false]` means no thinking support. Docs do not describe the interaction with `format` — [Ollama docs](https://docs.ollama.com/capabilities/thinking)
- "Let Me Speak Freely?" (Tam et al., EMNLP 2024 Industry; **older data**): JSON/XML format restrictions cause a significant decline in reasoning, stricter constraints worse; classification-style tasks hold up and JSON mode is sometimes competitive; "natural language first, then convert to format" recovers near-unrestricted accuracy — [arXiv](https://arxiv.org/html/2408.02442v1)
- arXiv 2601.07525 (2026): reason freely until a trigger, then switch to constrained generation; reports up to 27% accuracy gain over natural generation with 10–20 tokens overhead — [arXiv](https://www.arxiv.org/abs/2601.07525)
- A 2026 study reports a 43.5-point executable-accuracy drop when a hard tool schema replaced prompt-only JSON in one tool-calling scenario — [alphaXiv overview](https://www.alphaxiv.org/overview/2605.26128) (secondary overview; single scenario)
- CodeJudgeBench (above): thinking judges beat non-thinking on code — [arXiv](https://arxiv.org/abs/2507.10535v1)

### Inferences
- The review verdict is a classification (accept/reject + reasons), which is the task type least harmed by JSON constraints — but the *decision* depends on reasoning about code, which is where constraint-first hurts. Two independent lines of evidence (CodeJudgeBench; constrain-late papers) point the same way: thinking ON (or a free-text reasoning field placed *first* in the schema) is likely to improve verdict accuracy at the cost of latency.
- If any past review runs used Ollama < 0.31.2 with think off on Qwen3.5/3.6/3.8, schema adherence may have been coming from the prompt rather than the grammar. On 0.32.14 this should be fixed, but a 20-call smoke test per candidate (check `format` is honoured with think off and on) is cheap insurance.
- Temperature 0 does not remove the order/naming sensitivity CodeJudgeBench found; running each verdict twice with swapped presentation, or asking for reasons before the verdict field, are standard mitigations.

### Gaps
- No found measurement of judge accuracy for the specific models with Ollama think on vs off.
- Whether `qwen3.8:27b` honours `think` levels (vs boolean) not verified; check with `ollama show`.

## Q3. Best latency/quality picks for interactive code chat on M1 Max

### Takeaway
MoE models with ~3B active parameters are the speed winners on M1 Max (≈46–58 tok/s generation for Qwen3-Coder-30B-A3B at 4-bit under MLX), roughly 2–3x a dense 24–27B model. Newer quality options at the same footprint are Laguna XS 2.1 (33B/3B active, July 2026), Gemma 4 26B-A4B, and Devstral Small 2 (dense, slower); the installed `devstral:24b` is the older Devstral generation.

### Cited Findings
- oMLX community benchmarks, M1 Max 32-core GPU 64 GB, Qwen3-Coder-30B-A3B-Instruct (MLX, not Ollama; user-submitted, dated 2026-03-09): 4-bit 58.1 tok/s gen / 462 tok/s prompt at 1k ctx, 46.5 / 460 at 4k; 8-bit 44.7 / 444.5 at 1k, 37.1 at 4k. Same machine Qwen2.5-Coder-14B 8-bit ≈20.4 tok/s gen — [oMLX benchmarks](https://omlx.ai/benchmarks?page=27445)
- `qwen3-coder:30b`: 30B total / 3.3B active MoE, 19 GB Q4_K_M, 256K ctx — [PromptQuorum](https://www.promptquorum.com/local-llms/best-local-llms-for-coding); described as "the fastest model in our original test" — [Tembo](https://www.tembo.io/blog/best-local-llm-for-coding)
- `devstral:24b` (original Devstral Small): 46.8% SWE-bench Verified, 14 GB — [Tembo](https://www.tembo.io/blog/best-local-llm-for-coding) (**older model**)
- `devstral-small-2`: 15 GB, 65.8% SWE-bench Verified (Mistral-reported), 384K ctx, needs Ollama ≥0.13.3, Apache 2.0 — [PromptQuorum](https://www.promptquorum.com/local-llms/best-local-llms-for-coding)
- `laguna-xs-2.1` (Poolside, 2 Jul 2026): 33B total / 3B active MoE, 20 GB, 256K ctx, 70.9% SWE-bench Verified, 63.1% SWE-bench Multilingual (vendor-reported), OpenMDW-1.1 licence — [PromptQuorum](https://www.promptquorum.com/local-llms/best-local-llms-for-coding)
- `qwen3.8:27b` (Aug 2026, dense, 18 GB, 256K ctx): SWE-bench Pro 61.7, LiveCodeBench v6 90.3, Terminal-Bench 2.1 73.0 (Qwen-reported) — [PromptQuorum](https://www.promptquorum.com/local-llms/best-local-llms-for-coding); MLX variant tag `qwen3.8:27b-mlx` reported — [Tech-Insider](https://tech-insider.org/how-to-run-qwen3-8-27b-locally-ollama-2026/) (verify tag on ollama.com); Artificial Analysis Intelligence Index 52 (xhigh reasoning) vs 30 for Qwen3.5-35B-A3B reasoning — [Artificial Analysis (ja)](https://artificialanalysis.ai/ja/models/releases/comparisons/qwen3-8-27b-vs-qwen3-5-35b-a3b)
- `qwen3.6:27b`: SWE-bench Verified 77.2%, SWE-bench Pro 53.5, ~22 GB RAM — [PromptQuorum](https://www.promptquorum.com/local-llms/best-local-llms-for-coding)
- Gemma 4 (Google, 2 Apr 2026): sizes E2B, E4B, 12B (added 3 Jun 2026), 26B-A4B MoE, 31B dense. Thinking-variant LiveCodeBench v6: 31B 80.0%, 26B-A4B 77.1%; τ2-bench Retail 86.4 / 85.5; GPQA Diamond 84.3 / 82.3; native function calling — [Google DeepMind](https://www.deepmind.google/models/gemma/gemma-4); [Codersera](https://codersera.com/blog/gemma-4-vs-gemma-3-vs-gemma-3n-which-model-makes-the-most-sense-in-2026/)
- `gpt-oss:20b`: 21B total / 3.6B active MoE — [PromptQuorum](https://www.promptquorum.com/local-llms/best-local-llms-for-coding)

### Inferences
- For phone chat, time-to-first-token is dominated by prompt processing; at ~460 tok/s prompt speed a 4k-token prompt costs ~9 s cold on M1 Max for a 3B-active MoE, and dense 24–27B models will be several times slower (M1 Max memory bandwidth ~400 GB/s bounds dense decode; dense 27B at Q4 ≈ 17 GB per token → ~15–20 tok/s ceiling — inference from bandwidth, not a measured source).
- Shortlist for chat: keep `qwen3-coder:30b` (proven fast); trial `laguna-xs-2.1` (same speed class, much higher claimed SWE-bench); trial Gemma 4 26B-A4B (4B active, different family). Replace `devstral:24b` with `devstral-small-2` if a dense model is wanted (same size, +19 points claimed).

### Gaps
- No Ollama-specific (llama.cpp backend) M1 Max tok/s or TTFT numbers found for Laguna XS 2.1, Gemma 4, Devstral Small 2 or Qwen3.8; need local `ollama run --verbose` timing.
- Exact Ollama tag for Gemma 4 (likely `gemma4:26b` / `gemma4:31b`) and its download size not confirmed.

## Q4. Best picks for research / long-context synthesis

### Takeaway
I found no independent RULER/LongBench numbers for the 2026 local candidates (Qwen3.6-35B-A3B, Qwen3.8, Gemma 4, Nemotron 3); only advertised windows (256K–384K) exist, and advertised length is known to overstate effective length. Qwen3.8-27B is the strongest general-intelligence option measured by Artificial Analysis but is dense (slower on long inputs); the 35B-A3B MoE line stays the speed-practical choice.

### Cited Findings
- RULER 128K public leaderboard covers only ~4 models (MiniCPM-SALA 9B 89.4%, IBM Granite 4.2 variants); none of the candidates — [llm-stats](https://llm-stats.com/benchmarks/ruler-128k); [BenchLM RULER](https://benchlm.ai/benchmarks/ruler)
- Advertised vs effective context gap example (**older data**): Llama-3.1-70B RULER 96.5 at 4K vs 66.6 at 128K — [MorphLLM context comparison](https://www.morphllm.com/llm-context-window-comparison)
- Qwen3.6-35B-A3B is open-weight with 262K context (BenchLM listing) — [BenchLM](https://benchlm.ai/compare/qwen3-6-35b-a3b-vs-qwen3-7-plus)
- Qwen3.8-27B AA Intelligence Index 52 (xhigh reasoning) vs Qwen3.5-35B-A3B 30 (reasoning) — [Artificial Analysis (ja)](https://artificialanalysis.ai/ja/models/releases/comparisons/qwen3-8-27b-vs-qwen3-5-35b-a3b)
- Ollama's default context setting silently truncates long inputs for Qwen3.8 unless `num_ctx` is raised — [Tech-Insider](https://tech-insider.org/how-to-run-qwen3-8-27b-locally-ollama-2026/)
- Gemma 4 τ2-bench Retail (agentic tool use) 86.4% (31B) / 85.5% (26B-A4B), native function calling; no long-context figures on the official page — [Google DeepMind](https://www.deepmind.google/models/gemma/gemma-4)
- Qwen3.7 Plus/Max are proprietary (1M ctx), not local — [BenchLM](https://benchlm.ai/md/compare/qwen3-5-35b-a3b-vs-qwen3-7-plus.md)

### Inferences
- Current `qwen3.5:35b-a3b` is superseded in-family by the already-installed `qwen3.6:35b-a3b` (same footprint, 22 GB vs 23 GB); that is the lowest-risk upgrade. Qwen3.8-27B is the higher-quality but slower alternative for overnight/batch summarisation.
- Gemma 4 26B-A4B is a credible different-family research candidate given its tool-use score, but long-context behaviour is unmeasured.

### Gaps
- No RULER / LongBench v2 / AA-LCR numbers found for any candidate; no BFCL v4 numbers found in this pass. Model cards (Hugging Face) are the next place to look.
- Nemotron 3 33B: no 2026 benchmark data found in this pass.

## Q5. Memory budgeting on 64 GB with 32k contexts, and concrete shortlist

### Takeaway
macOS by default lets the GPU wire only ~48 GB of a 64 GB Mac (raisable to ~56 GB with `sudo sysctl iogpu.wired_limit_mb=57344`, not persistent across reboot). The current pairing — 51 GB job model + 17 GB reviewer = 68 GB of weights before any KV cache — **cannot be co-resident**; one must be evicted/reloaded or spill, regardless of the wired limit. A co-resident reviewer requires a smaller job model or a reviewer of ~5–8 GB, or accepting a swap-in per review.

### Cited Findings
- Default GPU wired limit on a 64 GB Mac ≈ 48 GB (~75%); common raised value 57344 MB (56 GB); key `iogpu.wired_limit_mb` (Sonoma+); applies immediately, resets on reboot; applies to Ollama/llama.cpp/MLX; leave 8–16 GB for macOS; KV cache/context is a frequent OOM cause — [ContraCollective](https://contracollective.com/blog/mac-unified-memory-wired-limit-gpu-large-local-llm-2026); [ivanopcode devnote](https://github.com/ivanopcode/devnote-override-macos-metal-vram-cap); [LocalAIMaster](https://localaimaster.com/blog/mac-memory-pressure-local-llm) (community sources; Apple does not document the figure; one source cites an older two-thirds default)
- `qwen3-coder-next`: 80B total / 3B active MoE, 52 GB, 256K ctx (Feb 2026); the 48 GB+ class — [PromptQuorum](https://www.promptquorum.com/local-llms/best-local-llms-for-coding); [Tembo](https://www.tembo.io/blog/best-local-llm-for-coding)
- Local sizes (observation, 2026-10-24): coder-next 51 GB, qwen3.8:27b 17 GB, qwen3.6:35b-a3b 22 GB, qwen3-coder:30b 18 GB, devstral:24b 14 GB, nemotron3:33b 27 GB.

### Inferences (arithmetic, not sourced measurements)
- KV cache at 32k is extra on top of weights: for a dense 27B-class model with GQA it is typically a few GB at f16 (can be halved with `OLLAMA_KV_CACHE_TYPE=q8_0` + flash attention); hybrid-attention models (Qwen3.5+/Qwen3-Next lines) use less. Verify with `ollama ps` after a 32k request.
- With a 56 GB wired limit: coder-next (51) leaves ~5 GB — nothing else fits. Without coder-next, comfortable pairs: chat MoE (18–22) + reviewer (17) + KV ≈ 40–45 GB; or research 35B-A3B (22) + chat (18) ≈ 40 GB + KV.
- Practical options to present to the owner: (1) keep the current pairing and accept a model swap per review (cost: load time each swap — measure); (2) run reviews with a small judge (e.g. a ~8B thinking model — CodeJudgeBench found Qwen3-8B thinking beats 70B judge-tuned models) that fits beside coder-next; (3) switch the job model to a ~20 GB coder (Laguna XS 2.1 / Qwen3.8 / Qwen3.6-27B) so judge + job co-reside.

### Concrete shortlist (tags: confirmed = seen in sources or installed; unverified = needs `ollama pull` check)
- **(a) Review/judge:** keep `qwen3.8:27b` but test thinking ON (or reasons-first schema) — installed; trial a different family: Gemma 4 26B-A4B / 31B (tag unverified, likely `gemma4:*`), `devstral-small-2` (confirmed tag), `gpt-oss:20b` (confirmed tag, supports think levels); for co-residence with coder-next, a small thinking judge such as `qwen3:8b` (confirmed tag; same family caveat). Avoid abliterated builds for judging.
- **(b) Code chat:** `qwen3-coder:30b` (keep), `laguna-xs-2.1` (confirmed tag, trial), Gemma 4 26B-A4B (trial), `devstral-small-2` to replace `devstral:24b`.
- **(c) Research:** `qwen3.6:35b-a3b` (installed; in-family upgrade from 3.5), `qwen3.8:27b` for quality-over-speed, Gemma 4 26B-A4B as a different-family option.

### Gaps
- No measured KV-cache sizes at 32k for these specific models on Ollama; no measured model-swap load times on this Mac.
- Laguna XS 2.1, Gemma 4 and Devstral Small 2 Ollama tags/sizes come from secondary blogs; confirm on ollama.com/library before pulling.
- morphllm.com "Best Ollama Models (October 2026)" page returned HTTP 429 and could not be read.
