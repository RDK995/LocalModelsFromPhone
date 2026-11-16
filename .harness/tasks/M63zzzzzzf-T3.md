TASK M63zzzzzzf-T3 — test that the known-good folder matches the test features list

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — one new test file whose assertions this packet states; settled folder format.

FIRST read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzf-rules.txt and follow it exactly.

Goal:
New test file server/scripts/e2e-known-good.test.ts (bun:test) that checks .harness/e2e/known-good/ against .harness/e2e/test-features.json.

Relevant Requirements:
FR244 (1),(4); AC243. Milestone criterion (verbatim): M63zzzzzzf-AC4: "A test (e.g. server/scripts/e2e-known-good.test.ts) checks one known-good folder per feature in test-features.json, each with a README naming a commit and replies that parse in their step's format; no server/src change from Baseline; existing test assertions unchanged; server typecheck and the focused groups pass with counts recorded (AC243, FR244 (4))."

Acceptance Criteria (the test asserts exactly these):
1. Resolve the repo root from the test file (import.meta.dir/../..). Read test-features.json; the set of feature names equals the set of sub-folders of .harness/e2e/known-good/ (one folder per feature, no extra folders, none missing). Currently three: e2e-front-end-screen, e2e-word-count, e2e-list-screen.
2. For each feature folder: README.md exists and contains a commit id — a backticked hex string of 7-40 chars matching /`[0-9a-f]{7,40}`/ on a line that contains the word "commit" (case-insensitive).
3. For each feature folder: manifest.json loads with `loadKnownGood(dir)` from server/scripts/e2e-scripted-model.ts (read it for the export and its return shape) without throwing, and its `feature` equals the folder name.
4. For each manifest step with replies: every listed reply file exists; every *.json file in the folder except manifest.json is listed by exactly one step (no orphan replies); a step with `not_asked: true` has replies [].
5. "Parses in its step's format": every reply file's text parses with JSON.parse to a plain object (not array/null), and every key of that object is in the step's `match.keys` split on ",".
6. Use one `test(...)` per feature (test.each or a loop over the features list), so a failure names the feature.

Red first: write the test before nothing else needs to change; since the folders already exist it will likely pass at once — to see it go red, temporarily point it at a scratch copy in a temp dir with one reply key removed from match.keys, or simply describe in the return that you ran it once against a deliberately broken temp copy (via an env var or a helper function taking the root) and saw it fail; keep the final file pointed at the real repo folders. Simplest: export nothing; structure the checks as a function `checkKnownGood(root): string[]` (problems list) inside the test file, and add one extra test that builds a broken temp copy (mkdtemp, copy one feature folder, add an extra key to one reply) and expects a non-empty problems list.

Relevant Files:
- .harness/e2e/test-features.json, .harness/e2e/known-good/*/ (read only)
- server/scripts/e2e-scripted-model.ts (read only: loadKnownGood)
- server/scripts/e2e-replay.test.ts (style model)

Files Allowed To Change:
- server/scripts/e2e-known-good.test.ts (new)

Constraints:
- Follow existing repository patterns. No other file changes. No dependencies. Do not weaken tests. Short header comment citing FR244 (1)/(4), AC243.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-known-good.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck

Return:
- Summary (tests and what each checks; the broken-copy red check and its result)
- Files changed
- Tests run (with pass/fail counts)
- Test result (PASS / FAIL / BLOCKED)
- Unresolved issues
