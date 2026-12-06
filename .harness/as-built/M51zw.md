# As Built — M51zw

Baseline: ab8e84eb31fe1db1bd3bb76fc45c1a89338b80b4
Change source: git diff ab8e84e HEAD (HEAD 8050ff7, branch m51zw-new-step-plain-words)

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (D-M36-1)"]
  C4["C4 — Server HTTP layer (context)"]
  C16 -->|"test imports createServer (test-only)"| C4
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (`server/src/jobs/`, defined in D-M36-1 of architecture.md) | server/src/jobs/jobs.ts, server/src/jobs/scenarios.ts, server/src/jobs/scenarios.test.ts, server/src/http/jobsProposalPlainWords.test.ts (new), server/src/http/jobsProposalRetryFixes.test.ts | Yes (Architecture field "C16 (jobs and projects, D-M36-1)") |

Note: the `## Components` section of architecture.md lists C1 to C15 only. C16 is defined in decision D-M36-1 (`Change: C16 — Jobs and projects, location server/src/jobs/`), not in the Components list. Attribution uses that decision's location.

Attribution of the two `server/src/http/jobs*.test.ts` files to C16 is by content: both exercise the job proposal route through `createServer`. Their paths sit under C4's location (`server/src/http/`).

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 | C4 (context) | Test-only: a C16 test calls C4's `createServer` to serve job routes | `server/src/http/jobsProposalPlainWords.test.ts` line 5: `import { createServer, setValidToken, type OllamaStateClient } from "./server";` |

No other new cross-component import or request appears in the change set. The `jobs.ts` change adds an import of `NEW_STEP_PLAIN_WORDS_RULE` from `./scenarios`, which is internal to C16.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| (none) | — |

## Claim vs Observation

- Claimed `C16` (jobs and projects): observed, in the five changed files listed above.
- Observed components not in the agreed Components list: none beyond C16, which is agreed through D-M36-1 and not through the Components list.
- No component observed in the diff that was not claimed.

Untracked `.harness/evidence/M51zw-review.log` is harness record and excluded from the change set. `git status --porcelain` showed no other uncommitted changes.
