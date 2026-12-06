TASK — M51zo T1

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "new phone screen section, client calls and helper functions with tests across ~5 files of an existing pattern (package request)".

Goal:
The phone's job screen shows a pending library-step replacement request (FR84): the step's sentence and the reason, the old and new code folded (hidden) by default and shown when the owner unfolds them, and Allow and Refuse buttons that call the server's library-step allow and refuse routes for that job. The existing package request section keeps working as before. Mirror the existing package-request pattern exactly.

Background (decided facts, do not re-derive):
- Server routes already exist (M51zk): `POST /v1/jobs/{id}/library-step/allow` and `POST /v1/jobs/{id}/library-step/refuse` (server/src/http/jobRoutes.ts ~238-251), body optional `{confirm: true}`, same as the package routes.
- Shared types already exist in shared/api.ts: `JobView.waiting_for` includes `"library_step"`; `JobView.library_step_requests?: JobLibraryStepRequest[]` (oldest first; the pending one is last with `decision: null`); `JobLibraryStepRequest` has `step` (the sentence), `pattern`, `where`, `reason`, `old_code`, `new_code`, `decision`. Do not change shared/api.ts unless typecheck requires it.
- Package-request pattern to mirror:
  - mobile/src/api/client.ts lines ~576-584 `allowPackage` / `refusePackage` (POST via `this.jobCall(..., confirm ? { confirm: true } : {})`); tests in mobile/src/api/client.test.ts ~3032-3036.
  - mobile/src/ui/jobsScreen.ts lines ~306-334 `PendingPackage`, `pendingPackage(job)`, `allowPackage(client, jobId, confirm?)`, `refusePackage(...)` via `act(...)`; tests in mobile/src/ui/jobsScreen.test.ts ~464-492 (fake client).
  - mobile/src/app/job/[id].tsx ~155 (`const pkg = pendingPackage(job)`) and ~366-392 (section testID="job-package", buttons testID="job-package-allow"/"job-package-refuse" using `runConfirmable`).
  - Screen structure tests (screens are .tsx, not bun-importable, so they are checked by source text): mobile/src/app-routing/jobsScreens.structure.test.ts, describe "job/[id].tsx".

Required behaviour (implement exactly this):
1. client.ts: add `allowLibraryStep(id, confirm?)` and `refuseLibraryStep(id, confirm?)` POSTing to `/v1/jobs/${encodeURIComponent(id)}/library-step/allow` and `/library-step/refuse`, labels "allow library step" / "refuse library step", same body rule as the package calls. Doc comments cite FR84.
2. jobsScreen.ts: add `PendingLibraryStep { step: string; where: string; reason: string; oldCode: string; newCode: string }` and `pendingLibraryStep(job): PendingLibraryStep | null` — null unless `waiting_for === "library_step"` and the last entry of `library_step_requests ?? []` exists with `decision === null`. Add `libraryStepCode(req: PendingLibraryStep, unfolded: boolean): { oldCode: string; newCode: string } | null` returning null when folded and both code strings when unfolded (this is the fold rule the screen uses). Add `allowLibraryStep` / `refuseLibraryStep(client, jobId, confirm?)` via `act`, typed `Pick<APIClient, "allowLibraryStep">` etc.
3. [id].tsx: `const libStep = pendingLibraryStep(job);` and a `useState(false)` fold flag (e.g. `const [libCodeOpen, setLibCodeOpen] = useState(false);`). Section testID="job-library-step" with heading "Library step replacement", the step sentence (testID="job-library-step-sentence"), `where` as a secondary line, the reason (testID="job-library-step-reason"), a toggle TouchableOpacity testID="job-library-step-code-toggle" labelled "Show old and new code" / "Hide old and new code", and when `libraryStepCode(libStep, libCodeOpen)` is non-null an "Old code" and "New code" block (testIDs "job-library-step-old-code", "job-library-step-new-code") in a monospaced style if the file has one, else the existing line style. Allow (testID="job-library-step-allow") and Refuse (testID="job-library-step-refuse") buttons using `runConfirmable((c) => allowLibraryStep(clientRef.current, job.id, c))` / refuse likewise. Place it directly after the package section. Use the existing `look` colours and `styles`; do not add new dependencies.
4. If the jobs list row text in jobsScreen.ts maps `waiting_for` values to a label (check `toJobRows`/`toJobView` or similar), make sure `"library_step"` gets a sensible label consistent with "package"; only if such a mapping exists and lacks it.

