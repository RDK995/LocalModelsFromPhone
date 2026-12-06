# Ken Code timing study

Run on 2026-10-08 on the owner's Mac, Ollama version 0.32.14 (the version FR77 pins), default (non-MLX) engine, `think: false`, `temperature: 0`.

## Summary in plain words

**What we measured.** We took seven coding models and timed them on this Mac. We measured how fast each reads a long prompt, how fast it writes, whether it remembers a prompt it just saw, how long it takes to load and how much memory it uses, whether it gives a usable answer in the required format, and whether it makes small code edits correctly.

**How long a typical job takes.** We pictured a typical job: one planning step, four small tasks, one task redone, about eight steps per task, and the project's checks after each task. On the three fastest setups this comes to **about 13 to 14 minutes**. The three slow 27B models (`qwen3.6:27b`, `qwen3.8:27b` and the huihui 27B) would take **about 37, 43 and 37 minutes** even when remembering works, and about 90 minutes when it does not. They also timed out on the 32K prompt, which is why we rule them out. If the model does not remember earlier prompts, the best models take 20 to 37 minutes instead. Every number rests on stated guesses (see "Projected job time").

**What it means.** A typical job is a coffee-break length wait, not an all-afternoon one. All seven models gave a valid answer in the required format 100 times out of 100. No edit failed to apply for any of them. About 11 to 16 of 20 edits came out exactly right, and the rest applied but differed from the expected file, so the checks (tests, typecheck) and the owner's sign-off must still decide whether work is right.

### Recommendations (the owner decides; Decisions records the choice)

**(a) Queue mode: start at once.** A typical job is about 14 minutes, and a bad one stays under an hour with the caps below. Waiting for a tap on "Run queue" adds a step the owner will often forget. The one reason to prefer "run on my word": while a job runs, the Mac is busy with that model and chat has to wait. If the owner finds that annoying, switch to "run on my word". The study did not measure chat and a job competing for the Mac.

**(b) Job model: `qwen3.5:35b-a3b`, with a fixed `num_ctx` of 32 768.** It is the fastest in this study at reading prompts (857 tokens per second at 4K, 506 at 32K), writes at 42 tokens per second at 4K, was 100/100 valid, got 13/20 edits right either way, uses 23.4 GB, and is already installed and already the model the server keeps loaded, so a job does not have to swap models. `qwen3.6:35b-a3b` is practically tied (13.5 minutes against 13.0). `qwen3-coder:30b` is a close runner-up at 14.3 minutes with the best memory of earlier prompts (second read costs 0.9% of the first) and the smallest footprint (20.8 GB), but it is slower on long prompts when memory of earlier prompts does not help (159 tokens per second at 32K) and got only 11/20 search/replace edits right. `qwen3-coder-next:latest` got the most edits right of the fast group (14/20) but needs 52.3 GB of a 64 GB Mac and 16 s to load, so it is not worth the risk. We keep 32 768 because a full 32K-class prompt took about 60 s to read on the 35B models, and typical job prompts (about 6K to 12K tokens) are far smaller; the study itself used 40 960 so that its ~32K test fit, and 32 768 uses slightly less memory than the 23.4 GB recorded at 40 960.

**(c) Caps.** Per-task turn cap: **12** (the projection assumes 8 turns). Per-task wall-clock cap: **8 minutes** (a projected attempt takes under 2 minutes on the recommended model). Task attempt cap: **5** (the default). Per-job time budget: **60 minutes** (a typical job is about 13 minutes; this leaves room for thinking-on retries and one re-plan). If the owner chooses a slower model, scale the wall-clock cap and budget by the ratio of its projected time.

**Things the figures do not settle.** Thinking was off in every call, so thinking-on retries and thinking-on planning are not measured. We assumed 2 000 output tokens for the planning call; a thinking model that writes 8 000 tokens at 42 tokens per second adds about 2.5 more minutes. The edit exam had 20 small edits per model, so a difference of 1 or 2 edits is noise.

## Candidates and versions

