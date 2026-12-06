# As Built — M51zh

Baseline: c14795d7bcbf5a52026d9274c7a44c83f74a5c87
Change source: git diff c14795d..945a777 (branch m51zh-test-additions-allowed; `git status --porcelain` clean at record time)

## Diagram

```mermaid
flowchart TD
  NEW1["NEW-branch-check-script (unplanned)"]
  EXT1["ken-code project repos (context, external, ~/Projects/ken-code)"]
  EXT2["ken-code job records (context, external, <results dir>/records/<job>.json)"]
  NEW1 -->|"git reads and clone --branch of each job branch"| EXT1
  NEW1 -->|"reads job record: frozen_checks, protected_tests, checks"| EXT2
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| NEW-branch-check-script | Read-only scan of ken-code job branches for frozen/protected changes (incl. TEST-ADD rule) and re-run of each ready job's recorded final checks in a scratch clone | `server/scripts/m51-branch-checks.sh`, `server/scripts/m51-branch-checks.test.ts` | No (claimed as "N/A, no architecture component") |

Context only (not changed by this milestone, not in `## Components`): ken-code project repos and job records outside this repository.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| NEW-branch-check-script | ken-code project repos (external) | git read commands (`rev-parse`, `merge-base`, `log`, `rev-list`, `diff-tree`, `status`, `show`, `diff`) and `git clone -q --branch` into a scratch dir | `server/scripts/m51-branch-checks.sh` line 38 (`ROOT=...`), line 59, line 79 (`git clone`), lines 159-160, 175-187 (`git -C "$repo" ...`) |
| NEW-branch-check-script | ken-code job records (external) | job record JSON per job (`frozen_checks`, `protected_tests`, `checks`, `final_state`) | `server/scripts/m51-branch-checks.sh` line 11 (record path `<dir of results.json>/records/<job>.json`, rule text) and the embedded python helpers at lines 40-105 |

No edge to any agreed component (C1-C15). The script makes no server or model calls (stated at line 33 and no `curl`/`http` reference in the script). The recorded final-check commands are executed as subprocesses inside the scratch clone (lines 82-87); this is execution, not a component-to-component edge, and is not drawn.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| (none) | Both changed files are attributed to NEW-branch-check-script. |

## Claim vs Observation

- Claimed Components field: "N/A (evidence tooling, server/scripts; no architecture component)". No agreed component was claimed for M51zh.
- Observed NEW-branch-check-script (2 files, `server/scripts/`) which is not an agreed component. It is not claimed by the milestone as a component.
- No agreed component C1-C15 is constituted by this milestone's diff. No agreed component's `Location` path is touched (`server/src/http/`, `server/src/models/`, `server/src/generations/`, `server/src/ollama/`, `server/src/web/`, `mobile/`, `ops/`, `search/`, `search/helper/` are not in the change set).
