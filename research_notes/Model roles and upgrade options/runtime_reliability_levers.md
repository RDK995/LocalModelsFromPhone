# Non-model levers for reliability of local coding agents (Ollama, M1 Max 64 GB, Oct 2026)

Setup these notes are about: Ollama 0.32.14 pinned, num_ctx 32768, thinking off, num_predict 4096, 12 turns / 8 min per task. The job model is qwen3-coder-next (51 GB in Ollama) and the reviewer is qwen3.8:27b (17 GB), both loaded at once. The problem is a six-job live trial that has trouble reaching 6/6 because results vary from run to run.

Research done 2026-10-24. Most sources are from 2025-2026, and older items are marked. A lot of the evidence is community or blog material rather than controlled studies, and each section says so where that applies.

## 1. Quantisation effects on coding and agent accuracy

### Takeaway
On headline coding benchmarks, 4-bit weights lose only about 1-2% (Red Hat: about 98.6-98.9% of full-precision scores kept). Community reports say the damage that does happen shows up in agent reliability: tool-call JSON, diff formatting, and following long rule lists. That is closer to the failures this trial sees. The quant recipe (calibrated/imatrix/dynamic versus plain) matters as much as the bit count. For qwen3-coder-next on a 64 GB Mac that must also hold the reviewer, nothing larger than about Q4 fits.