Acceptance Criteria (the milestone's, this task covers AC1-AC3):
- M51zo-AC1: In the app's tests, the job screen for a job waiting for a library-step replacement answer shows the step's sentence and the reason, with the old and new code folded by default and shown when unfolded.
  -> jobsScreen.test.ts: tests prefixed "M51zo-AC1:" for pendingLibraryStep (returns sentence/where/reason/both codes for a pending request; null when waiting_for is other, when list empty, when last has a decision) and libraryStepCode (null when folded, both codes when unfolded). jobsScreens.structure.test.ts: a "M51zo-AC1:" test that [id].tsx calls pendingLibraryStep, has a `useState(false)` fold flag used with libraryStepCode, and contains the testIDs job-library-step, job-library-step-sentence, job-library-step-reason, job-library-step-code-toggle, job-library-step-old-code, job-library-step-new-code, and that the old/new code testIDs appear only inside the block guarded by the libraryStepCode result (slice the source like existing tests do).
- M51zo-AC2: In the same tests, Allow and Refuse call the server's library-step allow and refuse routes for that job, and a job waiting for a package request still shows the package request as before.
  -> client.test.ts "M51zo-AC2:" test: allowLibraryStep/refuseLibraryStep POST to the two paths for the given id with optional confirm (mirror the package test). jobsScreen.test.ts "M51zo-AC2:" tests: allowLibraryStep/refuseLibraryStep helpers call the fake client with the job id (and confirm) and map errors as the package helpers do; pendingPackage still returns the package request for a waiting_for "package" job and pendingLibraryStep returns null for it (and vice versa). Structure test "M51zo-AC2:": the Allow/Refuse testIDs call allowLibraryStep/refuseLibraryStep with job.id via runConfirmable, and the job-package section with job-package-allow/refuse is still present.
- M51zo-AC3: The app's test suite and typecheck pass with no test removed or weakened, and `cd server && bun run typecheck` passes with the shared API types.

Red -> Green: write the new tests first, run them and record the failing output (Red), then implement (Green). Record the Red output in your return.

Relevant Files:
- mobile/src/api/client.ts, mobile/src/api/client.test.ts
- mobile/src/ui/jobsScreen.ts, mobile/src/ui/jobsScreen.test.ts
- mobile/src/app/job/[id].tsx
- mobile/src/app-routing/jobsScreens.structure.test.ts
- shared/api.ts (reference; change only if typecheck requires)

Files Allowed To Change:
- mobile/src/api/client.ts
- mobile/src/api/client.test.ts
- mobile/src/ui/jobsScreen.ts
- mobile/src/ui/jobsScreen.test.ts
- mobile/src/app/job/[id].tsx
- mobile/src/app-routing/jobsScreens.structure.test.ts
- shared/api.ts (only if typecheck requires)

Constraints:
- Follow existing repository patterns (the package request is the template).
- Do not change unrelated behaviour.
- Do not introduce dependencies.
- Do not weaken, remove, or skip any existing test.
- Do NOT run the server test suite (only `bun run typecheck` in server). Never run tests in the background.
- Shell hook rejects any command text containing the word "while" and a standalone `sleep`.
- No git stash, no commits (the orchestrator commits).

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun test && bun run typecheck && cd ../server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result (including the Red failing output)
- Unresolved issues
