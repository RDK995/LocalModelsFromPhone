# As Built — M51zn

Baseline: a87037c7bdc976d2c5ce8fee1d8f97366594ce94
Change source: git diff a87037c7bdc976d2c5ce8fee1d8f97366594ce94 HEAD

Scope note: the range includes commits from milestone M51zp (c2d3543..871a061). Those are not M51zn's work and were not attributed. The M51zn-owned change set is the diff above, excluding `.harness/`. `git status --porcelain` was clean.

## Diagram

```mermaid
flowchart TD
  NEW1["NEW-m51-branch-check-tool (unplanned)"]
  C16["C16 — Jobs and projects (context, not in this diff)"]
  NEW1 -->|"reads job record JSON and job branch git history"| C16
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| NEW-m51-branch-check-tool | M51 read-only branch scan of job branches for frozen/protected file changes, plus re-run of recorded final checks in a scratch clone | `server/scripts/m51-branch-checks.sh`, `server/scripts/m51-branch-checks.test.ts` | No (none of C4, C5, C7, C9, C11, C16 is this tool) |

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| NEW-m51-branch-check-tool | C16 (context) | Reads the job record `<results dir>/records/<job>.json` (fields `frozen_checks`, `library_step_requests`, `final_state`, final-check entries) and the job branch git history. It does not import server source. | `m51-branch-checks.sh` header lines 4-20 ("Definitions (server/src/jobs)", "The record is <dir of results.json>/records/<job>.json"); line 64 `json.load(open(sys.argv[1])).get("frozen_checks")` |

Not drawn: the script runs the recorded final checks and `bun install --frozen-lockfile` inside a scratch clone of the project under test. That clone is the project being checked, not a component in this architecture, so no edge is drawn to it.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| (none) | Both changed files were attributed to NEW-m51-branch-check-tool. |

## Claim vs Observation

- Claimed C4 (Server HTTP layer): not in the diff. No file under `server/src/http/` changed in M51zn.
- Claimed C5 (Model manager): not in the diff. No file under `server/src/models/` changed.
- Claimed C7 (Ollama client): not in the diff. No file under `server/src/ollama/` changed.
- Claimed C9 (Mac ops tooling): not in the diff. Nothing under `ops/` changed. The changed script lives in `server/scripts/`, not `ops/`.
- Claimed C11 (Ollama, existing external): not in the diff. External component, no file.
- Claimed C16 (Jobs and projects): not in the diff. Nothing under `server/src/jobs/` changed in M51zn. The script reads C16's job records and documents C16's definitions, but it is not C16's code.
- Observed NEW-m51-branch-check-tool: not claimed. It is a test-and-tooling script, not one of the agreed components.
