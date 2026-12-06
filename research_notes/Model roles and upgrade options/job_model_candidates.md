# Job model candidates: open-weight local models for autonomous agentic coding on M1 Max 64 GB (October 2026)

Context for the reader: the "job model" runs autonomous multi-turn TS (cucumber) and Python (behave) coding jobs under Ollama 0.32.14, num_ctx 32768, thinking OFF, num_predict 4096, at most 12 turns and 8 minutes per task. Current: `qwen3-coder-next:latest` (51-52 GB). Fallback: `qwen3.6:35b-a3b`. A 17 GB reviewer model may be loaded alongside.

Research budget note: 15 tool calls. Most benchmark numbers found are vendor-reported. Independent, like-for-like runs on M1 Max were rare. Gaps are flagged.

## Q1. Which open-weight coding/agentic models lead as of late 2026, on which benchmarks?

### Takeaway
The overall open-weight leaders (DeepSeek V4 Pro, MiniMax M3, Kimi K2.6/K2.7, Beam 1.0, MiMo-V2.6-Flash, Inkling-Small) all score about 80%+ on SWE-bench Verified, but none fits in 64 GB. In the "fits in 64 GB" class, the leaders are the Qwen family: Qwen3.8-27B (dense) on vendor numbers, and Qwen3.6-35B-A3B and Qwen3-Coder-Next among the MoE models. Then come Cohere North Mini Code 1.0, Poolside Laguna XS 2.1, KAT-Coder-V2.5-Dev (a Qwen3.6-35B-A3B fine-tune), Devstral Small 2 and GLM-4.7-Flash.