- Ollama version: `ollama --version` gave 0.32.14 (from `preflight.txt`); this is the version FR77 pins.
- Seven candidates: `qwen3-coder:30b`, `qwen3.6:27b`, `qwen3.8:27b`, `qwen3.5:35b-a3b` (installed), `qwen3.6:35b-a3b` and `qwen3-coder-next:latest` (pulled for the study; exact tags confirmed in `tags.txt`: digests 8a43277aac50 and ca06e9e4087c respectively), and the seventh, added by the owner, `huihui_ai/Qwen3.6-abliterated:27b` (pulled afterwards, run last).
- All seven candidates: quantisation Q4_K_M, GGUF, and every call used `num_ctx` 40 960 (summary.json `num_ctx`), `keep_alive: -1`, `num_predict` 128 for speed, cache and load calls.
- Failed to load: none. Failed pulls: none (`driver.log`).
- Cut short: none of the seven runs was cut short by the 90-minute limit (every `status.txt` reads `exit: 0; cut short by 90 min limit: no`; the seventh finished 2026-10-08T09:52:02Z and `driver-extra.log` ends with `DONE`).
- `errors` entries: every summary.json has `errors: []`. The only failures recorded are inside the speed measurements: the 32K cold and warm calls for `qwen3.6:27b` (254.0 s and 300.1 s wall), `qwen3.8:27b` (281.3 s and 300.1 s) and the huihui 27B (see its `summary.json`) ended with `HTTP 0: {"error":"TimeoutError: The operation timed out."}`, shown as "n/a (timed out)" below. Their 4K, 16K, cache, load, decision and edit results are complete.
- Prompt sizes: the "~16K" and "~32K" prompts are really about 14.8K and 29.5K tokens (calibration `size_ratio` about 0.90), as shown in Table 1b. Table 1 cold rows exclude load time (load_duration is separate, Table 3).
- Seventh candidate: `huihui_ai/Qwen3.6-abliterated:27b` finished; its figures are final and sit in every table. It behaves like `qwen3.6:27b` (same 117/108 tok/s prefill, same slow dense group), as expected for the same base architecture.

## Figures

All figures come from each candidate's `summary.json`. Tok/s rounded to whole numbers, seconds to one decimal.

### Table 1: prefill / decode tokens per second (prefill / decode)

| Candidate | 4K cold | 4K warm | 16K cold | 16K warm | 32K cold | 32K warm |
|---|---|---|---|---|---|---|
| qwen3-coder:30b | 588 / 38 | 589 / 40 | 274 / 20 | 272 / 21 | 159 / 13 | 158 / 13 |
| qwen3.6:27b | 117 / 11 | 117 / 11 | 108 / 8 | 108 / 8 | n/a (timed out) | n/a (timed out) |
| qwen3.8:27b | 104 / 11 | 104 / 14 | 99 / 9 | 99 / 8 | n/a (timed out) | n/a (timed out) |
| qwen3.5:35b-a3b | 857 / 42 | 857 / 42 | 664 / 24 | 665 / 24 | 506 / 15 | 506 / 15 |
| qwen3.6:35b-a3b | 823 / 39 | 825 / 38 | 637 / 23 | 638 / 22 | 484 / 15 | 484 / 14 |
| qwen3-coder-next:latest | 496 / 34 | 501 / 35 | 428 / 21 | 428 / 21 | 342 / 14 | 343 / 12 |
| huihui_ai/Qwen3.6-abliterated:27b | 117 / 11 | 117 / 11 | 108 / 8 | 108 / 8 | n/a (timed out) | n/a (timed out) |

### Table 1b: actual prompt tokens sent (prompt_eval_count, cold call)

| Candidate | ~4K target | ~16K target | ~32K target |
|---|---|---|---|
| qwen3-coder:30b | 3713 | 14757 | 29499 |
| qwen3.6:27b | 3713 | 14830 | n/a |
| qwen3.8:27b | 3713 | 14830 | n/a |
| qwen3.5:35b-a3b | 3713 | 14830 | 29614 |
| qwen3.6:35b-a3b | 3713 | 14830 | 29614 |
| qwen3-coder-next:latest | 3713 | 14757 | 29499 |
| huihui_ai/Qwen3.6-abliterated:27b | 3713 | 14830 | n/a |

### Table 2: prompt-cache reuse (same ~16K prefix, new suffix)

| Candidate | 1st prompt_eval_count | 1st prefill s | 2nd prompt_eval_count | 2nd prefill s | 2nd/1st prefill time | 1st wall s | 2nd wall s |
|---|---|---|---|---|---|---|---|
| qwen3-coder:30b | 14763 | 54.3 | 14762 | 0.5 | 0.009 | 61.2 | 6.9 |
| qwen3.6:27b | 14837 | 137.9 | 14836 | 11.0 | 0.080 | 174.2 | 27.4 |
| qwen3.8:27b | 14837 | 149.3 | 14836 | 23.2 | 0.155 | 170.0 | 35.9 |
| qwen3.5:35b-a3b | 14837 | 22.3 | 14836 | 4.0 | 0.180 | 27.9 | 9.6 |
| qwen3.6:35b-a3b | 14837 | 23.3 | 14836 | 4.2 | 0.181 | 28.3 | 9.0 |
| qwen3-coder-next:latest | 14763 | 34.5 | 14762 | 1.7 | 0.049 | 41.1 | 8.0 |
| huihui_ai/Qwen3.6-abliterated:27b | 14837 | 138.1 | 14836 | 11.0 | 0.080 | 172.5 | 27.5 |

