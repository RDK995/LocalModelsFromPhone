## M63zzzu — A red-stage test that names a task file by its bare file name next to the test counts as using that file, and the turn-down for a page or style file says to read it

Status: DONE

### Outcome

FR191 (AC190). Fix loop round 1's fix (FR137 steps 3 and 4), during the job-model trial. Run 2026-11-10T03-49-27-072Z-vzcoje, diagnosis `.harness/evidence/e2e/2026-11-10T03-49-27-072Z-vzcoje/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. What failed: job 85a2fabe (create src/index.html), one task with files src/index.html and test file src/index.test.ts; the worker's red test (three attempts) read the page with path.join(__dirname, 'index.html') / path.resolve(__dirname, "index.html") and failed for the right reason (ENOENT src/index.html), but each time redContentCheck (server/src/jobs/redContent.ts:44) turned it down with "does not use src/index.html ... Import the code under test in the test file."; after the retries the split gave no valid plan and the job asked a task_question the unattended runner does not answer. testUsesTaskFiles (server/src/jobs/redTestShape.ts) resolves a literal without ./ or ../ from the project root, so 'index.html' never matched src/index.html, while its sibling literalCandidate (FR185 (2)) already reads a bare name next to the test file. Fix (FR191 (1)-(3)): (1) in testUsesTaskFiles, a string literal with no '/' is also resolved next to the test file (resolveSpecifier(testFile, './' + literal)) and counts when it matchesCandidate a candidate; the root-relative match is kept; describe/it/test titles are left out of the new match (as outOfTaskPaths does); inputs not mutated; (2) usesNoTaskFileReason ends with "Read <files> in the test file." when every candidate is non-importable (.html, .htm, .css, .scss, .sass, .less, .json, .md, .txt, .svg), any other list keeps today's text word for word; (3) tests: testUsesTaskFiles true for src/index.test.ts with path.join(__dirname, 'index.html') and path.resolve(__dirname, "index.html") and task file src/index.html, false for bare 'other.html', a title alone does not count; redContentCheck accepts run vzcoje's attempt-1 test (text from .harness/evidence/e2e/2026-11-10T03-49-27-072Z-vzcoje/jobs/85a2fabe-8324-4009-bc12-ce8f227cd54e.json); the turn-down text for only src/index.html uses "Read ..." while a .svelte/.ts list keeps the old one; through the job API a red/green job whose red test reads path.join(__dirname, 'index.html') gets past the red content check. Unchanged (FR191 (4)): prompts, the other red-stage checks (fixed values, no checks, always throws, out-of-task paths, climbing paths), literalCandidate, the split, the Python path; the red replay keeps its score and the plan replay every accepted id; the side issues (split gave no valid plan; runner not answering task questions) are not taken. Existing tests' assertions unchanged; made-up model answers may be edited with assertions unchanged (owner's standing class-level OK), each edit listed in Evidence. Any other existing expect line changing is a stop for the owner. Planned tasks: T0 archive M63zzzs detail to .harness/archive/ (Cheap); T1 bare-name match in testUsesTaskFiles and the read-it turn-down text, with unit tests (e.g. new src/jobs/redTestShapeBareName.test.ts) (Cheap); T2 red content check with vzcoje's test and job-API test (e.g. new src/http/jobsRedBareName.test.ts) (Mid). Signals: none (production file server/src/jobs/redTestShape.ts; one outcome: a sound red test that reads a task file next to it is not turned down). Built red, green, refactor. Focused tests only (owner 2026-10-18), from server/, each group run in the foreground, never backgrounded: group 1 `bun test src/jobs/redTestShape.test.ts src/jobs/redContent.test.ts src/jobs/taskRedGreen.test.ts src/jobs/redClimbingPaths.test.ts src/jobs/redPathsDetail.test.ts` plus the new unit test files; group 2 `bun test src/http/jobsRedTestShape.test.ts src/http/jobsRedGate.test.ts src/http/jobsRedGreen.test.ts` plus the new job-API test file; group 3 `bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts`; then `bun run typecheck`; no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone; once DONE the same test feature runs again (fix loop).

Owns: FR191. Traces to: FR191, AC190, FR181, FR185, FR186, FR137, FR150, FR70. Depends on: M63zzzt.

### Architecture

C16

### As-Built

`.harness/as-built/M63zzzu.md` — RECORDED; 2 claim mismatches: uncommitted C9 test file not claimed (not this milestone's); six untracked report/research-note files outside .harness/ unmapped.

### Acceptance Criteria

- [x] **M63zzzu-AC1**: testUsesTaskFiles for src/index.test.ts reading path.join(__dirname, 'index.html') or path.resolve(__dirname, "index.html") with task file src/index.html is true; a bare 'other.html' is false; a describe/it/test title 'index.html' alone does not count; the root-relative match still works; inputs are not mutated (AC190 (a), FR191 (1)).
- [x] **M63zzzu-AC2**: usesNoTaskFileReason for a candidate list made only of non-importable files (e.g. src/index.html) ends with "Read src/index.html in the test file.", while a list with any importable file (e.g. +page.svelte, x.ts) keeps today's text word for word (AC190 (c), FR191 (2)).
- [x] **M63zzzu-AC3**: The red content check accepts run vzcoje's attempt-1 red test (text from the run's saved job 85a2fabe) for task file src/index.html with no "does not use" reason; through the job API a red/green job whose red test reads path.join(__dirname, 'index.html') gets past the red content check (AC190 (b), (d), FR191 (3)).
- [x] **M63zzzu-AC4**: git diff of existing test files from Baseline shows no changed or removed expect line; any made-up model answer edits are listed in Evidence; prompts, the other red-stage checks, literalCandidate, the split and the Python path unchanged; the red replay keeps its score and the plan replay every accepted id; server typecheck (`cd server && bun run typecheck`) and the focused test groups (each in the foreground) pass with counts recorded (AC190 (e), FR191 (4)).

