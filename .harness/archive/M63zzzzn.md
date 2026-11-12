## M63zzzzn — A plan's file entry that is several file names run together is cut apart or sent back, files the job's request names are added to the plan, and the TypeScript kit's lint accepts Tailwind directives, so a task is not blocked from files its own request asks for

Status: DONE

### Outcome

FR210 (AC209). Fix loop round 4's fix (FR137 steps 3 and 4). Run 2026-11-11T21-18-17-225Z-ac098s, diagnosis `.harness/evidence/e2e/2026-11-11T21-18-17-225Z-ac098s/diagnosis.md` (commit 34a5602d), its proposed fix (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. What failed: job 27d00832 ("set up Tailwind in the SvelteKit project") plan listed svelte.config.js and one entry "vite.config.ts.src/app.htmlsrc/routes/+layout.svltesrc/app.csstailwind.config.jspostcss.config.jspackage.json"; tidyStoredPaths/projectPath accept it as a legal relative path, so vite.config.ts, src/app.html and src/routes/+layout.svelte (named in the job's request) were in no task's files; every write to them was refused through a retry, a fresh retry and a split (split-2 copied the entry) and the job ended on a task question; bun run lint (kit Biome) also failed on src/app.css ("unknown at-rule: tailwind") with biome.json in no task's files. Fix (FR210 (1)-(3)): (1) in server/src/jobs/planAccept.ts (plan and split mode), a run-together file entry check (two or more known names - other plan files and request paths - inside it at non-folder-boundary positions, or a folder segment ending in a code/config file ending followed by more text): an entry covered end to end by known names is replaced by those names with one plan_paths_split event, otherwise the reply is sent back with the fixed reason; (2) plan mode only, explicit file paths in the job's request (whole tokens with a listed ending, through projectPath) that no task lists are added to the only task, or the first task whose goal names them, with one plan_files_added event (unplaced ones named in its detail); the request reaches acceptPlanReply as a new optional context field passed by jobs.ts's plan path; (3) kits/typescript/biome.json sets css.parser.tailwindDirectives true (Biome 2.5.15). Prompts, schemas, validatePlan's turn-downs, the fill steps, the split checks, projectPath, the worker file guard, the ladder and the split are unchanged.

Owns: FR210. Traces to: FR210, AC209, FR196, FR179, FR182, FR137, FR150. Depends on: M63zzzzm.

### Architecture

C16

### As-Built

