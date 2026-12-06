# As Built — M51zp

Baseline: 4b0010920459c1cb18fb4319099b0c8cce28b4c3
Change source: git diff 4b0010920459c1cb18fb4319099b0c8cce28b4c3 HEAD

`git status --porcelain` at record time: clean (no uncommitted work).

## Diagram

```mermaid
flowchart TD
  T["NEW-m51-branch-checks (unplanned)<br/>server/scripts/m51-branch-checks.sh + .test.ts"]
  X1["Ken Code project repos (external, context)<br/>$KEN_CODE_PROJECTS, default ~/Projects/ken-code"]
  X2["Job records + results.json (input files, context)<br/>&lt;dir of results.json&gt;/records/&lt;job&gt;.json"]
  T -->|"git reads; git clone of job branch; bun install and final-check commands run in scratch clone"| X1
  T -->|"reads frozen_checks, library_step_requests, protected_tests, checks"| X2
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| NEW-m51-branch-checks | M51 branch scanner and final-check re-runner (read-only scan of job branches for frozen/protected file changes; re-runs final checks in a scratch clone) | server/scripts/m51-branch-checks.sh, server/scripts/m51-branch-checks.test.ts | No — the claim names C16 "(live-run tooling, server/scripts)" |

Context (not observed as changed in this milestone): C16 "Jobs and projects" as defined in `.harness/architecture.md` D-M36-1 (`server/src/jobs/`). No file in this diff is under `server/src/jobs/`.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| NEW-m51-branch-checks (test file) | NEW-m51-branch-checks (script) | Test spawns the bash script with a results.json path | `server/scripts/m51-branch-checks.test.ts` lines 76, 202, 302: `Bun.spawnSync(["bash", SCRIPT, ...])` |
| NEW-m51-branch-checks | Ken Code project repos (external) | `git -C "$ROOT/$project"` reads (rev-parse, merge-base, log, rev-list, diff-tree, status, show, diff); `git clone -q --branch "$branch" "$repo"` into a scratch dir | `server/scripts/m51-branch-checks.sh`: `ROOT="${KEN_CODE_PROJECTS:-$HOME/Projects/ken-code}"`, `git -C "$repo" ...`, `git clone -q --branch "$branch" "$repo" "$SCRATCH/clone"`; the M51zp diff adds `bun install --frozen-lockfile` in the clone (`if [ -f "$SCRATCH/clone/package.json" ]`) |
| NEW-m51-branch-checks | Job records (input files) | Reads per-job JSON record for lock commit, library_step_requests, protected_tests and checks | `server/scripts/m51-branch-checks.sh`: `RECORDS="$(dirname "$RESULTS")/records"`; python helpers open `"$RECORDS/$1.json"` |

No import between this milestone's files and any other source module was found. No edge to C4, C5, C6, C7, C16 or any `server/src/` module was found in the diff.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| (none) | — |

## Claim vs Observation

- Claimed `C16 (live-run tooling, server/scripts)`: the diff contains no file constituting agreed C16. The agreed C16 in `architecture.md` D-M36-1 is "Jobs and projects", location `server/src/jobs/`. The diff's files are a branch scanner under `server/scripts/`, which is a different responsibility from that definition. The id C16 is therefore used in the claim for a responsibility that the architecture assigns differently, and the `## Components` section lists only C1–C15.
- Observed `NEW-m51-branch-checks` (server/scripts/m51-branch-checks.sh and its test): not claimed under that name; the claim's C16 label is the only related entry.
