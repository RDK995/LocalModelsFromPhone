TASK M63zzzzzza-C2 — cycle 1 finding F1 (OPTIONAL): tsconfig reported "kept" although DOM was added

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — small isolated change with a stated input/output and a unit test.

FIRST read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzza-rules.txt and follow it exactly. Finding text: .harness/reviews/M63zzzzzza-cycle1.md, the "Severity: OPTIONAL" block.

Goal:
When a project's tsconfig.json has its own jsx value different from the kit's (e.g. "preserve") but lacks DOM in compilerOptions.lib, mergeTsconfig in server/src/jobs/screenKitLay.ts adds DOM and writes the file yet reports it as kept, so layKitOrStop in server/src/http/featureRoutes.ts emits screen_kit_file_kept saying tsconfig.json "was kept as it is and not overwritten". Make the reported outcome truthful: in that partial-merge case the feature event must say DOM was added and the project's own jsx setting was kept (e.g. a distinct detail such as "tsconfig.json: DOM added to lib; your own jsx setting \"preserve\" was kept"), not that the file was left untouched. Keep the existing behaviour for every other case (full merge, already-has-DOM-and-own-jsx truly untouched, etc.) exactly as it is.

Relevant Requirements: FR242 (2) (a project file the kit would replace is left byte-for-byte and named in a feature event; merges add DOM / react-jsx), M63zzzzzza-AC2, AC3.

Acceptance Criteria:
- New unit test in a NEW test file server/src/jobs/screenKitLayTsconfig.test.ts: tsconfig with jsx "preserve" and lib ["ES2022"] → after the merge lib includes "DOM" and "ES2022", jsx stays "preserve", and the returned result distinguishes this partial merge from a truly kept file (assert on whatever field you add, e.g. a `partial`/`note` value). Written red first (fails before the change), then green.
- If featureRoutes.ts detail text changes for this case, the new wording is covered by the unit test or by a NEW route test file; existing test files are not edited.
- `cd server && bun run typecheck` exit 0; the Tests command passes.

Relevant Files:
- server/src/jobs/screenKitLay.ts (mergeTsconfig and its caller/return type)
- server/src/http/featureRoutes.ts (layKitOrStop, kept() detail text)
- server/src/jobs/screenKitLay.test.ts, server/src/http/featureScreenKit.test.ts (read only — existing; do not edit)

Files Allowed To Change:
- server/src/jobs/screenKitLay.ts
- server/src/http/featureRoutes.ts
- server/src/jobs/screenKitLayTsconfig.test.ts (new)
- server/src/http/featureScreenKitTsconfig.test.ts (new; attempt 2)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests; do not edit existing test files.
- No prompt or schema change; kits/ unchanged.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/screenKitLayTsconfig.test.ts src/jobs/screenKitLay.test.ts src/http/featureScreenKit.test.ts src/jobs/screenKit.test.ts src/http/featureScreenKitTsconfig.test.ts

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues

Previous Attempt(s):
- Attempt 1 (Cheap/haiku): changed mergeTsconfig to return { kept, partial? }, layScreenKit `set` result gained partial: {path, note}[], layKitOrStop emits screen_kit_file_kept per partial with detail `The project's own ${path} was merged, not left as it is: ${note}.`; added server/src/jobs/screenKitLayTsconfig.test.ts (3 cases). Tests 36/0, typecheck 0. FAILED verification on criterion 2: no test asserts the new featureRoutes.ts detail string (only the `note` substring is asserted by the unit test; no route test file added). That code is STILL IN THE WORKING TREE (uncommitted) — start from it, do not redo it.
  Attempt 2 must: add a NEW route test file server/src/http/featureScreenKitTsconfig.test.ts (follow the setup in server/src/http/featureScreenKit.test.ts — read it, do not edit it) where an existing TypeScript project's tsconfig.json has jsx "preserve" and lib ["ES2022"], a screen feature is approved, and the test asserts the feature's screen_kit_file_kept event detail equals the full new wording for tsconfig.json, the kit commit's tsconfig.json has DOM in lib and jsx "preserve". Also add that new file to the Tests command run. Allowed files for attempt 2 add: server/src/http/featureScreenKitTsconfig.test.ts (new).