### Table 3: load time after unload and resident memory

| Candidate | load_duration s | /api/ps size GB | size_vram GB | /api/ps context_length | summary num_ctx |
|---|---|---|---|---|---|
| qwen3-coder:30b | 1.9 | 20.8 | 20.8 | 40960 | 40960 |
| qwen3.6:27b | 7.2 | 17.7 | 17.7 | 40960 | 40960 |
| qwen3.8:27b | 3.1 | 18.6 | 18.6 | 40960 | 40960 |
| qwen3.5:35b-a3b | 6.9 | 23.4 | 23.4 | 40960 | 40960 |
| qwen3.6:35b-a3b | 3.1 | 22.6 | 22.6 | 40960 | 40960 |
| qwen3-coder-next:latest | 16.2 | 52.3 | 52.3 | 40960 | 40960 |
| huihui_ai/Qwen3.6-abliterated:27b | 6.9 | 17.7 | 17.7 | 40960 | 40960 |

### Table 4: JSON decision validity (of 100)

| Candidate | valid | invalid | empty | thinking-leaked |
|---|---|---|---|---|
| qwen3-coder:30b | 100 | 0 | 0 | 0 |
| qwen3.6:27b | 100 | 0 | 0 | 0 |
| qwen3.8:27b | 100 | 0 | 0 | 0 |
| qwen3.5:35b-a3b | 100 | 0 | 0 | 0 |
| qwen3.6:35b-a3b | 100 | 0 | 0 | 0 |
| qwen3-coder-next:latest | 100 | 0 | 0 | 0 |
| huihui_ai/Qwen3.6-abliterated:27b | 100 | 0 | 0 | 0 |

### Table 5: edit apply rate (of 20 each)

| Candidate | S/R correct | S/R applied but wrong | S/R failed to apply | Whole-file correct | Whole-file applied but wrong | Whole-file failed to apply |
|---|---|---|---|---|---|---|
| qwen3-coder:30b | 11 | 9 | 0 | 13 | 7 | 0 |
| qwen3.6:27b | 15 | 5 | 0 | 14 | 6 | 0 |
| qwen3.8:27b | 16 | 4 | 0 | 14 | 6 | 0 |
| qwen3.5:35b-a3b | 13 | 7 | 0 | 13 | 7 | 0 |
| qwen3.6:35b-a3b | 13 | 7 | 0 | 13 | 7 | 0 |
| qwen3-coder-next:latest | 14 | 6 | 0 | 13 | 7 | 0 |
| huihui_ai/Qwen3.6-abliterated:27b | 15 | 5 | 0 | 15 | 5 | 0 |

### Table 6: projected wall time of a typical job

| Candidate | planning call s | first turn s | cached-prefix s per later turn | later turn s | one task attempt s | all 5 attempts s | load s | TOTAL min (cache works) | TOTAL min (no cache reuse) |
|---|---|---|---|---|---|---|---|---|---|
| qwen3-coder:30b | 56.4 | 13.9 | 0.34 | 13.2 | 106.0 | 529.8 | 1.9 | 14.3 | 36.6 |
| qwen3.6:27b | 216.1 | 64.9 | 7.77 | 40.7 | 349.8 | 1749.2 | 7.2 | 37.4 | 89.7 |
| qwen3.8:27b | 182.2 | 68.3 | 16.43 | 51.4 | 428.0 | 2140.1 | 3.1 | 43.3 | 95.3 |
| qwen3.5:35b-a3b | 52.0 | 10.6 | 2.85 | 11.3 | 89.7 | 448.4 | 6.9 | 13.0 | 20.5 |
| qwen3.6:35b-a3b | 56.8 | 11.2 | 2.98 | 12.2 | 96.3 | 481.4 | 3.1 | 13.5 | 21.4 |
| qwen3-coder-next:latest | 65.1 | 16.3 | 1.19 | 12.0 | 99.9 | 499.6 | 16.2 | 14.2 | 27.8 |
| huihui_ai/Qwen3.6-abliterated:27b | 216.1 | 65.0 | 7.78 | 40.7 | 350.1 | 1750.6 | 6.9 | 37.4 | 89.8 |

