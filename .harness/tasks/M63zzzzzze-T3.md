TASK M63zzzzzze-T3 — write the known-good replies for e2e-word-count (every model step, exact accepted formats), manifest and README, and iterate the replay until it ends done with no refusal

Tier: Top (opus). Routing: reason_code NO_TEST_ORACLE — the correct reply for every model step (feature questions, plan, checks, scenarios, job plans, red tests, worker turns, green code, review verdicts) must be authored against the server's exact accepted formats and gates; the only oracle is the whole replay, and a reply that is bent to fit a wrong gate would be undetectable.

FIRST read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzze-rules.txt and follow it exactly.

Context:
- T1 (commit 0442289a) built server/scripts/e2e-scripted-model.ts (loadKnownGood, classifyStep, startScriptedModel). Manifest `manifest.json`: `{ "feature": string, "steps": [ { "step": string, "match": { "keys": string, "text"?: string }, "replies": [file, ...], "not_asked"?: true } ] }`; `keys` = `Object.keys(req.format?.properties ?? {}).join(",")` ("" for no format); `text` = substring that must be in the joined message text, used to tell apart steps with the same keys; reply files hold the reply's `message.content` verbatim, served in order per step; unexpected/exhausted steps answer HTTP 500 and are recorded as failures.
- T2 (commit 349adc5d) built server/scripts/e2e-replay.ts: `bun scripts/e2e-replay.ts --feature <name> [--known-good <dir>] [--out-dir <folder>] [--max-ms <n>]` — own test server on a free port (not 7789/7799) in a temp home on the scripted model, in-process runFeature with no real server, writes replay.json / replay.md / model-requests.jsonl in the run folder (default `.harness/evidence/e2e/replay-<run id>/`), refusal list from job/feature events, exit 0 only on PASS.
- The feature: `e2e-word-count` in .harness/e2e/test-features.json. A stub model already drives a feature end to end: server/scripts/e2e-stub-model.ts (read it: it shows the keys of each step and minimal accepted reply shapes) and server/scripts/e2e-dry-run.ts. Prompt and schema sources are in server/src (feature questions/plan/checks, scenarios, job plan/split, red tests, worker actions, review). FR221's gate corpus (server/src/jobs/gateCorpus.test.ts and its fixtures) holds real accepted replies — useful format references.

Goal:
1. Under `.harness/e2e/known-good/e2e-word-count/` write: `manifest.json`; one file per reply (name them by step and order, e.g. `03-feature-plan.json`, `12-worker-turn-2.json`); and `README.md` naming the commit they were written for (`349adc5d` or the HEAD you wrote them against — say which), the feature, how to run the replay, and a table of every step: step name, what server request it answers (keys/text marker), reply files, or "not asked" with why. Steps to cover (FR244 (1)): feature questions, feature plan, feature checks and their rewrite, scenario proposals and reviews, job plans and splits, red tests, worker turns and green code, review verdicts; a step the e2e-word-count run never asks for is listed with `"not_asked": true` and an empty `replies`.
2. Each reply must be a CORRECT reply a good model would give: real working code and tests for the word-count feature, in the exact format the server accepts — not a minimal reply crafted to slip past a gate.
3. To learn what the server asks at each step you may make an ADDITIVE change to server/scripts/e2e-scripted-model.ts: e.g. record each request's messages (or a bounded excerpt) and its format schema in the request log entry, behind no flag or an option, with a new test case in server/scripts/e2e-scripted-model.test.ts. You may also make the replay stop at once (fail the run, stop servers, write the result) on the first scripted-model failure instead of waiting for the runner's stall/max time, with a new test in server/scripts/e2e-replay.test.ts. Existing expect lines in those test files must stay unchanged; only add.
4. Iterate: run the replay, read `<run folder>/replay.md`, replay.json and model-requests.jsonl, fix the replies/manifest, re-run. Use `--max-ms 600000` or less while iterating. Final run with the default max.
   How to run it: from server/, `bun scripts/e2e-replay.ts --feature e2e-word-count` as ONE Bash call with timeout 600000. It is a script run, not a bun test group. If the shell moves it to the background, wait for its completion notice — never poll, never sleep-and-check, never start a second copy while one runs. It must start only its own test server (never 7789, never 7799), and never the fix-loop driver.
5. WRONG REFUSAL RULE (from the milestone's Follow-ups): if the current code refuses a reply that is correct and in the step's accepted format, that is a wrong refusal by a server gate. Do NOT change the gate, do NOT bend the reply to fit it. Stop and return BLOCKED with: the gate (event kind and server/src file:line), the step, the server's reason verbatim, the reply file, and why the reply is correct. Distinguish this carefully from a reply that was genuinely wrong (bad format, broken code) — fix those.

Relevant Requirements:
FR244 (1)-(2) (.harness/requirements.md 5117-5130), AC243 (7055-7058). Milestone criteria (verbatim):
- M63zzzzzze-AC1: "Replies: `.harness/e2e/known-good/e2e-word-count/` holds a reply for every model step a full e2e-word-count run asks for (each step named; a step not asked noted), in the formats the server accepts, and a README naming the commit they were written for (AC243, FR244 (1))."
- M63zzzzzze-AC3: "Replay passes: the replay command (exact command recorded) starts its own test server on the scripted model, drives e2e-word-count through the e2e runner and ends done with no refusal on the current code, in under 15 minutes (time in Evidence); no request reaches the owner's server 127.0.0.1:7789 (AC243, FR244 (2))."

Acceptance Criteria:
- `cd server && bun scripts/e2e-replay.ts --feature e2e-word-count` exits 0 printing `PASS e2e-word-count: ...`; its replay.json has `pass: true`, `refusals: []`, `modelFailures: []`, runner pass, feature done, `durationMs` < 900000. Report the run folder path, durationMs, and `remaining` (unused replies should be 0; if not, explain or remove them).
- manifest.json covers every FR244 (1) step category above, each with replies or `not_asked: true`; README lists them and names the commit.
- No request to 127.0.0.1:7789 (state how you checked: e.g. the runner's requests list in the run folder and that no realServer option is passed).
- Focused tests still pass (below).

Files Allowed To Change:
- .harness/e2e/known-good/e2e-word-count/** (new)
- server/scripts/e2e-scripted-model.ts and server/scripts/e2e-scripted-model.test.ts (additive only, see Goal 3)
- server/scripts/e2e-replay.ts and server/scripts/e2e-replay.test.ts (additive only, see Goal 3)
- .harness/evidence/e2e/replay-*/ (run folders the replay writes)
- .harness/evidence/M63zzzzzze-T3-worker.log (your validation log)
- .harness/tasks/M63zzzzzze-T3-handoff.md (only if you return CONTINUE)

Constraints:
- No server/src change at all (FR244 (4)). No prompt text or reply schema changes. No new dependencies beyond what the feature's own build installs from the normal registry.
- If you near your context limit with work remaining, write the handoff artifact (what is written, which step the last replay reached, the last run folder, what is next) and return CONTINUE.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-scripted-model.test.ts scripts/e2e-replay.test.ts scripts/e2e-dry-run.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun scripts/e2e-replay.ts --feature e2e-word-count

Return:
- Summary (steps covered with reply counts, not-asked steps, commit named in README, any additive script changes)
- Final replay: run folder, exit, final line, durationMs, refusals, modelFailures, remaining
- How 7789 was ruled out
- Files changed
- Tests run (with pass/fail counts)
- Test result (PASS / FAIL / BLOCKED / CONTINUE)
- Unresolved issues (including any reply you believe a gate wrongly refused)
