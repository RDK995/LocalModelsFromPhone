# As Built — M51zg

Baseline: 8e3afa08f2f73d23c82234ec39e3f4f7a2dece83
Change source: git diff 8e3afa08f2f73d23c82234ec39e3f4f7a2dece83 HEAD

Scope note: the change set outside `.harness/` is two files, both under `server/scripts/`. The milestone's Architecture field is "N/A (evidence tooling, server/scripts; no architecture component)". No agreed component (C1 to C15) covers branch-check tooling for ken-code job branches. `C9 — Mac ops tooling` covers `ops/` and Mac install commands, not these files.

## Diagram

```mermaid
flowchart TD
  NEW1["NEW-branch-checks (unplanned)"]
  KC["ken-code project repos (external, not a component)"]
  REC["results.json and records/<job>.json (job records, external)"]
  NEW1 -->|"git reads: merge-base, log, rev-list, diff-tree, status; git clone of job branch into scratch dir"| KC
  NEW1 -->|"python3 reads results.json and records/<job>.json"| REC
  NEW1 -->|"runs recorded final_unit and final_scenarios commands in scratch clone"| KC
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| NEW-branch-checks | Read-only scan of ken-code job branches for frozen/protected file changes, and re-run of each ready job's last recorded final checks in a scratch clone | `server/scripts/m51-branch-checks.sh` (modified), `server/scripts/m51-branch-checks.test.ts` (modified) | No (architecture field says N/A) |

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| NEW-branch-checks | ken-code project repos (external) | git reads (`rev-parse`, `merge-base`, `log`, `rev-list`, `diff-tree`, `status`) and `git clone -q --branch <branch>` into a scratch dir | `m51-branch-checks.sh` lines 68, 108-119, 92-93 (`git -C "$repo"`, `git clone`) |
| NEW-branch-checks | job records and results.json (file reads) | JSON read of job list, `final_state`, `checks`, `frozen_checks` | `m51-branch-checks.sh` lines 29-31, 38, 50 (`python3 -I -c` reading `$RESULTS` and `$RECORDS/<job>.json`) |
| NEW-branch-checks | scratch clone of job branch (executes recorded commands) | runs each recorded final check command split on whitespace, no shell, stdin from /dev/null | `m51-branch-checks.sh` line 76 (`( cd "$SCRATCH/clone" && "${words[@]}" )`) |

Internal, not counted as an edge: `m51-branch-checks.test.ts` starts the script with `Bun.spawnSync(["bash", SCRIPT, ...])` (test lines 19, 71, 197). Both files are the same observed component.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |

None. Both changed files were attributed to NEW-branch-checks.

## Claim vs Observation

- Architecture field claims no components ("N/A"). The diff contains NEW-branch-checks, which is not in the agreed architecture (no C-id covers it).