Notes: Table 2's "2nd/1st" is `ratio_prompt_eval_duration` from summary.json; both calls report almost the same `prompt_eval_count` (the cached tokens are still counted), so the time is what shows the reuse. Reading the table: `qwen3-coder:30b` reuses best (0.009), `qwen3-coder-next` 0.048, `qwen3.6:27b` and the huihui 27B about 0.08, `qwen3.8:27b` 0.155, and the 35B-A3B models only about 0.18 (4.0 to 4.2 s to re-read what took 22 to 23 s). In Table 3, `/api/ps` shows `context_length` 40 960 for every candidate, which is the study's `num_ctx`.

## Projected job time

FR68's job: one planning call, several tasks, a worker turn loop per task, then checks. The study did not run a job, so the time is built from the measured rates. Every number below is an assumption; change them and recompute.

Assumptions (the same for every candidate):
1. Planning: 1 call, 4 000 prompt tokens, 2 000 output tokens (thinking allowed, so a generous output).
2. Tasks: 4 tasks plus 1 retried attempt = 5 task attempts (FR71's first retry).
3. Turns: 8 worker turns per attempt (read, read, edit, check, edit, check, finish, with slack), each output a ~150-token JSON action.
4. First turn of an attempt: 6 000 prompt tokens, no cache reuse.
5. Later turns (7 per attempt): prompt about 12 000 tokens, of which 10 500 are the unchanged earlier prefix (cache reuse) and 1 500 are new.
6. Checks: 30 s per attempt (lint, typecheck, unit test) and 120 s for the final full suite and scenarios, the same for every model. (Guess; real project test times vary.)
7. One model load per job (Table 3's load_duration).
8. Rates: first turn and planning use the 4K warm prefill and decode rates (Table 1); later turns use the 16K warm rates. Cached-prefix cost per token = 2nd prefill seconds / 2nd prompt_eval_count from Table 2.
9. Excluded: thinking-on retries, re-planning, owner waiting time, edit-rejection retries, the model swap if chat has to reload.

Arithmetic, per candidate:
- planning = 4 000 / prefill_4K_warm + 2 000 / decode_4K_warm
- first turn = 6 000 / prefill_4K_warm + 150 / decode_4K_warm
- later turn = 1 500 / prefill_16K_warm + 10 500 x (cached s per token) + 150 / decode_16K_warm
- attempt = first turn + 7 x later turn
- total = planning + 5 x attempt + 5 x 30 + 120 + load
- "no cache reuse" replaces the later-turn prefill with 12 000 / prefill_16K_warm.

Worked example, `qwen3-coder:30b`: planning = 4 000 / 589.35 + 2 000 / 40.34 = 6.8 + 49.6 = 56.4 s. Cached s per token = 0.475575 / 14 762 = 0.0000322; 10 500 x that = 0.34 s. Later turn = 1 500 / 272 + 0.34 + 150 / 20.5 = 5.5 + 0.34 + 7.3 = 13.2 s. First turn = 6 000 / 589.35 + 150 / 40.34 = 10.2 + 3.7 = 13.9 s. Attempt = 13.9 + 7 x 13.2 = 106.0 s. Total = 56.4 + 530 + 150 + 120 + 1.9 = 858.3 s = 14.3 min. (Table 6 uses unrounded inputs, so hand arithmetic may differ by a tenth.)

Reading Table 6: the three fast MoE-style models are within a minute of each other (13.0 to 14.3 min), so pick between them on edits, memory and convenience, not speed. The dense 27B models are 3 times slower because they read at about 100 tokens per second. The "no cache reuse" column shows the cost if prefix reuse fails (for example after a change of the start of the prompt): `qwen3-coder:30b` grows most (14.3 to 36.6 min) because its long-prompt reading is the slowest of the fast group, the 35B-A3B models least (13.0 to 20.5 min).

## Raw outputs

Under `/Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M35-timing-study/`:
- `<candidate>/` for `qwen3-coder_30b`, `qwen3.6_27b`, `qwen3.8_27b`, `qwen3.5_35b-a3b`, `qwen3.6_35b-a3b`, `qwen3-coder-next_latest`, `huihui_ai_Qwen3.6-abliterated_27b`: `summary.json`, `raw/`, `run.log`, `status.txt`.
- `driver.log` (pulls and the six main runs), `driver-extra.log` (the seventh), `preflight.txt` (Ollama version, models, `/api/ps`), `postflight.txt`, `tags.txt` (tag choices), `run-study.sh`, `run-extra.sh`, `pull-*.log`.
- After each run the model that was loaded before (`qwen3.5:35b-a3b`, context 262 144) was restored (`restore.restored: true` in every summary).
