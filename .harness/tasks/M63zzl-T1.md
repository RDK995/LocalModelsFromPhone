TASK

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK - small isolated widening of an existing pure function with stated input and output; unit-test oracle.

Goal:
FR158 part 2. In /Users/ryankenny/Projects/CodingHarnessv2/server/src/jobs/importCorrections.ts, `correctStepFileWorldValues` (about line 137) today rewrites only `this.projectRoot` and `this.parameters?.paths?.[0]` (when never set) to `process.cwd()`. Widen it: any read of `this.<name>` in a TypeScript step file (path ends with .ts) where `<name>` is NOT in `worldValuesSet(...)` (the same set already computed from the new files plus `existing`) and `<name>` looks like a folder — it ends in `Dir`, `Root`, `Path`, `Cwd`, `Folder` or `Directory`, case-insensitive (e.g. featuresDir, projectDir, rootPath, workDir, baseFolder) — becomes `process.cwd()`. Match whole property names only (`this.featuresDirX` is not `featuresDir`), and only outside strings and comments (use the existing `maskCode` as the current `swap` helper does). One correction record per corrected file and name, kind `world_value_to_cwd`, detail in the same shape as today: `this.<name> is never set, so it is now process.cwd()`. Keep the existing projectRoot / parameters behaviour and records exactly as they are (projectRoot already matches the new rule; make sure it still produces exactly ONE record per file, labelled `this.projectRoot`, not two). A name set anywhere (step, hook, world constructor, class field, or in `existing`), any non-folder name (e.g. this.count, this.result), and Python files are unchanged; a file with nothing to correct is the same object. Do not change trap (6) in server/src/jobs/stepTraps.ts: it stays the fallback for non-folder names.

Build red, green, refactor: write the new tests first, see them fail, then change the code.

Relevant Requirements:
FR158 (2) in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md (grep -n 'FR158' to locate; read lines 2195-2236).

Acceptance Criteria (M63zzl-AC2):
- New tests show correctStepFileWorldValues rewrites unset this.featuresDir, this.projectDir and this.rootPath to process.cwd() with one record each (names in the detail).
- A folder-like name set by a step body, a Before hook, a world constructor (class with constructor assigning this.xDir), or in an `existing` project step file is left alone (same object, no record).
- A non-folder never-set name (e.g. this.count) is left alone by the correction AND `findStepTraps` from server/src/jobs/stepTraps.ts still reports it (trap (6), reason contains "is read but never set"); look at how server/src/jobs/stepTraps.test.ts calls findStepTraps for trap (6) to build the input.
- Existing this.projectRoot / this.parameters tests in server/src/jobs/importCorrections.test.ts still pass unchanged.
- A Python file containing self.features_dir / this.featuresDir text is unchanged.

Relevant Files:
- server/src/jobs/importCorrections.ts (lines 111-165)
- server/src/jobs/importCorrections.test.ts (lines 114 onward: existing world value tests, for style)
- server/src/jobs/stepTraps.ts (trap (6) ~line 432-460, findStepTraps ~line 464) and server/src/jobs/stepTraps.test.ts (read only)

Files Allowed To Change:
- server/src/jobs/importCorrections.ts
- server/src/jobs/importCorrectionsFolderValues.test.ts (new)

Constraints:
- Do not edit any existing test file. Put the new tests in the new file, describe name starting "M63zzl-AC2".
- Another worker edits server/src/jobs/jobs.ts and a new server/src/http test file concurrently; do not touch them. If typecheck fails ONLY in files you did not change, report it rather than fixing it.
- Do not commit. Obey every rule in /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/M63zzl-HARD-RULES.txt.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/importCorrectionsFolderValues.test.ts src/jobs/importCorrections.test.ts src/jobs/stepTraps.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (with pass/fail counts)
- Test result
- Red evidence (which new tests failed before the code change)
- Unresolved issues
