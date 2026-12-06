# Local models and serving for agentic coding on an M1 Max 64 GB (as of October 2026)

Research date: 2026-10-07. Data dated before mid-2026 is marked **[older]**. Many "best local LLM 2026" pages are SEO aggregators with estimated (not measured) numbers; these are flagged where used. Primary sources (Hugging Face model cards, Qwen/Ollama blogs, GitHub issues, llama.cpp discussions) are preferred.

## 1. Which open-weight coding/agentic models fit in ~64 GB and how do they score?

### Takeaway
The current Qwen line dominates the "fits in 64 GB" class: **Qwen3.8-27B (dense, Aug 2026)** is the strongest-scoring model that fits, but dense 27B decodes slowly on M1 Max; **Qwen3.6-35B-A3B (MoE, Apr 2026)** is the best speed/quality balance and is a drop-in upgrade over the Qwen3.5-35B-A3B already in use; **Qwen3-Coder-Next (80B-A3B, non-thinking only)** fits at 3-4 bit, is fast, and avoids the thinking-latency problem entirely, at lower benchmark scores. gpt-oss-120b does not fit in 64 GB.

### Cited Findings
**Qwen3.8-27B (dense, hybrid attention, released 14 Aug 2026, Apache 2.0)**
- Released on Hugging Face 14 Aug 2026 under Apache 2.0; 27B dense, vision-language, 262,144 native context extensible to ~1M; 55.57 GB of BF16 safetensors — [orcarouter.ai](https://www.orcarouter.ai/blog/qwen-3-8-27b-huggingface); [HF model card](https://huggingface.co/Qwen/Qwen3.8-27B)
- Architecture: 64 layers as 16 × (3 × Gated DeltaNet + 1 × Gated Attention); full-attention layers have 24 Q / 4 KV heads; trained with multi-token prediction (MTP) — [HF model card](https://huggingface.co/Qwen/Qwen3.8-27B)
- Scores (Qwen-reported): SWE-bench Pro 61.7 (vs Qwen3.6-27B 53.5; evaluated with Claude Code harness), Terminal-Bench 2.1 73.0 (vs 63.4), LiveCodeBench v6 90.3 (vs 83.9), DeepSWE 1.1 42.2 (vs 13.3), IFBench 79.5 (vs 69.1) — [HF model card](https://huggingface.co/Qwen/Qwen3.8-27B)
- Thinking is on by default; disable with `enable_thinking: False` in chat_template_kwargs; reasoning effort levels `xhigh` (default) / `medium` / `low`; `preserve_thinking` on by default — [HF model card](https://huggingface.co/Qwen/Qwen3.8-27B)
- Only the 27B dense size is documented for Qwen3.8 (no MoE A3B variant found) — [HF model card](https://huggingface.co/Qwen/Qwen3.8-27B)
- A third-party guide recommends Qwen3.8-27B as the default for 64 GB Macs (4-bit ≈ 18 GB) — [zachrattner.com](https://zachrattner.com/projects/ai-mac-cluster/coding-models)

**Qwen3.6-35B-A3B (MoE, 35B total / 3B active, April 2026)**
- SWE-bench Verified 73.4, SWE-bench Multilingual 67.2, SWE-bench Pro 49.5, Terminal-Bench 2.0 51.5, LiveCodeBench v6 80.4; 262K native context; outperforms Qwen3.5-35B-A3B on most coding/agentic tasks — [HF model card](https://huggingface.co/Qwen/Qwen3.6-35B-A3B)
- Recommended sampling: thinking/coding temp 0.6, top_p 0.95, top_k 20, presence 0.0; non-thinking temp 0.7, top_p 0.8, top_k 20, presence 1.5; tool parser `qwen3_coder`; `preserve_thinking: True` retains past reasoning to "improve consistency in agentic scenarios and reduce token consumption" — [HF model card](https://huggingface.co/Qwen/Qwen3.6-35B-A3B)

**Qwen3.6-27B (dense, 2026)**
- SWE-bench Verified 77.2, beating Qwen3.5-397B-A17B (76.2) — [Qwen blog](https://qwen.ai/blog?id=qwen3.6-27b); [llmcheck.net](https://llmcheck.net/blog/qwen-4-coder-review/)
- SWE-bench Pro 53.5, Terminal-Bench 2.1 63.4, LiveCodeBench v6 83.9 (as comparison column on Qwen3.8 card) — [HF Qwen3.8 card](https://huggingface.co/Qwen/Qwen3.8-27B)

**Qwen3-Coder-Next (80B total / 3B active MoE, non-thinking only) [older: early 2026]**
- 80B total / 3B active; 512 experts, 10 active; hybrid 12 × (3 × DeltaNet-MoE + 1 × Attention-MoE); 262K context; **"supports only non-thinking mode and does not generate `<think></think>` blocks"**; tool parser `qwen3_coder` — [HF model card](https://huggingface.co/Qwen/Qwen3-Coder-Next). (The card summary returned a release date of "Feb 3, 2025", which conflicts with it post-dating Qwen3.5; it is most likely Feb 2026 — treat date as unverified.)
- SWE-bench Verified 70.6, SWE-bench Pro 44.3, Terminal-Bench 2.0 36.2 — [HF model card](https://huggingface.co/Qwen/Qwen3-Coder-Next)
- Needs ~43 GB at 4-bit; recommended for 64 GB machines — [llmcheck.net](https://llmcheck.net/blog/qwen-4-coder-review/); Kilo calls it "the best local LLM if you have ... a 64GB Mac" and notes it is trained to run inside Kilo — [Kilo blog](https://blog.kilo.ai/p/the-best-local-coding-models-for)

**Other candidates**
- Devstral Small 2 (24B dense, Mistral, Dec 2025, Apache 2.0) **[older]**: SWE-bench Verified 68.0 at launch; 256K context; later revision reported as SWE-bench Verified 72.2, Multilingual 61.3, Terminal-Bench 2 32.6 (vs 68.0 / 55.7 / 22.5 at launch) — [HF model card](https://huggingface.co/mistralai/Devstral-Small-2-24B-Instruct-2512); [Mistral announcement](https://mistral.ai/news/devstral-2-vibe-cli/). Note: the 72.2 figure came via search snippet of the HF card; not independently re-verified.
- KAT-Coder-V2.5 (Kwaipilot, 35B-A3B, July 2026): SWE-bench Verified 69.4, ~20 GB — [llmcheck.net](https://llmcheck.net/blog/qwen-4-coder-review/) (secondary source)
- "Laguna XS 2.1" (33B/3B MoE agentic coder, ~36 GB at Q8, 256K) is named by one aggregator — [kilo search snippet / aggregator](https://blog.kilo.ai/p/the-best-local-coding-models-for); not verified against a primary model card.
- No "Qwen 4 Coder" open weights exist as of Aug 2026; the open coding Qwens are Qwen3.6-27B, Qwen3.6-35B-A3B and Qwen3-Coder-Next — [llmcheck.net](https://llmcheck.net/blog/qwen-4-coder-review/)
- gpt-oss-120b: MXFP4 weights load at ~65.4 GB, exceeding 64 GB; "comfortably runs from 96 GB" — [modelpiper](https://modelpiper.com/fit/openai-gpt-oss-120b); [openclawdc](https://openclawdc.com/blog/best-local-llm-mac-studio/)
- Frontier open models (GLM-5.3 753B-A40B, DeepSeek V4 Flash 284B-A13B) need 90-425 GB even at 2-4 bit — out of reach for 64 GB — [zachrattner.com](https://zachrattner.com/projects/ai-mac-cluster/coding-models)

### Inferences
- For this machine, the realistic shortlist is: Qwen3.6-35B-A3B (fast generalist, thinking optional), Qwen3-Coder-Next (fast, never thinks, highest-capacity coder that fits), Qwen3.8-27B (best scores, slow dense decode — suitable for low-token-volume roles like planner/reviewer), and Devstral Small 2 (non-Qwen second opinion for review diversity).
- Benchmark numbers are almost all vendor-reported with vendor harnesses; cross-model comparisons (e.g. SWE-bench Pro run in Claude Code for Qwen3.8) are not apples-to-apples.
- Because Qwen3-Coder-Next is non-thinking by design, it directly addresses the measured 40-100 s thinking latency on routine tool calls.

### Gaps
- No independent (non-vendor) SWE-bench/Terminal-Bench leaderboard entries were retrieved for these local models; Aider polyglot and BFCL numbers for Qwen3.6/3.8/Coder-Next were not found in the time available.
- GLM-4.5/4.6 Air, Seed-OSS-36B, Nemotron, Gemma 4 31B coding scores were not checked in detail (Qwen3.6 card claims wins over Gemma 4 variants on most coding tasks — [HF](https://huggingface.co/Qwen/Qwen3.6-35B-A3B)).

## 2. Real-world decode and prefill speeds on M1 Max

### Takeaway
M1 Max has ~400 GB/s bandwidth but weak GPU compute, so **prefill is its bottleneck**: roughly 300-530 tok/s for 3B-active MoE / 7B dense, i.e. a 30K-token cold context costs ~1-2 minutes before the first output token. Decode for 3B-active MoE is ~30-45 tok/s; dense 27B would be roughly 10-15 tok/s. Prompt-cache reuse is therefore essential.

### Cited Findings
- llama.cpp reference bench, LLaMA-7B **[older, but hardware is fixed]**: M1 Max 32-core Q4_0 PP512 530 tok/s, TG128 61 tok/s; Q8_0 PP 537 / TG 40; F16 PP 600 / TG 23. M1 Max 24-core Q4_0 PP 400 / TG 55. For comparison M4 Max 40-core Q4_0 PP 886 / TG 83 — [llama.cpp discussion #4167](https://github.com/ggml-org/llama.cpp/discussions/4167)
- Measured, oMLX on M1 Max 24-core 64 GB, Qwen3-Coder-Next 3-bit (12 Mar 2026): PP 278 tok/s @1K, 320 tok/s @4K; TG 41.2 / 39.1 tok/s; peak memory 33.8 GB; TTFT 3.7 s; batch-4 aggregate 68.3 tok/s — [oMLX benchmark](https://omlx.ai/benchmarks/1bzkehan)
- Estimated (not measured) for M1 Max 64 GB: Qwen3.6-35B-A3B ~31 tok/s (33.3 GB), Qwen3.5-35B-A3B ~33 tok/s, Qwen3.6-27B dense ~8.6 tok/s — [willitrunai.com](https://willitrunai.com/macs/m1-max-64gb) (site states figures are "approximations based on mathematical models")
- Dense 18 GB model on a 273 GB/s Mac mini "tops out around 15 tokens per second" — [zachrattner.com](https://zachrattner.com/projects/ai-mac-cluster/coding-models)
- Ollama's MLX engine (0.19 preview, 30 Mar 2026): Qwen3.5-35B-A3B NVFP4 prefill 1,154→1,810 tok/s, decode 58→112 tok/s — but measured on **M5-series** chips using GPU Neural Accelerators, which M1 Max lacks — [Ollama blog](https://ollama.com/blog/mlx)
- Secondary report: MLX advantage over llama.cpp is ~10-25% on most models and "collapses at 27B+ dense" due to bandwidth saturation — [runaihome.com](https://runaihome.com/blog/ollama-v030-mlx-stable-upgrade-2026/) (secondary; article contains model-name errors, treat with caution)

### Inferences
- The user's observed 35-45 tok/s decode for Qwen3.5-35B-A3B matches the measured ~40 tok/s for 3B-active MoE on M1 Max; expect Qwen3.6-35B-A3B and Qwen3-Coder-Next to decode at a similar rate.
- Prefill estimate: at ~300-500 tok/s, re-reading 20K tokens ≈ 40-65 s; 60K ≈ 2-3+ min (and prefill tok/s typically falls as context grows). Harness design should keep stable prefixes (system prompt, tool schemas, file contents) at the front and append-only histories so the KV cache can be reused.
- Dense Qwen3.8-27B at 4-bit (~16-18 GB) is bandwidth-bound to roughly 15-20 tok/s theoretical max on 400 GB/s, and its prefill will be several times slower than 3B-active MoE (compute scales with total dense params). MTP speculative decoding (Qwen3.6/3.8 support it in llama.cpp per [mer.vin](https://mer.vin/2026/05/run-qwen-3-6-mtp-in-llama-cpp-faster-local-inference-with-built-in-speculative-decoding/)) may help decode but not prefill.

### Gaps
- No measured M1 Max prefill numbers at 32K-128K context for Qwen3.6/3.8 were found; this should be measured locally with `llama-bench -p 4096,16384,32768` or Ollama timing fields (`prompt_eval_duration`).
- No measured M1 Max numbers for Qwen3.8-27B were found.

## 3. Tool-calling reliability with local serving

### Takeaway
Qwen 3.5/3.6 + Ollama native tools has a documented history of breakage: tool calls emitted inside thinking, malformed XML tool-call wrappers causing HTTP 500s, and empty outputs when thinking + tools combine. Non-thinking mode, a tolerant client-side fallback parser, and/or a non-thinking model (Qwen3-Coder-Next) are the main mitigations.

### Cited Findings
- Ollama #16383 (Ollama 0.24.0): Qwen3.6 intermittently violates its own tool-call XML template (stray `</function>`, old `</function_invocation>` wrappers); Ollama's parser returns 500 "expected element type <function> but have <parameter>"; failures cluster in multi-turn conversations with long history; fix PR #16398 was open — [GitHub](https://github.com/ollama/ollama/issues/16383)
- Ollama #14601: two bugs in how Ollama builds Qwen3 prompts when tools are passed via `/api/chat` `tools`, plus a thinking soft-switch issue — [GitHub](https://github.com/ollama/ollama/issues/14601)
- Ollama #10976 **[older]**: "Thinking + tools + qwen3 = empty output" — [GitHub](https://github.com/ollama/ollama/issues/10976); Ollama #15891: tool calling fails or is inconsistent with Qwen models — [GitHub](https://github.com/ollama/ollama/issues/15891)
- With Ollama, qwen3.5:9b and qwen3.5:35b-a3b "frequently produce reasoning/thinking text but fail to execute structured tool calls", malformed `<tool_call>` — [zeroclaw #3079](https://github.com/zeroclaw-labs/zeroclaw/issues/3079)
- LM Studio: qwen3.6-35b-a3b tries to call tools inside `<think>`; template fix proposed — [lmstudio #2045](https://github.com/lmstudio-ai/lmstudio-bug-tracker/issues/2045)
- Middleware: LiteLLM drops Ollama tool_calls when a `thinking` field is present — [LiteLLM #18922](https://github.com/BerriAI/litellm/issues/18922); Codex App does not execute Qwen3.6 tool calls via Ollama — [openai/codex #51077](https://github.com/openai/codex/issues/51077)
- Qwen recommends the `qwen3_coder` XML tool parser for Qwen3.6 and Qwen3-Coder-Next (vLLM/SGLang) — [HF Qwen3.6](https://huggingface.co/Qwen/Qwen3.6-35B-A3B); [HF Coder-Next](https://huggingface.co/Qwen/Qwen3-Coder-Next)
- Quantisation amplifies existing tool-call failure modes (tool-name hallucination, entity errors) by up to 2.5× in volume on τ²-bench, hidden by the benchmark's error budget; a targeted error-repair prompt removed the damage — [arXiv 2607.27275](https://arxiv.org/abs/2607.27275)

### Inferences
- For the harness: (a) turn thinking off (or effort `low`) for worker tool-call turns; (b) keep a fallback that parses `<tool_call>`/`<function=...>` XML from raw content when Ollama's parser fails or returns 500, and retry; (c) consider Ollama structured outputs (`format` with JSON schema) for single-shot decisions (planner/reviewer verdicts) since grammar-constrained output sidesteps the tool parser; (d) validate every tool call against schema and feed back a repair message — consistent with the arXiv finding that repair prompts recover quantisation damage.
- Pin and test the Ollama version; check whether #16398 landed in 0.32.x before relying on native tools.

### Gaps
- No quantitative tool-call accuracy comparison (native tools vs `format` JSON schema vs GBNF) for these models was found; BFCL scores for Qwen3.6/3.8 not retrieved. Status of Ollama #16383 in 0.32.x unverified.

## 4. Context length, KV cache and prompt caching

### Takeaway
Ollama auto-sets context to 256K on ≥48 GB machines, so on this Mac the num_ctx-truncation pitfall of old (2K default) is mostly gone, but memory is reserved accordingly. Qwen3.5+/3.6/3.8 hybrid DeltaNet models have small KV caches (only 1 in 4 layers is full attention with 2-4 KV heads), making 64K-128K context affordable in memory; the real limit is prefill time. Ollama's MLX engine added prefix/checkpoint cache reuse in 2026.

### Cited Findings
- Ollama default context: <24 GB VRAM → 4K; 24-48 GB → 32K; ≥48 GB → 256K. Set via `OLLAMA_CONTEXT_LENGTH`; Ollama recommends ≥64K for agents/coding tools; `ollama ps` shows allocated context and GPU/CPU split — [Ollama docs](https://docs.ollama.com/context-length)
- Ollama MLX engine caching: cache reuse across conversations, "intelligent checkpoints" (snapshots at strategic prompt positions), smarter eviction keeping shared prefixes — [Ollama blog](https://ollama.com/blog/mlx); MLX became default on Apple Silicon in v0.30 (13 May 2026), requires >32 GB unified memory, and 0.30.8 "improved prompt caching for better KV-cache reuse" — [runaihome.com](https://runaihome.com/blog/ollama-v030-mlx-stable-upgrade-2026/) (secondary)
- Qwen3.8-27B: 16 of 64 layers are full attention with 4 KV heads; the rest are Gated DeltaNet (fixed-size recurrent state) — [HF](https://huggingface.co/Qwen/Qwen3.8-27B). Qwen3-Coder-Next: 12 of 48 layers full attention — [HF](https://huggingface.co/Qwen/Qwen3-Coder-Next)
- A llama.cpp setup for Qwen3.6-35B-A3B runs 256K context with Q8 KV and needed an "upstream-derived hybrid checkpoint fix for long agent sessions" — [numsu GitHub](https://github.com/numsu/Qwen3.6-A3B-8GB-llama.cpp)
- `preserve_thinking` retains prior reasoning to reduce token consumption in agent loops (Qwen3.6); on by default in Qwen3.8 — [HF 3.6](https://huggingface.co/Qwen/Qwen3.6-35B-A3B); [HF 3.8](https://huggingface.co/Qwen/Qwen3.8-27B)

### Inferences
- KV estimate for Qwen3.8-27B (assuming head_dim 256, FP16): 2 × 16 layers × 4 heads × 256 × 2 B ≈ 64 KiB/token → ~2 GiB at 32K, ~4 GiB at 64K, ~8 GiB at 128K. Head_dim is an assumption, not from the card. This is far below a standard dense transformer of the same size.
- Hybrid recurrent layers complicate prefix caching: the DeltaNet state can't be truncated to an arbitrary prefix, which is why servers rely on "checkpoints" (Ollama MLX) or checkpoint fixes (llama.cpp). Editing earlier messages in history (e.g. rewriting a system prompt per turn) will force a full re-prefill — the harness should keep history append-only.
- Changing num_ctx/options between requests causes Ollama to reload the model; keep options constant per model.

### Gaps
- No measured long-context quality degradation (e.g. RULER at 64K/128K) for Qwen3.6/3.8 found. Whether Ollama 0.32 KV quantisation (`OLLAMA_KV_CACHE_TYPE`) applies on the MLX path was not verified. llama.cpp `--cache-reuse` / slot save behaviour with hybrid models not verified.

## 5. Model swapping cost and multi-model role split

### Takeaway
With ~64 GB, two 3B-active MoE models at 4-bit (~20-22 GB each) plus a modest KV budget can be co-resident; one large (Coder-Next ~34-43 GB) plus one small model is also feasible. A full swap means re-reading 20-40 GB from SSD plus losing the prompt cache — the cache loss (re-prefill) likely costs more than the disk read.

### Cited Findings
- Qwen3-Coder-Next 3-bit peak memory 33.8 GB on M1 Max — [oMLX](https://omlx.ai/benchmarks/1bzkehan); ~43 GB at 4-bit — [llmcheck.net](https://llmcheck.net/blog/qwen-4-coder-review/)
- Qwen3.6-35B-A3B ~33 GB and Qwen3.6-27B ~30-32 GB footprint estimates for M1 Max 64 GB — [willitrunai.com](https://willitrunai.com/macs/m1-max-64gb) (estimates); Qwen3.8-27B 4-bit ≈ 18 GB, Qwen3-Coder-30B 4-bit ≈ 19 GB — [zachrattner.com](https://zachrattner.com/projects/ai-mac-cluster/coding-models)
- Models that nominally fit can spill to CPU when other apps use memory; fix by capping context or smaller quant — [runaihome.com](https://runaihome.com/blog/ollama-v030-mlx-stable-upgrade-2026/)

### Inferences
- macOS by default limits GPU-wired memory to roughly 75% of RAM (~48 GB on 64 GB) unless raised via `iogpu.wired_limit_mb` (commonly cited; not re-verified here) — so plan for ~45-48 GB total model+KV.
- Practical split: Qwen3-Coder-Next (worker, non-thinking) alone, OR Qwen3.6-35B-A3B as single generalist with thinking toggled per role (planner: thinking on/medium; worker: thinking off; reviewer: thinking on). One generalist with per-request thinking control avoids swaps entirely and keeps one prompt cache warm.

### Gaps
- No measured cold-load times for 20-40 GB models on M1 Max SSD found; should be measured locally (`ollama run` with `load_duration` field). Unsourced expectation: several seconds to tens of seconds depending on page cache state.

## 6. Recommended quantisations for coding

### Takeaway
Evidence suggests 4-bit is acceptable for agentic coding when the harness validates and repairs tool calls, but quantisation amplifies existing failure modes; prefer Q5/Q6 or 8-bit for the smaller dense models where memory allows, and 4-bit (or 3-bit if needed) for large MoE.

### Cited Findings
- τ²-bench, two model families at 16/8/4-bit: no statistically significant task-score change, but failure volume amplified up to 2.5× (+17.6 points/task); with a 2-error budget a 17-point gap re-emerges — [arXiv 2607.27275](https://arxiv.org/abs/2607.27275)
- Claimed 5-15% coding-benchmark drop for Q4_K_M vs FP16, Q8_0 near-lossless — [sitepoint / willitrunai via search](https://www.sitepoint.com/q4-vs-q6-vs-q8-quantization-local-llms/) (secondary, not primary measurement)
- NVFP4 in Ollama MLX path aims to "maintain model accuracy while reducing memory bandwidth" and match production — [Ollama blog](https://ollama.com/blog/mlx); hand-quantised Gemma 4 QAT loses accuracy, use official tags — [runaihome.com](https://runaihome.com/blog/ollama-v030-mlx-stable-upgrade-2026/)
- Q4 vs Q8 on llama.cpp M1 Max: Q8 decode is ~35% slower (40 vs 61 tok/s on 7B) with near-identical prefill — [llama.cpp #4167](https://github.com/ggml-org/llama.cpp/discussions/4167)

### Inferences
- For 3B-active MoE models, decode is cheap so Q6_K/Q8 (≈ 30-37 GB for 35B-A3B) is affordable for quality-sensitive roles; for Coder-Next (80B) only 3-4 bit fits.
- NVFP4's hardware advantage is on M5 neural accelerators; on M1 Max the benefit is mainly memory, not speed (inference).

### Gaps
- No primary measured SWE-bench/Aider deltas per quant for Qwen3.6/3.8/Coder-Next found; Unsloth dynamic-quant evaluations were not retrieved.