### Cited Findings
- Red Hat's 4-bit weight-only (W4A16) Qwen3-Coder-Next scores 48.67 on SWE-Bench Lite against 49.33 for the baseline, which keeps 98.6%. It is the only coding/agent benchmark on that card. — [Red Hat inference-optimization model card](https://huggingface.co/inference-optimization/Qwen3-Coder-Next.w4a16/blob/main/README.md)
- Red Hat's large evaluation (Oct 2024, older data, Llama 3.1): on HumanEval/HumanEval+, 8-bit models kept 99.9% accuracy and 4-bit kept 98.9%. FP8 showed "full accuracy recovery". On noisy benchmarks (GPQA, MuSR) variance was high even at full precision, and Arena-Hard confidence intervals overlapped across every quant scheme. — [Red Hat Developers, "We ran over half a million evaluations"](https://developers.redhat.com/articles/2024/10/17/we-ran-over-half-million-evaluations-quantized-llms)
- Red Hat (Feb 2024, older data): 4-bit and 8-bit models kept more than 99% accuracy on RULER long-context tasks from 4K to 64K. INT4 was weaker at 128K. — [Red Hat, long-context quantised models](https://developers.redhat.com/articles/2024/02/03/how-well-do-quantized-models-handle-long-context-tasks)
- Community reports (r/LocalLLaMA via InsiderLLM, May 2026, anecdotal with no benchmarks run):
  - Q4 broke tool-call JSON and diff formatting while reasoning looked intact. Q5_K_M recovered most of this, and Q6 fixed the remaining edits.
  - The Q6 gain showed up in following a long agents.md rule list.
  - Q4 broke after about 30K context.
  - The viral Q4-to-Q6 claim also changed the runtime (Ollama to llama.cpp) and the recipe (default Ollama Q4_K_M to a calibrated bartowski Q6_K_L) at the same time, so it is confounded.
  - The poster later found that Ollama had been silently truncating context.
  - The article's suggested order of fixes: (1) a calibrated Q4 such as Unsloth UD-Q4_K_XL; (2) change one variable at a time and confirm the served context; (3) move to Q5/Q6 only if needed.
  - [InsiderLLM, "Why Q4 Quant Breaks Local Coding Agents"](https://insiderllm.com/guides/qwen-3-6-q4-quant-coding-agents/)
- Single-developer test: Qwen2.5-Coder-7B at Q4_K_M and Q8 got the same pass rate on a multi-step agent test, but they failed in different ways on the hardest tier (older and small model). — [DEV Community](https://dev.to/dhanush_g_/qwen-25-coder-7b-q4-vs-q8-scored-the-same-on-my-agent-test-then-i-read-how-they-failed-993)
- Vendor-style blog: Q4_K_M loses about 1.8-2.5% on 32B+ models but 6.4% HumanEval on a 4B model. It also says contexts of 32K+ make quant error 1.5-2x worse (not independently checked). — [BestLLMfor](https://bestllmfor.com/guides/quantization-q4-vs-q5-vs-q8-quality/)
- Counter-anomaly (older): in Aider, deepseek-coder-33B Q4_K_S scored 43.3% against 38.8% for Q8_0. The poster suspected a bad file, which shows how noisy single runs are. — [HF discussion](https://huggingface.co/TheBloke/deepseek-coder-33B-instruct-GGUF/discussions/5)
- Unsloth Dynamic quants (vendor claims, Sept 2025):
  - The 3-bit dynamic DeepSeek-V3.1 GGUF scored 75.6% on Aider Polyglot.
  - The 5-bit non-thinking version matched Claude-4-Opus non-thinking.
  - Other vendors' 1-2 bit quants failed to load or produced looping output.
  - [Unsloth Dynamic GGUFs on Aider Polyglot](https://unsloth.ai/docs/basics/unsloth-dynamic-2.0-ggufs/unsloth-dynamic-ggufs-on-aider-polyglot)
- Qwen3-Coder-Next facts:
  - It is an 80B-total / 3B-active MoE: 48 layers, 512 experts, 10 active plus 1 shared.
  - GGUF sizes:

    | Quant | Size |
    |---|---|
    | Q4_K_M | 48.5 GB |
    | UD-Q4_K_M | 49.3 GB |
    | UD-Q4_K_XL | 49.6 GB |
    | Q5_K_M | 56.8 GB |
    | Q6_K | 65.6 GB |
    | Q8_0 | 84.8 GB |

  - On 4 Feb 2026, Unsloth reported that "llama.cpp fixed a bug that caused Qwen to loop and have poor outputs" and re-uploaded the GGUFs.
  - On 19 Feb 2026 it reported that tool-calling parsing was fixed.
  - [Unsloth Qwen3-Coder-Next-GGUF](https://huggingface.co/unsloth/Qwen3-Coder-Next-GGUF)
- MLX 4-bit vs 8-bit: I found no controlled accuracy comparison. See Gaps.

### Inferences
- The 51 GB Ollama model is almost certainly a Q4_K_M-class file (48.5 GB plus runtime overhead). Q5_K_M (56.8 GB) plus the 17 GB reviewer would be about 74 GB of weights, so on a 64 GB machine a higher quant is impossible unless the reviewer is not loaded alongside. Quant level is not a free lever here.
- The lever that fits is the recipe. Swapping the default Ollama Q4_K_M for a calibrated or dynamic Q4 (UD-Q4_K_M or UD-Q4_K_XL, about the same size) costs about 1 GB and may help format and tool-call fidelity. This is anecdotal, so it should be tested with the A/B method in section 7.
- If the Ollama blob was pulled before Feb 2026, or the bundled llama.cpp predates the loop and tool-call fixes, re-pulling could matter. 0.32.14 is recent, so the runtime is probably fine, but the model blob's date should be checked.
- The trial's failures (unpassable step definitions, state not reset, catch-all try/except, mislabelled tests) are judgment errors more than format errors. The evidence suggests quantisation is unlikely to be their main cause.

### Gaps
- No published benchmark measures Q4 vs Q5/Q6/Q8 on multi-turn agentic coding with pass rates. The Red Hat SWE-Bench Lite figure is a single run with no confidence interval.
- No reliable MLX 4-bit vs 8-bit accuracy data was found for coding.
- No independent check of the Unsloth dynamic-quant claims on Qwen3-Coder-Next was found.

## 2. Ollama vs MLX / mlx-lm / LM Studio / llama.cpp server on M1 Max

### Takeaway
Since 0.19 (March 2026) Ollama has had a preview MLX engine on Apple Silicon, but only for some safetensors-format models, while GGUF still runs on llama.cpp. The big MLX speed-ups were measured on M4/M5. On M1 Max, community data suggests llama.cpp is as good or better for prefill and long contexts, which is what an agent loop needs. No source shows a correctness difference between engines at the same quant.

### Cited Findings
- Ollama's announcement, "Ollama is now powered by MLX on Apple Silicon in preview" (30 Mar 2026):
  - On Qwen3.5-35B-A3B on an M5 Max, decode rose from 58 to 112 tok/s and prefill from 1,154 to 1,810 tok/s.
  - Ollama warns the preview should only be used on Macs with more than 32 GB.
  - At launch it supported one model.
  - The release also added NVFP4 and "improved caching for agentic workloads".
  - Sources: [Ollama blog (registry mirror)](https://registry.ollama.ai/blog/mlx); [9to5Mac](https://9to5mac.com/2026/03/31/ollama-adopts-mlx-for-faster-ai-performance-on-apple-silicon-macs/); [AppleInsider](https://appleinsider.com/articles/26/03/31/ollama-is-supercharged-by-mlxs-unified-memory-use-on-apple-silicon)
- Third-party analysis: "Every GGUF file still goes to llama.cpp. Only safetensors-format models touch MLX." This is secondary and not confirmed in Ollama's post. — [Level Up Coding](https://levelup.gitconnected.com/ollama-mlx-nearly-doubles-llm-speed-on-your-mac-58-to-112-tok-s-and-your-old-models-get-none-of-fd1a9ec531fb)
- Neural Accelerator gains apply to M5-series chips, not M1. — [Ollama blog](https://registry.ollama.ai/blog/mlx)
- Community benchmarks (blogs and Reddit, not controlled):
  - On M4 Max, MLX decodes 20-87% faster for models under ~14B, and the gap closes around 27B+ as memory bandwidth saturates.
  - The "3x faster than Ollama" claims are mostly Ollama wrapper overhead. Against raw llama.cpp the gap is about 1.4-1.8x.
  - On M1 Max with Qwen3.5-35B at ~8.5K context, llama.cpp with flash-attn finished 9 s faster overall.
  - On M1 Max with a ~650-token prompt, GGUF ran at about 20 tok/s effective against 13 for MLX, because MLX's prefill was slow.
  - An mlx-lm issue on M3 Ultra reported MLX generation about 50% slower than llama.cpp+FA at 30K+ context.
  - Sources: [Starmorph guide](https://blog.starmorph.com/blog/apple-silicon-llm-inference-optimization-guide); [Medium, llama.cpp vs MLX](https://medium.com/@michael.hannecke/llama-cpp-vs-mlx-on-apple-mx-775ee59df0ee); [Towards AI, MLX 3x faster until 40K](https://pub.towardsai.net/apples-mlx-runs-local-llms-3x-faster-than-llama-cpp-until-your-context-hits-40k-715ec441afbb)
- A May 2026 page claiming Ollama has no MLX support contradicts Ollama's own blog, so treat it as outdated. — [PromptQuorum](https://www.promptquorum.com/de/prompt-bites/ollama-mlx-apple-silicon)

### Inferences
- With GGUF models on M1 Max, the trial is already on the llama.cpp path inside Ollama. Moving to MLX mainly buys decode speed and probably not much on M1. It could cost prefill time at 32K context, so it is not an obvious reliability lever.
- Speed matters only because of the 8-minute cap: faster decode means fewer runs cut off by time. The Ollama logs should show whether runs hit the time cap or the turn cap before chasing speed.
- Comparing runtimes means changing the tokenizer and chat-template path, the tool-call parser and the sampler implementation all at once. Treat a runtime switch as its own A/B arm, never folded into a model comparison.

### Gaps
- I found no study of output correctness for the same model and quant across MLX and llama.cpp.
- No M1 Max benchmark was found for qwen3-coder-next specifically.
- It is unconfirmed whether Ollama's MLX engine supports qwen3-coder-next or qwen3.8 by October 2026, and whether 0.32.x still labels it a preview.
- I did not evaluate LM Studio separately.

## 3. Sampling settings and temperature 0

### Takeaway
Qwen's official setting for Qwen3-Coder-Next is temperature 1.0, top_p 0.95, top_k 40. Temperature 0 does not make agent runs deterministic: SWE-bench spread stays above 1.5 points at T=0, and greedy decoding raises the risk of loops. Use the vendor defaults pinned explicitly, plus a fixed seed where supported. Don't go to T=0.

### Cited Findings
- Qwen3-Coder-Next model card best practice is temperature=1.0, top_p=0.95, top_k=40. The model is non-thinking only and emits no think blocks. LM Studio ships the same defaults. — [Unsloth/Qwen card](https://huggingface.co/unsloth/Qwen3-Coder-Next-GGUF); [Qwen GGUF](https://huggingface.co/Qwen/Qwen3-Coder-Next-GGUF); [LM Studio](https://www.lmstudio.ai/qwen/qwen3-coder-next)
- "On Randomness in Agentic Evals" (Bjarnason, Silva, Monperrus, Feb 2026, ICLR 2026):
  - 60,000 SWE-Bench-Verified trajectories.
  - Single-run pass@1 shifts by 2.2-6.0 points depending on which run is picked.
  - Standard deviation stays above 1.5 points even at temperature 0.
  - Reported gains of 2-3 points may be noise.
  - Nondeterminism also comes from tool execution and timing.
  - [arXiv 2602.07150](https://arxiv.org/abs/2602.07150v1)
- Reasoning models often loop at low temperature or with greedy decoding. In a toy task, greedy decoding gave an average loop count of 11.84 and 44.43% accuracy, against about 2.1 loops and about 99% accuracy at positive temperature. This is a synthetic task. — [ICML 2026, "Why Do Reasoning Models Loop?"](https://arxiv.org/html/2512.12895v1)
- The GPTNT benchmark found zero and near-zero temperature got agents stuck in loops of repeated actions, so it chose 0.6. — [arXiv 2606.28514](https://arxiv.org/pdf/2606.28514)
- A ToolFailBench ablation: moving off T=0 barely changed headline results but cut degenerate repetition traces from 34 to 22 per 1,000. — [arXiv 2607.04686](https://arxiv.org/pdf/2607.04686)
- An older SWT-Bench appendix (GPT-4) found variability at T=0 small, though nonzero, and much smaller than at T=0.7. — [arXiv 2406.12952](https://arxiv.org/pdf/2406.12952)
- T=0 is not fully deterministic in practice because kernels depend on batching. — [arXiv 2604.11581](https://arxiv.org/pdf/2604.11581)

### Inferences
- The harness should send temperature, top_p, top_k, min_p, repeat_penalty and seed explicitly with every request rather than trusting Modelfile defaults. Ollama Modelfiles from different publishers carry different defaults, so a model swap can silently change sampling as well.
- A lower temperature such as 0.6-0.7 with top_p 0.95 is a reasonable middle option to A/B against the vendor 1.0. Lower temperature may reduce wild variance; positive temperature avoids greedy loops. There is no source specific to qwen3-coder-next for any value below 1.0.
- A fixed seed with NUM_PARALLEL=1 makes runs more repeatable on one machine, which helps replay and debugging. But it hides variance rather than removing it, so real trials should run with varied seeds.

### Gaps
- No Qwen-published sampling recommendation for qwen3.8:27b was retrieved in this session. Check its model card.
- There is no data on min_p or repeat_penalty for agentic coding with these models.
- No study compares T=0 with T=0.7 loop or failure rates on coding agents directly.

## 4. KV cache quantisation, context length and memory pressure with two models loaded

### Takeaway
A q8_0 KV cache is close to lossless for most models, and Qwen is reported to be less sensitive than Gemma. q4_0 loses measurably, more on V than K. The bigger risk in this setup is memory. 51 GB plus 17 GB of weights is about 68 GB, which is more than the 64 GB physical RAM and well over macOS's default GPU wired limit of about 48 GB. Ollama will either split layers onto the CPU, queue requests, or evict and reload models. Any of these can cause slowness, timeouts and run-to-run differences that look like model variance.

### Cited Findings
- Ollama FAQ, KV cache:
  - KV cache types are f16 (default), q8_0 ("a very small loss in precision… usually no noticeable impact") and q4_0 ("small-medium loss… more noticeable at larger context sizes").
  - The setting is global to all models and requires Flash Attention.
  - Models with high GQA counts, Qwen2 cited, may lose more precision.
  - [Ollama FAQ](https://docs.ollama.com/faq)
- Ollama FAQ, loading behaviour:
  - OLLAMA_MAX_LOADED_MODELS defaults to 3 per GPU.
  - OLLAMA_NUM_PARALLEL defaults to 1, and memory scales with NUM_PARALLEL × context length.
  - If a new model doesn't fit, requests queue and idle models are unloaded.
  - With GPU inference a model must fit entirely in VRAM to load concurrently.
  - `ollama ps` shows a CPU/GPU split such as "48%/52%" when it is partially offloaded.
  - Default keep-alive is 5 minutes.
  - [Ollama FAQ](https://docs.ollama.com/faq)
- KV cache benchmarks (single-author blogs):
  - Q4 K + Q4 V cost about +2.1% perplexity and −2.8 HumanEval on Qwen 3.5 9B. Q4 K + Q8 V cost −0.5. Keep V at Q8.
  - q8_0 KV gave KL divergence 0.108 on Gemma 31B and 0.377 on Gemma 26B A4B, while Qwen was much less sensitive.
  - Sources: [TechPlained](https://www.techplained.com/kv-cache-quantization); [LocalBench](https://localbench.substack.com/p/kv-cache-quantization-benchmark)
- The macOS default Metal working-set limit (recommendedMaxWorkingSetSize) is about 75% of unified memory, roughly 48 GB on a 64 GB Mac. It can be raised with `sudo sysctl iogpu.wired_limit_mb=<MB>` without a reboot. Guides suggest no more than about 90% of RAM, and one user reported more crashes after raising it. — [Apple Developer Forums](https://developer.apple.com/forums/thread/732035); [Mac memory pressure guide](https://localaimaster.com/blog/mac-memory-pressure-local-llm); [override note](https://github.com/ivanopcode/devnote-override-macos-metal-vram-cap)
- A community guide says quant error grows at 32K+ contexts. This is unverified. — [BestLLMfor](https://bestllmfor.com/guides/quantization-q4-vs-q5-vs-q8-quality/)
- Ollama can silently truncate context when num_ctx isn't actually applied. — [InsiderLLM](https://insiderllm.com/guides/qwen-3-6-q4-quant-coding-agents/)

### Inferences
- **Highest-priority check:** during a live trial, run `ollama ps` and check `sysctl iogpu.wired_limit_mb` and the swap and memory-pressure figures. If either model shows a CPU/GPU split, or models are being unloaded and reloaded between job and reviewer calls, then timings and timeouts vary for reasons unrelated to the model. That would be a cheap, non-model fix.
- Options if memory is over-committed:
  - Set OLLAMA_KV_CACHE_TYPE=q8_0. This halves KV memory, and the documented quality cost is low.
  - Raise wired_limit_mb to about 56-58 GB. This carries some stability risk.
  - Don't keep the reviewer loaded during job turns. Load it in turn with keep_alive, which costs reload time but gives a cleaner memory picture.
  - Keep NUM_PARALLEL=1.
- Qwen3-Coder-Next is mostly linear-attention, hybrid-style with few full-attention layers (per Qwen3-Next design). That would make its KV cache at 32K small, so the weights dominate memory. This comes from memory of the architecture and was not verified in this session.
- Context length: 32K is within the range where 4-bit models keep more than 99% on RULER (Red Hat). Every request should check that the served context really is 32768, for example by checking prompt_eval_count against the expected size or the Ollama log `n_ctx`.

### Gaps
- No Ollama-documented figure for qwen3-coder-next KV size at 32K.
- No measurements of what happens to accuracy, as opposed to speed, when Ollama partially offloads to CPU. Offloading should not change the maths, but it does change timing under the 8-minute cap.
- I did not confirm whether 0.32.x changed the MAX_LOADED_MODELS default or the eviction behaviour.

## 5. Is thinking or reasoning mode worth it under time limits?

### Takeaway
Thinking mode clearly improves single-turn coding accuracy, for example Qwen3-8B LiveCodeBench 21.8% to 55.6%. In the one agentic measurement found it cost 5-7x latency. With 12 turns, 8 minutes and num_predict 4096, thinking is likely to cause more timeouts and truncated outputs. Qwen3-Coder-Next has no thinking mode anyway, so the question only applies to the reviewer.

### Cited Findings
- Qwen3-8B on LiveCodeBench scored 21.8% non-thinking and 55.6% thinking (single-turn). — [ThinKV, arXiv 2510.01290](https://arxiv.org/pdf/2510.01290)
- DuoMem on-device agents (Qwen3-8B): thinking raised success, for example from 62.1% to 77.1%, but average task time went from 13-15 s to 58-101 s, a 5-7x slowdown. — [arXiv 2606.29961](https://arxiv.org/pdf/2606.29961)
- OptimalThinkingBench found "limited evidence that overthinking significantly harms performance in Qwen3 hybrid models", but thinking reduces utility through latency. — [arXiv 2508.13141](https://arxiv.org/pdf/2508.13141)
- Qwen3 supports a thinking budget to trade latency against quality. — [Qwen3 tech report](https://arxiv.org/html/2505.09388v1)
- Qwen3-Coder-Next supports only non-thinking mode. — [Unsloth/Qwen card](https://huggingface.co/unsloth/Qwen3-Coder-Next-GGUF)

### Inferences
- For the job model this is moot. For the reviewer (qwen3.8:27b), the earlier in-project finding was that think-off plus showing existing steps reached 26/26 (project memory, checker trial), and that already beats thinking on this workload. Keep it off unless a short thinking budget is tested as its own A/B arm.
- If thinking is ever tested, num_predict 4096 must be raised, because thinking tokens count against it, or outputs will be cut off.

### Gaps
- No benchmark of thinking vs non-thinking on multi-turn coding agents under a fixed wall-clock budget was found.

## 6. Techniques for reducing variance

### Takeaway
The strongest documented approach is to sample several candidates and pick one with an objective check (tests). Its limit is how good the selector is. In this harness the cheap version is: run the same step k times, or retry on failure, and accept the first candidate that passes the harness's own checks. That turns a per-run pass rate of p into 1−(1−p)^k. Few-shot examples, smaller steps and grammar-constrained tool output target specific failure types. The harness-engineering literature argues that many "model failures" really come from the surrounding system.

### Cited Findings
- Best-of-N is often limited by how the best candidate is selected. Common selectors are majority voting or self-consistency, and per-candidate reward models. — [arXiv 2602.02143](https://arxiv.org/pdf/2602.02143)
- "Engineering Reliable Coding Agents" (Jarmak, Aug 2026):
  - A review of 164 papers, 100 practitioner records and 29 benchmarks.
  - "many apparent model failures originate elsewhere in the system".
  - Gains at one layer often don't carry through end to end.
  - Weak task construction or verification can invalidate conclusions.
  - It defines pass@k as at least one of k attempts succeeding, and pass^k as all k succeeding.
  - [arXiv 2608.13867](https://arxiv.org/pdf/2608.13867)
- The Randomness paper recommends multiple independent runs per task, power analysis to choose run counts, and reporting pass@k and pass^k. — [arXiv 2602.07150](https://arxiv.org/abs/2602.07150v1)
- Worst-of-n (the minimum over n runs) can serve as a reliability floor. — [MLflow guide](https://mlflow.org/articles/tags/how-to-benchmark-ai-agents/)
- Q4 failures concentrate in tool-call JSON, diffs and long rule lists. That points to constrained or structured output and shorter, focused instructions as mitigations (anecdotal). — [InsiderLLM](https://insiderllm.com/guides/qwen-3-6-q4-quant-coding-agents/)
- An agent review reports Qwen3-32B drifting on long multi-step chains past about 20K tokens of history (anecdotal). — [Kunal Ganglani review](https://www.kunalganglani.com/blog/qwen3-agent-capabilities-review.md)

### Inferences
- Map each lever to the trial's failure types:
  - Unpassable step definitions and mislabelled tests: the harness already routes these back to the proposer. Best-of-k proposals checked by the red/green gate (run the tests and pick the candidate that behaves as labelled) would be a direct test-based selector.
  - Module-level state not reset: a one-shot correct example of per-scenario reset in the step-definition guidance is the fix M51zzr is already applying. A deterministic lint check could catch it before the model has to.
  - Catch-all try/except: a deterministic lint rule (ruff `BLE001`/`E722`/`S110`) catches this for certain, at no model cost. A rule beats a prompt.
- Constrained decoding: Ollama supports JSON-schema `format` on requests. Using it for tool-call and proposal payloads removes one category of parse failure. This was not checked in a source this session; confirm against the Ollama API docs.
- Smaller task granularity reduces context growth and the long-history drift reported past about 20K tokens.
- Statistically, best-of-k retries change the per-job question. If a job passes 70% of single tries, 2 tries reach about 91% and 3 tries about 97%, assuming independent tries (a calculation, not sourced). The project's existing "up to 3 tries" practice is already this lever.

### Gaps
- No primary 2026 result was found for test-based best-of-n on local models specifically.
- No data on few-shot examples' effect on agent variance for these models.

## 7. Running a fair model A/B trial on a 6-job pass/fail suite

### Takeaway
A single 6-job run cannot tell two models apart. SWE-bench single runs swing by 2-6 points even on 500 tasks. With six jobs, one run's score is mostly noise. To detect a realistic improvement, such as per-job pass rate going from 70% to 90%, each arm needs roughly 10 full runs of the suite (about 60 job-runs per arm). A paired design, with the same jobs, seeds and harness version alternated between arms, plus a per-job paired test, gets more power from fewer runs. A 6/6 bar is very strict: even at a 90% per-job pass rate, 6/6 happens only about half the time.

### Cited Findings
- Single-run pass@1 on SWE-Bench-Verified moves 2.2-6.0 points depending on run choice, and the SD stays above 1.5 points at T=0. The paper recommends multiple runs, power analysis, and pass@k plus pass^k. — [arXiv 2602.07150](https://arxiv.org/abs/2602.07150v1)
- Agent comparisons are often made without significance tests or confidence intervals. The paper proposes intraclass correlation to quantify inconsistency. — [arXiv 2512.06710](https://arxiv.org/html/2512.06710v1)
- Red Hat noted that on noisy benchmarks, overlapping confidence intervals across quant schemes meant no measurable difference. That is the right way to read small deltas. — [Red Hat](https://developers.redhat.com/articles/2024/10/17/we-ran-over-half-million-evaluations-quantized-llms)

### Inferences (calculations, not sourced)
- **Chance of 6/6 at per-job pass rate p,** assuming independent jobs, is p^6:

  | Per-job pass rate p | Chance of 6/6 |
  |---|---|
  | 0.80 | 0.26 |
  | 0.90 | 0.53 |
  | 0.95 | 0.74 |
  | 0.97 | 0.83 |

  Reaching 6/6 reliably, say 80% of the time, needs every job above about 96%. A failed 6/6 attempt is weak evidence that anything is broken.
- **Sample size,** two-proportion test with α=0.05 two-sided and 80% power:

  | Per-job pass rates to tell apart | Job-runs per arm | Suite runs per arm |
  |---|---|---|
  | 0.70 vs 0.90 | about 59 | about 10 |
  | 0.80 vs 0.95 | about 76 | about 13 |
  | 0.60 vs 0.90 | about 30 | about 5 |

  Pairing by job (McNemar on discordant job-runs) and reusing seeds reduces these numbers.
- **Practical protocol:**
  1. Freeze everything except the variable under test: Ollama version, model blob digest, sampling parameters sent explicitly, num_ctx checked as served, KV type, wired limit, which models are loaded, and the harness commit.
  2. Interleave arms (A, B, A, B…) so thermal and other machine drift hits both equally.
  3. Use the same set of seeds for both arms.
  4. Record the per-job pass rate, pass^k (all k pass) and worst-of-n, not just suite totals.
  5. Report 95% confidence intervals. With 60 job-runs, a 90% observed rate has a CI of about ±7.6 points.
  6. Split failures into infrastructure (timeouts, memory offload, context truncation) and model judgment, so runtime noise does not count against a model.
- A Wilson interval for a single job measured 5 times at 5/5 is still about 57-100%. Per-job claims need about 10+ runs before they mean much.

### Gaps
- No source gives a power analysis for very small (n=6) agent suites. The numbers above are standard binomial calculations by the researcher and have not been checked against a source.
- The per-job independence assumption is unverified. Jobs probably have very different difficulty, which makes the suite-level picture worse than these figures, not better.
