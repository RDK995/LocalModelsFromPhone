# M63zzzzzj report: where planning time goes, and which review model to use

## Purpose

This is the index for milestone M63zzzzzj, which answers FR227 (acceptance AC226). It is a report only: nothing was changed or switched. No product code, prompt or model setting was touched, the fix-loop driver was not started, and the owner's server was only read, never changed.

## Part 1 — where planning time goes

Full detail and the method: [planning-time.md](planning-time.md). Run used: vs5mqp (`.harness/evidence/e2e/2026-11-12T08-02-22-353Z-vs5mqp/`).

- Window: from the answers being marked finished (`/enough`, 08:05:18.289Z) to plan approval (09:11:41.464Z). Length 3983.2 s (66.39 min).
- Per kind of call:
  - feature_checks: 6 calls, 3878.1 s (64.64 min), 97.4% of the window.
  - feature_plan: 1 call, 103.1 s (1.72 min), 2.6% of the window.
- Retries share: 5 of the 6 feature_checks calls were refused by the form check and asked again, 3383.3 s = 84.9% of the window (see planning-time.md, "feature_checks calls refused (retried)").

## Part 2 — review models side by side

Full detail: [review-models.md](review-models.md). Raw model replies: [replies/](replies/).

- Scenario reviews replayed: 13. Both models gave a valid verdict on all 13 (no errors or timeouts).
- gemma4:31b and qwen3.8:27b-q8_0 agree on 9; they disagree on 4. In all 4 disagreements gemma fails the scenario and qwen passes it.
- gemma4:31b matches the original verdict on 13 of 13. qwen3.8:27b-q8_0 matches it on 9 of 13.
- Replay durations (as recorded in review-models.md): gemma 17-57 s, qwen 13-41 s. These include model load time when the other model was loaded, so they are rough.
- All 4 gemma failures in the disagreements cite the "the project folder has a package.json" step.
- Caveat from review-models.md: the replayed requests carry no `keep_alive` setting, so the replay used Ollama's default.

## Decisions left to the owner

1. Which model should check the scenarios: keep gemma4:31b, switch to qwen3.8:27b-q8_0, or pick something else?
   - Keep it: nothing changes. Gemma is stricter; in this sample it failed 4 scenarios that qwen passed.
   - Switch to qwen: scenarios that gemma rejects would start passing. This is a later settings change; nothing was switched now.
   - Something else: needs a new trial first.
2. Do you want to act on the time lost to refused feature checks? In the vs5mqp run, 84.9% of the wait was calls that the form check refused and asked again. This report proposes no fix.
   - Leave it: planning keeps taking about an hour when checks are refused.
   - Look at it in a later milestone: someone looks at why the checks keep being refused, before anything is changed.
3. Should the roughly 3460 s spent inside the feature_checks calls, which the model's own timers do not explain, get a further look? (planning-time.md, "Notes and observations".)
   - Yes: a later measurement finds where that time goes.
   - No: we accept that the data cannot say where it went.
4. Which qwen version counts as "qwen3.8:27b"? The replay used the q8_0 build, which is the one the coder uses. A plain qwen3.8:27b is also installed and was not tested.
   - q8_0 only: the q8_0 build is the one to compare.
   - Plain qwen3.8:27b: the plain build would need its own replay before a decision.

## What was not changed

- No product code, prompts or model settings were changed.
- The fix-loop driver was not started.
- The owner's server at 127.0.0.1:7789 only received read-only GET requests.
