## M51zp — The branch-check script's re-run of a TypeScript job's scenarios starts in its scratch clone

Status: DONE

### Outcome

Inserted 2026-10-19 by the M51zn implementation phase (SPLIT under M51zn-AC3: a fix within the agreed requirements, between tries, through a planned, checked and reviewed milestone). In M51zn try 1 job 02 reached ready_for_sign_off, but server/scripts/m51-branch-checks.sh re-ran 'bun run scenarios' in a fresh git clone of the job branch with no installed dependencies, so it failed with 'Script not found "cucumber-js"' although the job's own final_scenarios check exited 0 (.harness/evidence/M51zn/branch-checks.log). The script now makes the project's dependencies available in the scratch clone before re-running a TypeScript job's final checks, still touching the project repository only with git reads, then it is re-run on try 1's saved results. Signals: none named (one script and its test; 1-2 worker tasks; read-only re-run, no restart). Not split.

Owns: none owned. Traces to: AC56, AC52.

### Architecture

C16 (live-run tooling, server/scripts)

### As-Built

- `.harness/as-built/M51zp.md` — RECORDED: 2/2 files attributed; component NEW-m51-branch-checks; 3 edges; 2 claim mismatches (claimed C16 is 'Jobs and projects' at server/src/jobs in D-M36-1, not server/scripts; ## Components lists only C1-C15; branch-check script not claimed under that name)

### Acceptance Criteria

- [x] **M51zp-AC1**: In server/scripts/m51-branch-checks.test.ts, running the script on a results.json for a ready_for_sign_off TypeScript job whose final_scenarios command needs an installed package (as `bun run scenarios` needs cucumber-js) prints `CHECK <job> final_scenarios exit 0` and no CHECK-FAIL; the test fails on the script as it was at a87037c.
- [x] **M51zp-AC2**: The existing m51-branch-checks tests still pass with none removed or weakened: the project repository gets only git reads and its tree is identical before and after, the scratch directory is removed also when a check fails, a failing check still prints CHECK-FAIL, and Python jobs re-run as before.
- [x] **M51zp-AC3**: Run read-only on the Mac against .harness/evidence/M51zn/try1/results.json (job 02, branch ken-code/bb70efff-cdb6-4f32-9eaf-804dd90de814), the fixed script prints both final checks with exit 0, output saved under .harness/evidence/M51zp/; no server restart and no job run.

### Baseline

4b0010920459c1cb18fb4319099b0c8cce28b4c3 on m51zp-branch-check-deps

### Evidence

- T1 — scratch clone installs TS dependencies before final checks   Mid (ORDINARY_IMPLEMENTATION), attempt 3, PASS (verifier PASS) — e8fb148
- T2 — read-only re-run on M51zn try 1 results (job 02)              Cheap (BOUNDED_LOW_RISK), attempt 1, PASS (orchestrator read the saved log; no verifier re-run)

- M51zp-AC1: server/scripts/m51-branch-checks.test.ts 'M51zp-AC1: a final_scenarios command needing an installed package passes in the scratch clone' (TS fixture whose scenarios script runs a bin from a local file: dependency; asserts INSTALL exit 0, CHECK final_scenarios exit 0: bun run scenarios, no CHECK-FAIL, PROJECT TREES IDENTICAL, scratch dir empty). Fails on the script at HEAD c2d3543 (identical to a87037c): final_scenarios exit 127 (.harness/evidence/M51zp-T1-verifier.log).
- M51zp-AC2: scripts/m51-branch-checks.test.ts 31 pass / 0 fail (30 existing + 1 new); test file diff additions only, 0 lines removed; bun run typecheck exit 0 (.harness/evidence/M51zp-T1-verifier.log). Python clones have no package.json so get no install step.
- M51zp-AC3: .harness/evidence/M51zp/branch-checks.log (exit 0 in .harness/evidence/M51zp/branch-checks.exit): INSTALL 02-ts-greet-title exit 0; CHECK final_unit exit 0: bun test; CHECK final_scenarios exit 0: bun run scenarios; no CHECK-FAIL; PROJECT TREES IDENTICAL before and after. No server restart, no job run.

### Validation

- `cd server && bun test scripts/m51-branch-checks.test.ts && bun run typecheck` — PASS exit 0, 31/0 (verifier) (.harness/evidence/M51zp-T1-verifier.log)
- `bash server/scripts/m51-branch-checks.sh .harness/evidence/M51zn/try1/results.json` — PASS exit 0, both final checks exit 0 (.harness/evidence/M51zp/branch-checks.log)
- `full server bun test` — NOT RUN - owner instruction 2026-10-18; full suite runs once in M51zo-AC4

### Review

- Cycle 1: PASS — tier Mid, reviewer sonnet (ORDINARY_IMPLEMENTATION), diff 4b00109..530f6d3, whole milestone; per-criterion AC1-AC3 all PASS; findings 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL; reviewer re-ran scripts/m51-branch-checks.test.ts 31 pass 0 fail and server typecheck clean; full suite not run (owner instruction 2026-10-18, runs in M51zo-AC4). No report file (PASS).

### Review Cycles

0

### Follow-ups

- Focused tests only (owner 2026-10-18): server/scripts/m51-branch-checks.test.ts plus `cd server && bun run typecheck`; full suite only at batch end (M51zo-AC4).
- No test covers a failing bun install in the scratch clone (prints CHECK-FAIL <job> install ...); untested path.
- Ordering: Inserted before M51zn (which stays IN_PROGRESS, paused after try 1) so M51zn can judge AC4 on try 1 with a working check tool.
