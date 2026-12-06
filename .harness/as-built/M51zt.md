# As Built — M51zt

Baseline: 4ea8d89492c2dca16cb8e46e55463a4c811ee121
Change source: git diff 4ea8d89 HEAD (working tree clean at record time; no uncommitted work)

## Diagram

```mermaid
flowchart TD
  C16["C16 — live-run tooling (claimed label; see Claim vs Observation)"]
  GIT["Project git repos (external to this milestone)"]
  BUN["bun install in scratch clone (external tool)"]
  C16 -->|"git reads (rev-parse, merge-base, log, diff-tree, show, cat-file, clone-from)"| GIT
  C16 -->|"bun install --frozen-lockfile"| BUN
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Live-run tooling: M51 branch checker (shell + inline Python) | server/scripts/m51-branch-checks.sh, server/scripts/m51-branch-checks.test.ts | Claimed as "C16 (live-run tooling, server/scripts)". The agreed Components section has no C16 entry; the only C16 in architecture.md is decision D-M36-1, "Jobs and projects", location server/src/jobs/. |

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (m51-branch-checks.sh) | Project git repos | Read-only git commands (rev-parse, merge-base, log, rev-list, diff-tree, status, show, diff, cat-file, clone-from) | Header line "The project repos get only git reads ..."; `git -C "$repo" cat-file -e` and `git -C "$repo" show` in the script |
| C16 (m51-branch-checks.sh) | bun (install in scratch clone) | Runs `bun install --frozen-lockfile` inside a scratch clone | Script line 113: `( cd "$SCRATCH/clone" && bun install --frozen-lockfile ) </dev/null ...` |

Not drawn: no server HTTP call and no model call (script header states this; none found in the diff).

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| (none) | Both changed files were attributed. |

## Claim vs Observation

- Claimed "C16 (live-run tooling, server/scripts)": the diff contains a script under server/scripts/ that performs job-branch checks. The agreed architecture names C16 "Jobs and projects" at server/src/jobs/ (decision D-M36-1) and has no C16 entry in its Components section (which ends at C15). The claimed name and location differ from the agreed C16 definition.
- Observed in the diff: the milestone touched only server/scripts/m51-branch-checks.sh and server/scripts/m51-branch-checks.test.ts. No file under server/src/jobs/ changed in this milestone.
