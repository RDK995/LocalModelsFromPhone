# Existing open-source coding agents/harnesses on local LLMs (survey, as of Oct 2026)

Scope note: research done 2026-10-07 with ~20 searches/fetches. Many "how-to" sources are SEO-style tutorial sites (localaimaster.com, llmconfigurator.com, etc.); they are flagged where used and treated as secondary. Primary sources (official docs, GitHub repos/issues, Aider's own blog) are preferred and marked.

## Q1. Which tools are relevant and actively maintained (late 2026)?

### Takeaway
The live field for local-model coding agents in late 2026 is: OpenCode (very active), Cline (active, has a local-specific "compact prompt"), Kilo Code (active, rebuilt April 2026), OpenHands (active, ships local-LLM docs), mini-SWE-agent v2 (active, bash-only), Goose (moved to the "aaif-goose" GitHub org), Crush (Charm, active), Codex CLI `--oss`, Qwen Code, and Claude Code pointed at Ollama's native Anthropic-compatible API. Roo Code is dead (archived May 2026) and Aider is in slow maintenance with momentum moved to a community fork ("cecli", formerly Aider CE).

### Cited Findings
- Roo Code was discontinued/shut down on 15 May 2026 and its repo archived; Kilo Code (rebuilt April 2026) is positioned as the maintained successor — [Kilo (vendor, biased)](https://kilo.ai/kilo-code/vs/roo-code); corroborated by [vibecoding.app](https://vibecoding.app/blog/roo-code-review) and [cookiesforai](https://cookiesforai.app/tools/roo-code).
- Aider: last tagged GitHub release v0.86.0 (Aug 2025); latest PyPI 0.86.2 (Feb 2026); commits in Apr–May 2026 mostly add model settings; ~500 open PRs; "weekly releases now happen in the community fork cecli, formerly Aider CE" — [shortlisted.tools](https://shortlisted.tools/products/aider) (secondary; release tag verifiable at [GitHub release v0.86.0](https://github.com/Aider-AI/aider/releases/tag/v0.86.0)).
- Aider's LLM leaderboard was last updated 20 Nov 2025 (stale by ~11 months) — [Aider leaderboards](https://aider.chat/docs/leaderboards/).
- OpenCode shipped v1.18.11–v1.18.13 in the first four days of Aug 2026 (very active); repo now under `anomalyco/opencode` — [localaimaster (secondary)](https://localaimaster.com/blog/opencode-ollama-setup); [GitHub issue #1068](https://github.com/anomalyco/opencode/issues/1068).
- Goose issues now live under `aaif-goose/goose` (moved from `block/goose`), e.g. a 2026 bug about the Ollama tool shim — [GitHub issue #8275](https://github.com/aaif-goose/goose/issues/8275).
- mini-SWE-agent v2 is current; v1 kept on a branch — [GitHub README](https://github.com/swe-agent/mini-swe-agent).
- Ollama v0.14 shipped native Anthropic Messages API compatibility; `ollama launch claude` starts Claude Code against a local model, or set `ANTHROPIC_BASE_URL=http://localhost:11434`, `ANTHROPIC_AUTH_TOKEN=ollama` — [Ollama docs: Claude Code](https://docs.ollama.com/integrations/claude-code); [shawnmayzes.com](https://www.shawnmayzes.com/ai-engineering/claude-code-local-llm-2026/).
- Codex CLI: `codex --oss` defaults to gpt-oss:20b via Ollama (needs Ollama ≥0.13.4); `-m gpt-oss:120b` to switch; also LM Studio/MLX guides exist — [localaimaster (secondary)](https://localaimaster.com/blog/codex-cli-ollama-local); [GitHub discussion #3102](https://github.com/openai/codex/discussions/3102); [gpt-oss local Codex guide incl. MLX on Apple Silicon](https://github.com/ivanopcode/gpt-oss-local-codex-guide).
- Crush (Charm) supports provider types `llamacpp`, `omlx`, `lmstudio`, `litellm`, `ollama`, auto-discovers pulled models when the models list is omitted — [Crush repo](https://github.com/charmbracelet/crush); [localaimaster (secondary)](https://localaimaster.com/blog/crush-ollama-setup); [Crush discussion #775](https://github.com/charmbracelet/crush/discussions/775).
- OpenHands supports LM Studio, Ollama, vLLM, SGLang via OpenAI-compatible endpoints (`openai/<model-id>`) — [OpenHands local LLM docs](https://docs.openhands.dev/openhands/usage/llms/local-llms).

### Inferences
- For a design reference set, the most informative and alive codebases are OpenCode, Cline, mini-SWE-agent, OpenHands and Codex CLI. Aider remains the best *documented* source of edit-format and local-model lessons even though it is slowing.
- "Claude Code via local proxy" no longer needs a proxy as of Ollama 0.14 — directly relevant since the owner already serves via Ollama.

### Gaps
- Did not verify current status of Continue, SWE-agent (full), or Qwen Code release cadence; nothing found on them in this pass beyond Qwen3-Coder tool-call issues (below).
- MarkTechPost's Sept 2026 roundup "Best Open-Source Agent Harnesses for Local LLMs in 2026" returned HTTP 403 — not read.

## Q2. Architecture per tool: loop shape, tool-calling method, edit format, context management

### Takeaway
Two families: (a) "structured" agents (OpenCode, Cline/Kilo, OpenHands, Codex, Claude Code, Goose, Crush) using native function calling with many tools and large system prompts, and (b) "minimal" agents (Aider, mini-SWE-agent) that avoid function calling entirely and parse text — the latter are far more forgiving of local models. Edit format and context size matter more for local models than the agent loop.

### Cited Findings
- **mini-SWE-agent**: single linear loop; bash is the only tool; does not use the model's tool-calling interface ("can run with literally any model"); each step appends to the message list so trajectory == prompt; each action is an independent `subprocess.run` (no persistent shell), which the authors call "a big deal" for stability and makes sandboxing trivial (swap for `docker exec`); >74% SWE-bench Verified (with frontier models) — [GitHub README](https://github.com/swe-agent/mini-swe-agent); [docs](https://mini-swe-agent.com/latest/).
- **Aider**: not a tool-calling agent; model returns edits in a text edit format chosen per model (`edit_format` in `.aider.model.settings.yml`): `diff` (search/replace blocks), `whole` (full file), etc. — [LosTechies](https://lostechies.com/erichexter/2026/06/03/local-llm-bench-part-4-harness-optimization/); [DEV](https://dev.to/ryoryp/zero-cost-ai-pair-programming-mastering-aider-with-local-llms-ollama-5ae4). Leaderboard shows strong open models use `diff`, weaker ones (Qwen2.5-Coder-32B, Codestral, Llama 4 Maverick) use `whole` — [Aider leaderboards](https://aider.chat/docs/leaderboards/).
- **Aider repo map**: reportedly disabled by default for weaker/local models because "weaker models get easily overwhelmed and confused by the content of the repo map" — [search snippet via llmconfigurator/aider guides (secondary)](https://llmconfigurator.com/en/guides/coding-agents/aider-with-local-llms).
- **Cline**: plan/act style VS Code agent; for local models offers a "compact system prompt" built for Ollama and LM Studio, with native tool calling per model family; ~10% the size of the full prompt; disables MCP tools, Focus Chain and MTP — [Cline docs: local models](https://docs.cline.bot/running-models-locally/overview); [Cline blog, Aug 28 2025](https://cline.bot/blog/local-models). Users requested enabling compact prompt for the generic OpenAI-compatible provider too — [Cline discussion #7466](https://github.com/cline/cline/discussions/7466).
- **OpenCode**: provider-agnostic via AI SDK (`@ai-sdk/openai-compatible` to Ollama `/v1`); plan-and-execute with approval gates; large system prompt + tool schemas; long sessions rely on compaction — [localaimaster (secondary)](https://localaimaster.com/blog/opencode-ollama-setup).
- **OpenHands**: agent with file-edit, terminal and browser tools via LiteLLM; native function calling toggleable per provider; Devstral was trained in collaboration with All Hands specifically for the OpenHands scaffold — [OpenHands LLM overview](https://docs.openhands.dev/openhands/usage/llms/llms); [DEV on Devstral 2](https://dev.to/jangwook_kim_e31e7291ad98/devstral-2-run-mistrals-open-coding-agent-locally-13o).
- **Goose**: for models without reliable native tool calling, an experimental "tool shim": primary model is told to emit JSON for intended tool use; a second local "interpreter" model (default mistral-nemo) uses Ollama structured outputs (grammar-constrained JSON) to turn it into valid tool calls — [Goose docs: Ollama tool shim](https://block.github.io/goose/docs/experimental/ollama/); [tool shim guide](https://goose-docs.ai/docs/guides/tool-shim/). Known bug: OllamaInterpreter returned noop for all streaming tool-call fragments — [issue #8275](https://github.com/aaif-goose/goose/issues/8275); request to support non-Ollama shim models — [issue #2313](https://github.com/block/goose/issues/2313).
- **Codex CLI / Claude Code on local**: unchanged agent loops (native tool calling, large prompts) pointed at a local endpoint — [Ollama docs](https://docs.ollama.com/integrations/claude-code); [Codex discussion #3102](https://github.com/openai/codex/discussions/3102).

### Inferences
- The structured agents were designed for frontier models and are "ported" to local by shrinking prompts (Cline) or adding a shim (Goose); the minimal agents were local-friendly by construction.
- Grammar-constrained decoding appears mainly as a repair layer (Goose shim using Ollama structured outputs) rather than as the primary tool-call mechanism in mainstream tools.

### Gaps
- Exact current edit tools in OpenCode/Codex/Claude Code (e.g. apply_patch vs str_replace) and their compaction thresholds were not verified from primary source in this pass.
- No primary source found on Continue's agent mode with local models.

## Q3. Local/small-model adaptations and documented failure modes

### Takeaway
The #1 failure across every tool is Ollama's small default context (2k–4k) silently truncating the system prompt and tool schemas, causing raw-text tool calls and looping. After that: edit-format mismatch (one YAML line can flip 0%→100%), chat-template/tool-call parser bugs in specific model families, and reasoning ("thinking") tokens burning the time budget.

### Cited Findings
- Ollama "silently discards context that exceeds the window"; default 2k; Aider auto-sets `num_ctx` per request to fit the prompt plus an 8k reply buffer, overridable via `num_ctx` in model settings; "especially dangerous because many users don't even realize" — [Aider Ollama docs](https://aider.chat/docs/llms/ollama.html).
- OpenHands: Ollama default 4096 is "way too small — not even the system prompt will fit"; set `OLLAMA_CONTEXT_LENGTH=32768` (min 22000) and `OLLAMA_KEEP_ALIVE=-1`; "Some local models may struggle with reliable tool use… If behavior resembles a chatbot with failed tool calls, model capability—not setup—is likely the issue." Recommends Qwen3.6-35B-A3B; Apple Silicon needs ≥64 GB for quantized variants — [OpenHands local LLM docs](https://docs.openhands.dev/openhands/usage/llms/local-llms).
- OpenCode: truncation makes "the model lose the very instructions that tell it how to call tools," producing loops or raw function text instead of edits; recommend `OLLAMA_CONTEXT_LENGTH=65536`; tool calling stabilises ~16–32K; use `OLLAMA_FLASH_ATTENTION=1` and `OLLAMA_KV_CACHE_TYPE=q8_0` to halve KV cache — [localaimaster (secondary)](https://localaimaster.com/blog/opencode-ollama-setup); models "reluctant to use tool calls"/aborted tool calls — [OpenCode issue #1068](https://github.com/anomalyco/opencode/issues/1068).
- Local models in OpenCode "lose the thread across many coordinated edits more often," degrade in long sessions (compaction), and "guess confidently" on ambiguous tasks; scoped tasks, codebase Q&A, boilerplate work reliably at 30B class — [localaimaster (secondary, opinion)](https://localaimaster.com/blog/opencode-ollama-setup).
- Edit-format A/B (Aider, 16 GB VRAM, Ollama): qwen3-coder:30b `diff` 0/100 vs `whole` 100/100 (26 s); devstral 100/100 both (whole 53 s, diff 98 s); qwen2.5-coder:14b 100/100 both. Thinking models (gpt-oss:20b, deepseek-r1:14b, qwen3.5:27b) timed out — "the thinking block alone can exhaust the budget"; fix `system_prompt_prefix: "/no_think"` for qwen3. Pre-scaffolding project structure lifted qwen3-coder:30b from 0/100 to 90/100 on a from-scratch task. Context truncation produced "confused" output on turn 3+ — [LosTechies, June 2026 (single-author blog, small tasks)](https://lostechies.com/erichexter/2026/06/03/local-llm-bench-part-4-harness-optimization/).
- Small models "drift out of exact diff or search/replace formats"; Aider "rewards the 22B+ class" — [llmconfigurator (secondary)](https://llmconfigurator.com/en/guides/coding-agents/aider-with-local-llms).
- Qwen 3.5 27B tool calling "completely non-functional" in Ollama: trained on Qwen3-Coder XML format (`<function=name><parameter=key>`) but parser/system prompt mismatched; renderer omits closing `</think>` when a turn has thinking + tool calls and no text, corrupting later turns; repetition penalties silently ignored — [Ollama issue #14493](https://github.com/ollama/ollama/issues/14493).
- Qwen3-Coder tool calling was broken in early GGUF builds, fixed with a new chat template (Aug 2025) and llama.cpp `--jinja` — [Unsloth HF discussion](https://huggingface.co/unsloth/Qwen3-Coder-30B-A3B-Instruct-GGUF/discussions/10); [Unsloth docs](https://unsloth.ai/docs/models/tutorials/qwen3-coder-how-to-run-locally).
- Goose: "tool calling is a significant limitation for many open models today, even those with the technical capability"; 7B–14B models most often emit tool calls as raw text/malformed XML — [Goose discussion #1403](https://github.com/block/goose/discussions/1403) (and secondary summaries).
- Cline local troubleshooting: enable compact prompt, disable KV cache quantization if unresponsive, reduce context or reload model on degradation; recommends Qwen3 Coder 30B 4-bit, context up to 262,144 — [Cline blog](https://cline.bot/blog/local-models).
- Crush/OpenCode/Cline community shortlist (Aug 2026): qwen3-coder:30b first, devstral:24b for 16 GB, qwen3:8b only for small scoped tasks — [localaimaster Crush guide (secondary)](https://localaimaster.com/blog/crush-ollama-setup).

### Inferences
- A harness must own the context-length setting (pass `num_ctx` per request like Aider, or verify `OLLAMA_CONTEXT_LENGTH`) and detect truncation, rather than trusting server defaults.
- Tool-call reliability is model-family- and template-specific and changes with Ollama releases; a harness needs a per-model profile (edit format, tool-call mode, thinking on/off, context) and a fallback text-parse path.
- On a 64 GB M1 Max, 30B-A3B MoE coders (qwen3-coder:30b, Qwen3.6-35B-A3B) at 32–64k context are the realistic tier; OpenHands' "≥64 GB" note puts the owner right at the floor.

### Gaps
- No primary data on MLX-served models with these agents beyond the Codex gpt-oss guide.
- No rigorous measurements of looping rates or hallucinated-file rates per tool; evidence is anecdotal.

## Q4. Published evidence: local vs hosted success rates

### Takeaway
Hard evidence is thin and dated. Aider's leaderboard (last updated Nov 2025) shows a large gap: best open-weight ~74% (DeepSeek-V3.2 reasoner, not runnable on 64 GB) vs gpt-5 high 88%; laptop-scale open models score 16–40%. Serving details (context, quantization) can move scores by 20 points.

### Cited Findings
- Aider polyglot (225 Exercism exercises): DeepSeek-V3.2-Exp Reasoner 74.2%, R1-0528 71.4%, Qwen3-235B-A22B 59.6%, Kimi K2 59.1%, gpt-oss-120b (high) 41.8%, Qwen3-32B 40.0%, Qwen2.5-Coder-32B 16.4% (whole), Llama 4 Maverick 15.6%, Codestral 25.01 11.1%; hosted gpt-5 (high) 88.0%, o3-pro 84.9%, Gemini 2.5 Pro 83.1%. Last updated 20 Nov 2025 — [Aider leaderboards](https://aider.chat/docs/leaderboards/). Note these were mostly run through hosted providers of open weights, not on local hardware.
- Same model, different serving (Aider, Nov 2024, older benchmark): Qwen2.5-Coder-32B 72.2% (best providers/MLX), Ollama fp16 71.4%, Ollama q2_K 61.7%, Ollama fp16 with default 2k context 51.9% — [Aider blog "Details matter with open source models"](https://aider.chat/2024/11/21/quantization.html). (Dated; uses older code-editing benchmark.)
- mini-SWE-agent >74% SWE-bench Verified — with frontier models, not local — [README](https://github.com/swe-agent/mini-swe-agent).

### Inferences
- Expect local 30B-class models to succeed on scoped, well-specified tasks and to fail more on multi-file/long sessions; a requirements→milestones flow that produces small, precise tasks plays to local strengths.

### Gaps
- No 2026 leaderboard entries found for qwen3-coder:30b, Qwen3.6-35B-A3B, Devstral 2 or gpt-oss-20b on polyglot; no SWE-bench numbers verified for local-served runs in this pass.

## Q5. Ideas worth stealing for a requirements → architecture → milestones → implement → independent-review harness

### Takeaway
Steal: per-model profiles (Aider), harness-controlled context sizing (Aider), bash-only stateless actions with linear history (mini-SWE-agent), compact local prompts with fewer tools (Cline), a constrained-decoding repair step for malformed tool calls (Goose shim), pre-scaffolding, and thinking control per phase.

### Cited Findings (supporting sources as above)
- Per-model settings file controlling edit format/context/prompt prefix — [Aider Ollama docs](https://aider.chat/docs/llms/ollama.html); [LosTechies](https://lostechies.com/erichexter/2026/06/03/local-llm-bench-part-4-harness-optimization/).
- Dynamic `num_ctx` = prompt + reply buffer — [Aider Ollama docs](https://aider.chat/docs/llms/ollama.html).
- Bash-only, no tool-calling API, linear trajectory, stateless subprocess — [mini-SWE-agent](https://github.com/swe-agent/mini-swe-agent).
- ~10%-size compact prompt dropping MCP/extras for local — [Cline docs](https://docs.cline.bot/running-models-locally/overview).
- Interpreter model + Ollama structured output to rescue tool calls — [Goose tool shim](https://block.github.io/goose/docs/experimental/ollama/).
- Scaffolding before the model starts raised from-scratch success 0→90/100 — [LosTechies](https://lostechies.com/erichexter/2026/06/03/local-llm-bench-part-4-harness-optimization/).
- Model trained for a specific scaffold (Devstral↔OpenHands) does best in that scaffold — [DEV](https://dev.to/jangwook_kim_e31e7291ad98/devstral-2-run-mistrals-open-coding-agent-locally-13o).

### Inferences
- Use `whole`-file edits (or small-file rewrites) as the default for local models, with search/replace only for models proven on it; verify edits by applying + running tests, not by trusting the model.
- Keep each implement step small (one task, short context, fresh session) instead of relying on compaction — compaction-driven degradation is a cited local failure mode.
- Make the independent review a fresh-context run (possibly with a different local model) reading the diff + acceptance criteria; it naturally avoids long-context drift.
- Turn thinking on for planning/review phases and off (`/no_think`) for edit/execute steps to avoid timeouts.
- Add harness-side guards: loop detection (repeated identical actions), file-existence checks before edits (anti-hallucinated paths), truncation detection (prompt tokens vs `num_ctx`), and a text-parse fallback when native tool calls fail.
- Since phone-triggered jobs run unattended, prefer the stateless, sandboxable action model of mini-SWE-agent over interactive approval gates.

### Gaps
- No source evaluated a full requirements→review pipeline on local models; recommendations above are inferences.
