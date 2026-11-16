TASK M63zzzzzzf-T1 — known-good replies for e2e-front-end-screen (React on the screen kit) that replay to done with no refusal

Tier: Top (opus). Routing: reason_code CROSS_CUTTING — the replies must satisfy every server gate across the whole pipeline for a screen feature (feature questions/plan/checks, scenario proposal/review and any step definitions, job plan, red test typecheck/lock, green code typecheck/lint/unit/scenarios in the simulated page) on the kit-laid React project; correctness spans many server components.

FIRST read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzf-rules.txt and follow it exactly.

Goal:
Write .harness/e2e/known-good/e2e-front-end-screen/ — manifest.json + one reply file per model step a full run of e2e-front-end-screen asks for + README.md — so that `cd server && bun scripts/e2e-replay.ts --feature e2e-front-end-screen` ends PASS (feature done, no refusal, no scripted-model failure) on the current code, in under 15 minutes.

Context:
- Feature (from .harness/e2e/test-features.json): name e2e-front-end-screen, language typescript, request "Front end screen with a header a text input field and a submit button", the runner answers every question with "Keep it simple".
- It is a screen feature: the server lays the screen kit onto the project before job 1 as one server commit ("Screen kit set up by the server") and asks NO framework question (FR242 (2),(3); built in M63zzzzzza / M63zzzzzzba / M63zzzzzzbb). The replies must build the screen with React on the kit (e.g. a component in src/*.tsx rendered by src/App.tsx, unit tests with @testing-library/react under the happy-dom preload). Keep it small and correct: what a good model would answer, the simplest plan that does the request (one job is fine if the server accepts it).
- Copy the e2e-word-count set's shape exactly: each reply file is the model's message.content verbatim; manifest steps match by keys (Object.keys(format.properties).join(",")) and optional text marker; list every known step, marking the ones a passing run does not ask as not_asked: true with replies []. A screen feature may ask steps word-count did not (e.g. step definitions / step definition review if a feature check needs a step that is not a check-menu step, browser/page checks) — read the server code that builds each request and the job events of your replay runs (replay.md, model-requests.jsonl, model-messages.jsonl, and the test server's job records reported in replay.json) to find out exactly what is asked and what each gate accepts. Prefer check-menu steps if they express the checks properly.
- Iterate: write replies, run the replay, read the result, fix genuinely wrong replies, re-run. Respect the WRONG-REFUSAL RULE in the rules file.
- README.md as the word-count one: the commit the replies were written for (git rev-parse --short HEAD at writing; currently 24ff7359), the feature, what the replies build, how to run the replay, the passing run folder id with exit code, durationMs, refusals 0, model failures 0, replies unused, the line showing the kit commit before job 1 and that no framework question was asked, and the steps table (asked / not asked with why).

Relevant Requirements:
FR244 (1),(2); FR242 (2),(3),(5); AC243. Milestone criteria (verbatim):
- M63zzzzzzf-AC1: "Replies: `.harness/e2e/known-good/e2e-front-end-screen/` and `.harness/e2e/known-good/e2e-list-screen/` each hold a reply for every model step a full run asks for, React on the screen kit, with a README naming the commit (AC243, FR244 (1))." (this task: the e2e-front-end-screen half)
- M63zzzzzzf-AC2: "The e2e-front-end-screen replay ends done with no refusal on the current code in under 15 minutes, the run showing the kit commit before job 1 and no framework question (time and result file in Evidence) (AC243, FR244 (2), FR242)."

Acceptance Criteria:
- .harness/e2e/known-good/e2e-front-end-screen/manifest.json (feature "e2e-front-end-screen") + reply files + README.md exist; every manifest step with replies lists files that exist; every reply file is listed by the manifest; every reply file parses as JSON whose keys are within its step's match.keys.
- The final replay `cd server && bun scripts/e2e-replay.ts --feature e2e-front-end-screen` exits 0 with PASS, refusals [], modelFailures [], durationMs < 900000; replies unused 0 (or each unused one explained in the README).
- The project's code the replies write is React on the kit (.tsx, @testing-library/react), and the run's events/git log show the server's screen kit commit before job 1 and no framework question.
- No file outside the allowed list changed (git status shows only your new folder plus new replay run folders).

Relevant Files:
- .harness/e2e/known-good/e2e-word-count/ (model), .harness/e2e/test-features.json
- server/scripts/e2e-replay.ts, server/scripts/e2e-scripted-model.ts, server/scripts/e2e-runner.ts
- kits/typescript-screen/ ; server/src (read only: feature planning, screen kit laying, check menu, scenarios, red/green gates, worker turn actions)

Files Allowed To Change:
- .harness/e2e/known-good/e2e-front-end-screen/** (new)
- new run folders .harness/evidence/e2e/replay-*/ written by the replay command itself

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. Do not introduce dependencies beyond the kit's. Do not weaken tests. No server/src, server/scripts or kits change (rules file).

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun scripts/e2e-replay.ts --feature e2e-front-end-screen
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-scripted-model.test.ts scripts/e2e-replay.test.ts

Return:
- Summary (steps asked, reply files, what the code is, number of replay iterations and why each earlier one failed)
- Final replay: run folder path, exit code, final line verbatim, durationMs, refusals, model failures, unused replies; the evidence line for the kit commit before job 1 and for no framework question
- Files changed
- Tests run (with counts)
- Test result (PASS / FAIL / BLOCKED)
- Unresolved issues (incl. any wrong refusal per the rules file)