.harness/as-built/M63zzzzn.md — RECORDED; components C16 (C9 observed only via an untracked file not in this milestone's diff); 11 of 30 files attributed, 1 edge; claim mismatches 1 (that untracked C9 file)

### Acceptance Criteria

- [x] **M63zzzzn-AC1**: Run 2026-11-11T21-18-17-225Z-ac098s's plan-1 reply through acceptPlanReply with the run's request is sent back with the reason 'Task 1 lists "vite.config.ts.src/app.html...", which looks like several file names joined together; list each file separately.'; an entry made only of known names joined (vite.config.ts.src/app.htmlsrc/app.css with those names known) is stored as the separate names with one plan_paths_split event; split mode applies the same check (AC209 (a), (b), FR210 (1)).
- [x] **M63zzzzn-AC2**: Not run-together: domain.ts beside main.ts, src/index.ts beside index.ts, a file foo.test.ts, and every entry in the committed plan-reply fixtures that the plan replay accepts (AC209 (c), (g), FR210 (1)).
- [x] **M63zzzzn-AC3**: With run 2026-11-11T21-18-17-225Z-ac098s's request and a one-task reply listing svelte.config.js, the stored task's files include vite.config.ts, src/app.html and src/routes/+layout.svelte with one plan_files_added event naming the request; .gitkeep, src/ and @tailwind are not added; a two-task plan places a request path on the task whose goal names it and leaves an unnamed one unplaced (named in the event); split mode and a context with no request add nothing; a job-API test whose request names a file the plan leaves out ends with that file in the task's files (AC209 (d), (e), FR210 (2)).
- [x] **M63zzzzn-AC4**: The TypeScript kit's lint (biome lint as in kits/typescript/package.json, Biome 2.5.15) on a scratch copy of the kit with src/app.css holding the three @tailwind lines fails before the biome.json change and passes after, output recorded (AC209 (f), FR210 (3)).
- [x] **M63zzzzn-AC5**: git diff of existing test files from Baseline shows no changed or removed expect line; schemas and prompts unchanged; the plan replay keeps every accepted id and the red replay gets none wrong outside known-wrong.json; run 2026-11-11T21-18-17-225Z-ac098s plan-reply fixtures committed; server typecheck and the focused test groups pass with counts recorded (AC209 (g), FR210 (4), (5)).

### Baseline

093c49d690fa263024ea99aa57c5c7c5d88a2f26 on m63zzzzn-run-together-plan-paths (branched from m63zzzzm-playwright-spec-ignore; tree had only others' untracked files and .harness/evidence/e2e changes, none committed)

### Evidence

- T1 — requestFilePaths (requestPaths.ts) + PlanAcceptContext.request + plan-mode request-named files step with plan_files_added in planAccept.ts; new requestPaths.test.ts, planAcceptRequestFiles.test.ts: Mid (ORDINARY_IMPLEMENTATION); Mid sonnet attempt 3 PASS (verifier: packet group 42 pass/0 fail, replays 16 pass/0 fail, typecheck 0; files in allowed list; tests weakened NO; no red log captured); commit 4a8493a6; .harness/evidence/M63zzzzn-T1-verifier.log
- T2 — run-together check (runTogetherPaths.ts) before derive/validate in acceptPlanReply, plan and split mode; new runTogetherPaths.test.ts, planAcceptRunTogether.test.ts: Mid (ORDINARY_IMPLEMENTATION); Mid sonnet attempt 3 PASS (verifier: packet group 48 pass/0 fail, replays incl. redReplayCertain 20 pass/0 fail, accepted 40 of 143, typecheck 0; tests weakened NO; no red log captured); commit 8d255095; .harness/evidence/M63zzzzn-T2-verifier.log
- T3 — jobs.ts plan-path acceptPlanReply passes request: job.request (split path unchanged); new src/http/jobsPlanRequestFiles.test.ts: Mid (ORDINARY_IMPLEMENTATION); Mid sonnet attempt 3 PASS (verifier: http group 21 pass/0 fail, 13 existing replay job tests whose requests name dotted files 39 pass/0 fail, replays 16 pass, typecheck 0; red log .harness/evidence/M63zzzzn-T3-red.log); commit f77f49a7; .harness/evidence/M63zzzzn-T3-verifier.log
- T4 — kits/typescript/biome.json: css.parser.tailwindDirectives true + linter.rules.suspicious.noUnknownAtRules ignore [tailwind]; scratch-copy lint before/after: Cheap (BOUNDED_LOW_RISK); Cheap haiku attempt 1 BLOCKED (parser option alone accepted by Biome 2.5.15 but lint still exit 1 with 3 noUnknownAtRules tailwind; packet forbade touching the linter block); Cheap haiku attempt 2 (packet T4b, constraint lifted) PASS (verifier own scratch copy: HEAD biome.json exit 1, changed exit 0, @foo bar; still exit 1; replays 16 pass); commit 48fcbe07; .harness/evidence/M63zzzzn-T4-verifier.log
- T5 — planAcceptRunTogether.test.ts: verbatim run request; split-mode cut test: Cheap (BOUNDED_LOW_RISK); Cheap haiku attempt 1 PASS (verifier: 13 pass/0 fail, replays 16 pass; REQUEST byte-identical to the run's request; no expect line removed); commit b7e42722; .harness/evidence/M63zzzzn-T5-verifier.log
- M63zzzzn-AC1: src/jobs/planAcceptRunTogether.test.ts "is sent back with the exact reason" (committed ac098s plan-1 fixture reply, run's verbatim request, exact reason string) (T2 8d255095, T5 b7e42722); runTogetherPaths.test.ts "cuts a covered entry apart in place with one clause" (task 2: "vite.config.ts.src/app.htmlsrc/app.css" -> vite.config.ts, src/app.html, src/app.css); planAcceptRunTogether.test.ts plan-mode one plan_paths_split event first; "split mode applies the same check" (send-back) and "split mode cuts a covered entry apart" (task 3: "a.tsb.ts" -> a.ts, b.ts) - .harness/evidence/M63zzzzn-T2-verifier.log, .harness/evidence/M63zzzzn-T5-verifier.log
- M63zzzzn-AC2: planAcceptRunTogether.test.ts "domain.ts beside main.ts, src/index.ts beside index.ts, foo.test.ts" (ok, no plan_paths_split) and runTogetherPaths.test.ts "one known name inside is not run-together"; planReplay.test.ts "replays every committed reply and loses none from the accepted list" pass (accepted 40 of 143) (T2) - .harness/evidence/M63zzzzn-T2-verifier.log
- M63zzzzn-AC3: src/jobs/planAcceptRequestFiles.test.ts: one-task ac098s request adds vite.config.ts, src/app.html, src/routes/+layout.svelte, one plan_files_added "(named in the job's request)", .gitkeep/src//@tailwind not added; two-task placement + "not placed (no task's goal names it)"; split mode and no/empty request add nothing; requestPaths.test.ts non-paths and URLs (T1 4a8493a6) - .harness/evidence/M63zzzzn-T1-verifier.log; job API: src/http/jobsPlanRequestFiles.test.ts (request names src/extra.ts, plan leaves it out; stored task files [src/main.ts, src/extra.ts], one plan_files_added) (T3 f77f49a7) - .harness/evidence/M63zzzzn-T3-verifier.log
- M63zzzzn-AC4: Scratch copy of kits/typescript (Biome 2.5.15) with src/app.css three @tailwind lines: HEAD biome.json bun run lint exit 1 (3 x noUnknownAtRules tailwind); changed biome.json exit 0; @foo bar; still exit 1 (T4 48fcbe07) - .harness/evidence/M63zzzzn-T4-lint.log, .harness/evidence/M63zzzzn-T4-verifier.log
- M63zzzzn-AC5: git diff 093c49d6 HEAD -- server kits: modified only jobs.ts (+1 line, plan path), planAccept.ts, kits/typescript/biome.json; 6 new files (requestPaths.ts, runTogetherPaths.ts, 4 new tests); no existing test file changed (verifiers T1-T5 Tests Weakened NO); no prompt or schema file changed; ac098s plan-reply fixtures committed in 093c49d6; replays planReplay+redReplay+redReplayCertain 20 pass/0 fail; typecheck exit 0; http group 21 pass/0 fail - .harness/evidence/M63zzzzn-T2-verifier.log, .harness/evidence/M63zzzzn-T3-verifier.log (reviewer reruns)

### Validation

- `cd server && bun test src/jobs/runTogetherPaths.test.ts src/jobs/planAcceptRunTogether.test.ts src/jobs/requestPaths.test.ts src/jobs/planAcceptRequestFiles.test.ts src/jobs/planAccept.test.ts src/jobs/planAcceptPathTidy.test.ts src/jobs/planAcceptSplitGoalFiles.test.ts src/jobs/planAcceptNewScenarioFiles.test.ts`
- `cd server && bun test src/jobs/planAcceptCheckedFilesReplay.test.ts src/jobs/projectPath.test.ts src/http/jobsPlanRequestFiles.test.ts`
- `cd server && bun test src/http/jobsPlanScenarioFiles.test.ts src/http/jobsPlanCheckedFiles.test.ts src/http/jobsPlanProjectCommand.test.ts src/http/jobsPlanRedGreen.test.ts src/http/jobsSplitNewTest.test.ts src/http/jobsSplitReplay04.test.ts`
- `cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts`
- `cd server && bun run typecheck`
- Kit lint: scratch copy of kits/typescript (bun install), src/app.css with @tailwind base/components/utilities; bun run lint exit 0 (HEAD~ biome.json at 093c49d6 exit 1)

### Review

Cycle 1 (2026-11-11): PASS — tier Mid, model sonnet, reason MID_ROUTED_TASK_IN_DIFF, whole milestone, diff 093c49d6..46d9c341; AC1-AC5 PASS; 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL; reviewer re-ran focused groups 51/51, 51/51, 19/19, planReplay 5/5, redReplay 11/11, redReplayCertain 4/4, typecheck clean (.harness/evidence/M63zzzzn-review.log); AC4 graded from the recorded T4 lint log. Reviewer note (not a finding): kit biome.json also ignores noUnknownAtRules for tailwind, beyond FR210 (3)'s text; owner may want the requirement text updated.

### Review Cycles

0

### Follow-ups

- Planned 2026-11-11 from fix loop round 4 (FR137 steps 3 and 4), run 2026-11-11T21-18-17-225Z-ac098s, diagnosis fix_kind "code"; agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). 5 criteria; signals none; one outcome.
- Interpretation (recorded): all three diagnosis parts taken; part 3 by the kit's biome.json setting (not by adding biome.json to task files); a request path that no task's goal names is left unplaced rather than guessed (FR150). New tests go in new files (e.g. src/jobs/planAcceptRunTogether.test.ts, src/jobs/planAcceptRequestFiles.test.ts, src/http/jobsPlanRequestFiles.test.ts).
- No existing test is expected to need an assertion change: existing job-API test requests name no file paths, and the run-together check needs two known names inside one entry. If any existing expect line has to change, that is a stop for the owner (the e2e driver's session rule).
- The 2026-11-11T21-18-17-225Z-ac098s plan-reply fixtures (27d00832 plan-1, split-1, split-2) are committed with this plan; the run has no red-test fixtures.
- Interpretation (recorded, T4): FR210 (3)'s css.parser.tailwindDirectives true alone does not make bun run lint pass in Biome 2.5.15 (noUnknownAtRules still reports tailwind); the kit's biome.json also sets linter.rules.suspicious.noUnknownAtRules options.ignore ["tailwind"] so the stated outcome (`@tailwind base;` passes the kit's lint) holds; an unknown at-rule (@foo) still fails. FR210 (3)'s text names only the parser option; owner may want the requirement text updated.
- Interpretation (recorded, T2): rule (a) read as two or more known-name occurrences inside the entry with at least one starting neither at 0 nor after "/". Known names taken from other plan entries are limited to entries with a listed ending (so folder-like entries such as "src" do not match inside paths); a plan listing an extensionless file (e.g. README) beside a joined "READMEpackage.json" is therefore not cut.
- Rule (b) applied literally: a folder segment such as ".svelte-kit" or "config.yaml.d" containing a listed ending followed by more text is sent back as run-together. Possible false positive; candidate refinement if a run shows it.
- T1 and T2 workers wrote tests and code together (no red log); T3 has a red log. Tests pass against the fixed failure cases.
- Archiving due: milestones.md about 4250 lines (> 400); not archived this phase (turn budget); next phase should archive older settled milestones.