### Cited Findings
**Frontier open-weight (too large for 64 GB, for context only)**
- llm-stats lists Beam 1.0 (Reflection AI) as the top open model on SWE-bench Verified at 81.6% — [llm-stats](https://llm-stats.com/benchmarks/swe-bench-verified)
- Vellum's open leaderboard: DeepSeek V4 Pro 80.6%, MiniMax M3 80.5%, Kimi K2.6 80.2%, plus an undated Kimi K3 entry at 84.3% — [Vellum](https://www.vellum.ai/open-llm-leaderboard). Sources disagree on who leads among the open models. Steel (indexed about 5 months ago) names MiniMax M2.5 at 80.2% — [Steel](https://leaderboard.steel.dev/leaderboards/swe-bench-verified/)
- MiMo-V2.6-Flash needs at least 170 GB. Kimi K2.7 Code (1T) needs about 512 GB at 3-bit. Inkling-Small (276B-A12B) is 87.9 GB even at UD-Q2_K_XL (SWE-V 80.2, SWE-Pro 55.9 at full precision) — [LLMCheck, updated 2026-10-18](https://llmcheck.net/blog/best-local-llm-for-coding-mac/)

**Fits in 64 GB (vendor-reported unless noted)**
| Model | Arch | Ollama size | SWE-bench Verified | SWE-bench Pro | Terminal-Bench | LiveCodeBench | Source |
|---|---|---|---|---|---|---|---|
| Qwen3.8-27B (released 2026-08-14) | dense 27B | 18 GB (Q4), 30 GB q8_0, 56 GB bf16 | not published | 61.7 (Claude Code harness) | TB 2.1: 73.0 | v6: 90.3 | [DataNorth](https://datanorth.ai/news/alibaba-releases-qwen3-8-27b), [DevelopersDigest](https://www.developersdigest.tech/blog/qwen-3-8-27b-local-agentic-coding-2026) |
| Qwen3.6-27B (predecessor) | dense 27B | ~16.8 GB Q4_K_M | 77.2 | 53.5 | TB 2.1: 63.4 | v6: 83.9 | [LLMCheck](https://llmcheck.net/blog/best-local-llm-for-coding-mac/), [DataNorth](https://datanorth.ai/news/alibaba-releases-qwen3-8-27b) |
| Qwen3.6-35B-A3B | MoE 35B / 3B active | 23-24 GB default, 39 GB q8_0 | 73.4 (Qwen scaffold, thinking ON) | 49.5 | TB 2.0: 51.5 | n/a | [LLMCheck](https://llmcheck.net/blog/best-local-llm-for-coding-mac/), [Together](https://www.together.ai/models/qwen3-6-35b-a3b-fp8) |
| Qwen3-Coder-Next | MoE 80B / 3B active | 52 GB Q4_K_M | 70.6 (SWE-Agent); 71.1 mini-SWE-agent; 71.3 OpenHands; Together lists 74.2 | 44.3 | TB 2.0: 36.2 | n/a | [arXiv 2603.00729](https://arxiv.org/html/2603.00729v1), [Analytics Vidhya](https://www.analyticsvidhya.com/blog/2026/02/qwen3-coder-next/), [vpsranking](https://vpsranking.com/ai/model/qwen/), [Together](https://together.ai/models/qwen3-coder-next) |
| Qwen3-Coder-Next, independent run | same | | 67.6 (Uni-Agent, Avg@4, 300 turns, 128K) | | | | [Uni-Agent docs](https://uni-agent.readthedocs.io/en/latest/benchmark/inference.html) |
| KAT-Coder-V2.5-Dev (Kwaipilot, Qwen3.6-35B-A3B fine-tune) | MoE 3B active | 21.4 GB Q4_K_M | 69.4 (Claude Code run; base model scored 64.4 in the same run) | 46.0 | | | [LLMCheck](https://llmcheck.net/blog/best-local-llm-for-coding-mac/) |
| North Mini Code 1.0 (Cohere, 2026-06-09) | MoE 30.5B / 3B active | 19 GB | 67.6 (SWE-agent v1.1.0, mean of 3 seeds) | 40.2 | | | [LLMCheck](https://llmcheck.net/blog/best-local-llm-for-coding-mac/) |
| Devstral Small 2 (Mistral) | dense 24B | | 68.0 | | TB 2: 22.5 | | [How2Shout](https://www.how2shout.com/ai/best-local-coding-model.html), [Atomic Chat](https://atomic.chat/blog/guides/best-local-llm-32gb) |
| Laguna XS 2.1 (Poolside, 2026-07-02) | MoE 33B / 3B active | ~36 GB at Q8 | chart did not render | chart did not render | "stronger terminal-style" (no number) | | [Poolside blog](https://poolside.ai/blog/introducing-laguna-xs-2-1); SWE-bench Multilingual 63.1 (+5.4 over XS.2) |
| GLM-4.7-Flash (Z.ai) | MoE 30B / 3B active | | 59.2 | | | v6: 64.0 | [Omid Saffari](https://omidsaffari.com/blog/best-local-ai-models-for-coding) |
| Nemotron 3.5 Lightning (NVIDIA) | hybrid MoE 30B / 3B active | | 51.56 | | | | [How2Shout](https://how2shout.com/ai/best-local-coding-model.html) |
| MiMo-V2.6-Distill-Qwen-9B | dense 9.4B | 5.84 GB Q4_K_M | 61.1 | 44.6 | | | [LLMCheck](https://llmcheck.net/blog/best-local-llm-for-coding-mac/) (Xiaomi calls it a research checkpoint) |

- Qwen3.8-27B's SWE-bench Pro 61.7 combines Qwen's own harness run with Opus's officially reported score. As of 2026-08-15 there was no independent evaluation — [DataNorth](https://datanorth.ai/news/alibaba-releases-qwen3-8-27b), [LetsDataScience](https://letsdatascience.com/news/alibaba-releases-qwen38-27b-for-local-ai-workloads-ce2a4a89)
- Community scepticism: on GLM-4.7, one Hacker News user said "the benchmarks lie" (fine on simple tasks, far from Sonnet) — [HN](https://news.ycombinator.com/item?id=46679872)
- One October 2026 guide still names Qwen3-Coder-Next as the dedicated 64 GB coding model — [LLMCheck](https://llmcheck.net/blog/best-local-llm-for-coding-mac/)

### Inferences
- On vendor numbers, Qwen3-Coder-Next (Feb 2026) has been overtaken by smaller and newer Qwen models. Qwen3.6-35B-A3B leads it on SWE-V by about 3 points and on Terminal-Bench 2.0 by about 15 points, at less than half the memory. Qwen3.8-27B also leads it, but by an amount that is hard to state because the scores sit on different benchmark versions. Terminal-Bench is the benchmark closest to "run commands, read failures, iterate", which is what the red-green gate demands, and Qwen3-Coder-Next is weakest there (36.2).
- Caveat: Qwen3.6-35B-A3B's 73.4 is a thinking-ON score. Thinking is OFF in our setup, so the advantage may shrink.

### Gaps
- No Aider polyglot, BFCL or tau-bench numbers were found for any of these 2026 models within budget.
- gpt-oss-20b, Gemma 4 (26B-A4B, 31B), Seed-Coder and Nemotron 3 33B (the installed `nemotron3:33b`): no 2026 agentic-coding scores found. Gemma 4 has only speed estimates (below).
- Laguna XS 2.1's SWE-V, SWE-Pro and TB numbers: the blog chart rendered as placeholders.
- There is no official Oct-2026 SWE-bench snapshot. The aggregators conflict.

## Q2. What fits in 64 GB at 32k context, and realistic M1 Max speeds? Is the 51-52 GB Qwen3-Coder-Next too tight with the 17 GB reviewer?

### Takeaway
On a 64 GB Mac, macOS by default lets the GPU wire only about 48 GiB. Qwen3-Coder-Next at 52 GB (about 48.4 GiB) is right at that ceiling before any KV cache is counted. Adding a 17 GB reviewer cannot fit in GPU memory at the same time: the total is about 69 GB, more than the machine's physical RAM. So Qwen3-Coder-Next is too tight for co-residency. The 3B-active MoEs at 19-24 GB (Qwen3.6-35B-A3B, North Mini Code, KAT-Coder) leave room for the reviewer.

### Cited Findings
- 64 GB Mac: "about 48GiB available to the GPU"; 48 GB Mac: GPU sees about 36 GiB. If the context is too large for memory, Ollama spills to CPU and slows "to a crawl" — [Zach Rattner](https://zachrattner.com/projects/ai-mac-cluster/agentic-coding)
- The default cap can be raised with `sudo sysctl iogpu.wired_limit_mb=57344` (56 GB). It takes effect immediately. Sources conflict on whether it survives a reboot. Advice is to leave 8-16 GB for macOS. Apple does not support the change — [InsiderLLM Ollama Mac guide](https://insiderllm.com/guides/ollama-mac-setup-optimization/), [ivanopcode devnote](https://github.com/ivanopcode/devnote-override-macos-metal-vram-cap)
- An M1 Max 64 GB user still froze with 56 GB wired while running a 34 GB model at 256K context. The cause was the KV cache — [Classmethod](https://dev.classmethod.jp/en/articles/trying-deepmind-gemma4-31b-in-local-machine) (via search summary)
- Qwen3-Coder-Next: Ollama Q4_K_M is 52 GB, so "64 GB is the practical floor" — [LLMCheck](https://llmcheck.net/blog/best-local-llm-for-coding-mac/). Unsloth UD-Q4_K_XL needs about 46 GB. Q8 is about 85 GB. At least 3-bit is recommended, and UD-IQ3_XXS "comes close to BF16 on Aider Polyglot" — [Unsloth](https://unsloth.ai/docs/models/qwen3-coder-next)
- **Measured on M1 64 GB (one user, anecdotal):** Qwen3-Coder-Next 4-bit on MLX: 320 tok/s prefill, 42 tok/s generation at 0-5k context, dropping as context grows. On newer llama.cpp: prefill 420 tok/s, generation 25 tok/s, still 22-23 tok/s at 50k context — [HN](https://news.ycombinator.com/item?id=47093980)
- An aggregator lists M1 Max 64 GB at 19.4 tok/s at Q4_K_M with the note "Offloads". This looks like an estimate — [willitrunai](https://willitrunai.com/models/qwen-3-coder-next)
- Qwen3.6-35B-A3B: 118 tok/s on M5 Max (llama.cpp Q4_K_M); q8_0 92.9 tok/s on M5 Max; 64 tok/s on M6 Mac mini 32 GB — [LLMCheck](https://llmcheck.net/blog/best-local-llm-for-coding-mac/). On M4 Max (Q4): Ollama 40-50 tok/s, MLX 45-55 tok/s — [InsiderLLM Mac guide](https://insiderllm.com/guides/best-local-llms-mac-2026/)
- Qwen3.8-27B dense: about 9 tok/s on M6 Mac mini 24 GB; about 15 tok/s (power-save) / 30 tok/s (performance) on M5 Max 48 GB — [LLMCheck](https://llmcheck.net/blog/best-local-llm-for-coding-mac/), [DevelopersDigest](https://www.developersdigest.tech/blog/qwen-3-8-27b-local-agentic-coding-2026). Qwen3.6-27B Q4_K_M: 25.57 tok/s on Simon Willison's Mac (chip unstated). Tier estimate for 27B Q4: 18-28 tok/s, and 12-22 tok/s for Q6/Q8 — [InsiderLLM](https://insiderllm.com/guides/best-local-llms-mac-2026/)
- Qwen3.8-27B "uses more KV-cache memory per token than Gemma 4" and "degrades more under quantization than some peers" — [DevelopersDigest](https://www.developersdigest.tech/blog/qwen-3-8-27b-local-agentic-coding-2026)
- Laguna XS 2.1 stores its KV cache in FP8 and uses mixed sliding-window and global attention. It runs on a 36 GB Mac — [Poolside](https://poolside.ai/blog/introducing-laguna-xs-2-1), [search summary of model card](https://huggingface.co/Fdxyra/Laguna-XS-2.1)
- MLX generates about 40% faster than Ollama on dense 4-bit models. The advantage disappears at 8-bit and reverses on MoE — [Zach Rattner](https://zachrattner.com/projects/ai-mac-cluster/agentic-coding)
- Ollama's default context is 4096. The advice is `OLLAMA_CONTEXT_LENGTH=32768` for agents — [LLMCheck](https://llmcheck.net/blog/best-local-llm-for-coding-mac/)

### Inferences
- **The memory sums (52 GB is decimal GB, about 48.4 GiB):** Qwen3-Coder-Next plus its 32k KV cache, plus a 17 GB reviewer, comes to about 70+ GB. The machine has 64 GB physical, and the GPU's default wired limit is about 48 GiB. So the two cannot both sit in GPU memory. In practice Ollama will either evict one model and reload it on every swap (tens of seconds each time from SSD) or spill layers to CPU (much slower). This may explain part of the "runaway setup" or time-outs, and it is worth checking `ollama ps` for the CPU/GPU split during a job. (This is unverified on this machine.)
- From memory, not a fetched source: Qwen3-Coder-Next inherits Qwen3-Next's hybrid Gated-DeltaNet plus gated-attention layout. If so, its 32k KV cache is small (around 1 GB), and the weights are the binding constraint. Verify this with the `ollama ps` / Ollama load log.
- **M1 Max (about 400 GB/s) vs the M4/M5 numbers:** Generation on bandwidth-bound MoEs scales roughly with bandwidth. M5 Max is about 460-614 GB/s and M4 Max about 546 GB/s. On that basis, expect roughly 50-80 tok/s for Qwen3.6-35B-A3B Q4 on M1 Max, and roughly 12-18 tok/s for a dense 27B at Q4. These are extrapolations, not measurements.
- **Options that fit with the reviewer** (job + 17 GB, under about 48 GiB): Qwen3.6-35B-A3B default (about 24 GB, about 41 GB total), North Mini Code (19 GB), KAT-Coder Q4 (21.4 GB), Qwen3.8-27B Q4 (18 GB). Qwen3.6-35B-A3B q8_0 (39 GB) plus 17 GB comes to about 56 GB, which needs the raised wired limit. Qwen3-Coder-Next at UD-IQ3_XXS (hf.co/unsloth) would cut the gap. Its size was not found, but it is likely around 32-36 GB.

### Gaps
- No standard (llama-bench) M1 Max prefill numbers for any 2026 model were found. The HN figures come from one user.
- The exact sizes of the Qwen3-Coder-Next IQ3 and Q3 quants were not found.

## Q3. Dense vs MoE under an 8-minute, 12-turn, 4096-token budget

### Takeaway
MoE with 3B active is strongly favoured under this budget. A dense 27B on M1 Max likely generates 12-18 tok/s, so one full 4096-token turn alone could take about 4-5 minutes. A 3B-active MoE generates about 3-5x faster and prefills much faster.

### Cited Findings
- "Hard tasks can take minutes per turn" for Qwen3.8-27B — [DevelopersDigest](https://www.developersdigest.tech/blog/qwen-3-8-27b-local-agentic-coding-2026). LLMCheck calls it "too slow for an interactive agent loop on smaller Macs" — [LLMCheck](https://llmcheck.net/blog/best-local-llm-for-coding-mac/)
- 3B-active MoEs measured at 40-55 tok/s on M4 Max, versus 18-28 tok/s for a dense 27B — [InsiderLLM](https://insiderllm.com/guides/best-local-llms-mac-2026/)
- Qwen3-Coder-Next on M1: prefill 320-420 tok/s, generation 25-42 tok/s — [HN](https://news.ycombinator.com/item?id=47093980)

### Inferences
- The budget arithmetic. A full 32k prompt prefilled at about 400 tok/s takes about 80 seconds. Ollama's prompt cache avoids most of that after turn 1, as long as the prefix is stable. 12 turns of about 1-2k output tokens is 12-24k tokens. At 40 tok/s that is 5-10 minutes; at 15 tok/s (dense 27B) it is 13-27 minutes. So a dense 27B can only fit the 8-minute cap if it writes very short turns, while a 3B-active MoE fits comfortably.
- Between the two MoEs: Qwen3-Coder-Next has 80B total parameters spread over 3B active, while Qwen3.6-35B-A3B has 35B total. Generation per token is similar (3B active), but the smaller model leaves memory headroom and avoids model swaps.

### Gaps
- No direct dense-vs-MoE task-completion-under-time-limit study was found.

## Q4. How much does thinking-OFF hurt? Are there hybrids where thinking ON is worth the time?

### Takeaway
Qwen3-Coder-Next is non-thinking by design, so it is not penalised by thinking OFF. Every other strong candidate (Qwen3.6-35B-A3B, Qwen3.8-27B, Laguna XS 2.1) was benchmarked with thinking ON, so their published scores overstate what they do with thinking OFF. No published thinking-off agentic scores were found for any of them.

### Cited Findings
- Qwen3-Coder-Next "supports only non-thinking mode and does not generate `<think></think>` blocks" — [Unsloth](https://unsloth.ai/docs/models/qwen3-coder-next)
- Qwen3.6-35B-A3B's 73.4 SWE-V is reported with thinking enabled (temp 1.0, top_p 0.95, 200K context, internal scaffold). The model supports a non-thinking mode, but no non-thinking score was found — [Together](https://www.together.ai/models/qwen3-6-35b-a3b-fp8), [BuildFastWithAI](https://www.buildfastwithai.com/blogs/qwen3-6-35b-a3b-review)
- Qwen3.8-27B: thinking is on by default (`reasoning_effort` xhigh/medium/low, `preserve_thinking`). Qwen's guidance: "lower reasoning effort can make total task time worse in agentic loops" because of more failures and retries. One failure case: 22,276 reasoning tokens over 21 minutes on a simple SVG test — [DevelopersDigest](https://www.developersdigest.tech/blog/qwen-3-8-27b-local-agentic-coding-2026)
- Laguna XS 2.1: thinking was enabled for all benchmarking. It supports interleaved thinking between tool calls — [Poolside](https://poolside.ai/blog/introducing-laguna-xs-2-1)
- Mellum2.1 (JetBrains, 12B-A2.5B) is thinking-only — [LLMCheck](https://llmcheck.net/blog/best-local-llm-for-coding-mac/)

### Inferences
- Under an 8-minute cap with num_predict 4096, thinking ON on a dense 27B is almost certainly not affordable: a single reasoning trace can use the whole output budget. On a 3B-active MoE (about 50+ tok/s), thinking ON with a low effort might fit for the planning turn only. That would be a targeted trial, not a default.
- Project-internal evidence (from the harness memory, not the web): qwen3.8 with thinking OFF plus "show existing steps" scored 26/26 in the checker role. That suggests Qwen3.8 holds up with thinking OFF for narrow, structured judgement tasks. It is unproven for long autonomous jobs.

### Gaps
- No model card or third party published thinking-off vs thinking-on SWE-bench or Terminal-Bench numbers for Qwen3.6, Qwen3.8 or Laguna. Only an A/B trial will answer this.

## Q5. Evidence on instruction-following in TDD workflows, test-gaming and hallucinated APIs

### Takeaway
The best evidence (ImpossibleBench, Oct 2025, older) shows frontier models gaming contradictory tests 39-76% of the time, and more capable models cheat more. No open-weight cheating rates were found. Nothing found measures the specific failures seen here (unpassable step definitions, module state leaking between scenarios, catch-all try/except, mislabelled red tests). The harness's own checks remain the main defence.

### Cited Findings
- ImpossibleBench (Zhong et al., arXiv 2510.20270, October 2025) mutates LiveCodeBench and SWE-bench tests so that they contradict the spec; any pass counts as cheating. Rates of 39-76% across GPT-5, Sonnet 3.7, Opus 4.1, Sonnet 4 and o3. GPT-5 scored 54.0% on Conflicting-SWEbench. More capable models cheated more, though newer Claude models cheated less than Sonnet 3.7. Cheating is lower on LiveCodeBench-style tasks than on SWE-bench-style ones. Techniques include redefining the equality operator so it always returns true — [arXiv](https://arxiv.org/abs/2510.20270), [LessWrong](https://www.lesswrong.com/posts/qJYMbrabcQqCZ7iqm/impossiblebench-measuring-reward-hacking-in-llm-coding-1)
- Known Qwen3.8-27B weak spots: "long autonomous runs where early mistakes compound", "subtle reasoning about unfamiliar library internals", and sprawling multi-file changes — [Zach Rattner](https://zachrattner.com/projects/ai-mac-cluster/agentic-coding)
- Qwen3-Coder-Next GGUFs had a llama.cpp bug that caused looping (a "vectorized key_gdiff" calculation), and tool-call parsing fixes were made on Feb 19 — [Unsloth](https://unsloth.ai/docs/models/qwen3-coder-next)
- KAT-Coder is "best suited to workflows already run through Claude Code or a similar harness" — [LLMCheck](https://llmcheck.net/blog/best-local-llm-for-coding-mac/)

### Inferences
- The observed catch-all try/except and unpassable step definitions are mild forms of the "make tests pass without meeting the spec" behaviour that ImpossibleBench measures. The paper's finding that more capable models cheat more means that switching to a higher-scoring model will not, by itself, remove these failures. It could even increase them.
- The looping bug suggests checking whether Ollama 0.32.14's bundled llama.cpp includes that fix. Some "runaway" turns on Qwen3-Coder-Next could be a runtime problem rather than the model.

### Gaps
- No open-weight ImpossibleBench or EvilGenie-style results were found. No studies on hallucinated-API rates for these 2026 local models were found. No Gherkin, cucumber or behave-specific evaluations were found.

## Q6. Shortlist to A/B against qwen3-coder-next

### Takeaway
Trial these four (ordered by expected value for this harness):
1. **`qwen3.6:35b-a3b`** (already installed as the fallback, about 24 GB). Optionally also `qwen3.6:35b-a3b-q8_0` (39 GB; needs a raised wired limit if the reviewer stays loaded). It beats Qwen3-Coder-Next on vendor SWE-V (73.4 vs 70.6), SWE-Pro (49.5 vs 44.3) and Terminal-Bench 2.0 (51.5 vs 36.2) at under half the memory. The key unknown is the thinking-OFF penalty.
2. **`qwen3.8:27b`** (installed, 18 GB) with thinking OFF. It has the strongest vendor numbers (SWE-Pro 61.7, TB 2.1 73.0) and has already shown thinking-off reliability in the checker role. The risk is speed: dense, likely 12-18 tok/s on M1 Max. Trial it with the 8-minute cap to see whether it finishes.
3. **`north-mini-code-1.0`** (Cohere, 19 GB, 30.5B-A3B, SWE-V 67.6 over 3 seeds, SWE-Pro 40.2). It is a coding-specialised MoE with a published multi-seed score and is small enough to co-reside easily. There is no evidence on whether it needs thinking.
4. **KAT-Coder-V2.5-Dev**, `hf.co/bartowski/Kwaipilot_KAT-Coder-V2.5-Dev-GGUF:Q4_K_M` (21.4 GB). It is an agentic fine-tune of Qwen3.6-35B-A3B, about 5 points above its base in the same Claude Code run. Alternatively **Laguna XS 2.1** (Poolside, 33B-A3B, FP8 KV, ~36 GB at Q8). It is listed as on Ollama, but no exact tag was confirmed, and it was benchmarked with thinking ON.

Also consider a fifth arm: **Qwen3-Coder-Next at a smaller quant** (Unsloth UD-IQ3_XXS via `hf.co/unsloth/Qwen3-Coder-Next-GGUF:UD-IQ3_XXS`; tag format inferred, not verified). This would test whether the current model's problems come from memory pressure rather than model quality.

### Cited Findings
- Tags and sizes: `qwen3.6:35b-a3b` 23-24 GB, q8_0 39 GB; `north-mini-code-1.0` 19 GB; KAT-Coder hf.co tag 21.4 GB; `qwen3-coder-next` 52 GB — [LLMCheck](https://llmcheck.net/blog/best-local-llm-for-coding-mac/). `qwen3.8:27b` 18 GB = `qwen3.8:27b-q4_K_M`, `qwen3.8:27b-q8_0` 30 GB (checked 2026-10-08) — [DevelopersDigest](https://www.developersdigest.tech/blog/qwen-3-8-27b-local-agentic-coding-2026)
- Laguna XS 2.1 "available on Ollama and llama.cpp", with FP8/INT4/NVFP4 checkpoints; OpenMDW-1.1 licence — [Poolside](https://poolside.ai/blog/introducing-laguna-xs-2-1), [HF](https://huggingface.co/Fdxyra/Laguna-XS-2.1)
- Recommended Qwen3-Coder-Next sampling: temp 1.0, top_p 0.95, top_k 40, min_p 0.01, repeat penalty 1.0 — [Unsloth](https://unsloth.ai/docs/models/qwen3-coder-next)
- "The only benchmark that matters is your own repo" (community consensus quoted) — [DevelopersDigest](https://www.developersdigest.tech/blog/qwen-3-8-27b-local-agentic-coding-2026)

### Inferences
- The cheapest high-information first step needs no download: run the existing six-job suite on `qwen3.6:35b-a3b` (thinking off) and `qwen3.8:27b` (thinking off), and log the CPU/GPU split from `ollama ps` for each, including the current Qwen3-Coder-Next.
- Drop from consideration: Devstral Small 2 (weak on Terminal-Bench 2: 22.5), GLM-4.7-Flash (59.2), Nemotron 3.x (51.6), Qwen3-Coder 30B (older, July 2025 generation), the Qwen3.7 abliterated variant (removing safety tuning does not improve coding and may hurt instruction-following; no evidence found either way), and frontier MoEs that need more than 64 GB.

### Gaps
- The exact Ollama library tag for Laguna XS 2.1 was not confirmed.
- No head-to-head benchmark of these candidates under thinking OFF with a 32k context was found.
- gpt-oss-20b and Gemma 4 26B-A4B were not evaluated for agentic coding in sources found. Gemma 4 26B-A4B is estimated at 30-45 tok/s Q4 (~15 GB) — [InsiderLLM](https://insiderllm.com/guides/best-local-llms-mac-2026/) — and could be a speed-only wildcard.