### Baseline

7491aaa4e8d2c91da4e974f8ae95907afd4fe1d8 on m63zzzu-bare-name-task-file

### Evidence

- T0 — archive M63zzzs          Cheap, attempt 1, PASS (commit 38d893a6)
- T1 — bare-name match + text   Cheap, attempt 1, PASS (commit 0256eec4)
- T2 — red content + job API    Mid, attempt 3, PASS — routed Mid: ORDINARY_IMPLEMENTATION (commit 48945b8a)
- T3 — AC4 evidence             Cheap (verifier, evidence only), attempt 1, PASS on judgement: verifier FAIL only on the packet's 'equals' wording for the red replay (8 -> 9 of 13 good accepted, no loss)
- M63zzzu-AC1: T1 commit 0256eec4; server/src/jobs/redTestShapeBareName.test.ts (path.join/path.resolve(__dirname,'index.html') true for src/index.html; bare 'other.html' false; title alone false; root-relative kept; inputs not mutated); .harness/evidence/M63zzzu-T1-verifier.log; .harness/evidence/M63zzzu-T3-verifier.log group 1 158 pass
- M63zzzu-AC2: T1 commit 0256eec4; server/src/jobs/redTestShapeBareName.test.ts usesNoTaskFileReason tests ('Read src/index.html in the test file.'; +page.svelte/x.ts list keeps old text); redReplay output eejxrr t0-a1 now ends 'Read index.html in the test file.'; .harness/evidence/M63zzzu-T1-verifier.log
- M63zzzu-AC3: T2 commit 48945b8a; server/src/jobs/redContentBareName.test.ts (vzcoje attempt-1 text embedded byte-equal to saved job 85a2fabe model_calls[4].reply.content, no 'does not use' reason); server/src/http/jobsRedBareName.test.ts (job API past red content check); .harness/evidence/M63zzzu-T2-verifier.log; .harness/evidence/M63zzzu-T3-verifier.log group 2 42 pass
- M63zzzu-AC4: T3 .harness/evidence/M63zzzu-T3-verifier.log: git diff 7491aaa4 HEAD shows only 3 added test files (no M/D test file), zero '-' expect lines; no made-up model answer edited; redContent.ts, split files, prompts, Python path untouched; redTestShape.ts hunks only testUsesTaskFiles, NON_IMPORTABLE_EXTENSIONS, usesNoTaskFileReason; red replay good 8->9 of 13 (no loss), fake 4/4, unlabelled 17/28 equal; plan replay 40 of 86 at both with identical rejections; group 1 158 pass, group 2 42 pass, group 3 16 pass, typecheck exit 0

### Validation

- `cd server && bun test src/jobs/redTestShapeBareName.test.ts src/jobs/redContentBareName.test.ts src/jobs/redTestShape.test.ts src/jobs/redContent.test.ts src/jobs/taskRedGreen.test.ts src/jobs/redClimbingPaths.test.ts src/jobs/redPathsDetail.test.ts` — PASS, 158 pass, 0 fail (.harness/evidence/M63zzzu-T3-verifier.log)
- `cd server && bun test src/http/jobsRedBareName.test.ts src/http/jobsRedTestShape.test.ts src/http/jobsRedGate.test.ts src/http/jobsRedGreen.test.ts` — PASS, 42 pass, 0 fail, ~173s (.harness/evidence/M63zzzu-T3-verifier.log)
- `cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts` — PASS, 16 pass, 0 fail; plan accepted 40 of 86; red good 9 of 13, fake 4 of 4, unlabelled 17 of 28 (.harness/evidence/M63zzzu-T3-verifier.log)
- `cd server && bun run typecheck` — PASS, exit 0, no errors (.harness/evidence/M63zzzu-T3-verifier.log)

### Review

- Cycle 1: PASS — harness:reviewer, tier Mid, model sonnet (ORDINARY_IMPLEMENTATION), range 7491aaa4..1a10f695, 2026-11-10. AC1-AC4 PASS; 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL. Reviewer validation: group 1 158/0, group 2 42/0, group 3 16/0 (planReplay, redReplay included), typecheck clean; 1 production file changed, 3 new test files, no existing expect line changed. Reviewer read red replay 'keeps its score' as no loss (8 -> 9 of 13 good accepted); plan replay 40 of 86 not re-counted independently (test lists rejections only).

### Review Cycles

0

### Follow-ups

- Planned 2026-11-10 from fix loop round 1 (FR137 steps 3 and 4, job-model trial), run 2026-11-10T03-49-27-072Z-vzcoje, diagnosis fix_kind "code"; agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). 4 criteria; signals none; one outcome.
- Interpretation (recorded): the diagnosis's optional second step (turn-down wording) is taken only for candidate lists made wholly of non-importable files, so today's text is unchanged elsewhere; test titles are left out of the new bare-name match.
- Seen in the run, not the cause: the split gave no valid plan in 2 tries and the job ended on a task_question the unattended runner does not answer; left for their own plans.
- Red replay 'keeps its score' read as no loss: T3 found good accepted 8 of 13 at Baseline and 9 of 13 at HEAD (labelled-good z3fndd__3b96e7b2__t0-a2, src/index.html.test.ts reading src/index.html, now accepted by the same bare-name fix); fake turned down 4 of 4 and unlabelled 17 of 28 unchanged. Plan replay output lists rejected ids only; count 40 of 86 and the five rejections are identical at both.

