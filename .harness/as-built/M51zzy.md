# As Built — M51zzy

Baseline: 8fe67d68ed83608eca1094082742a1a296ed3738
Change source: git diff 8fe67d68ed83608eca1094082742a1a296ed3738 HEAD (branch m51zzy-records-and-full-suite, HEAD 8e1e3a5), excluding `.harness/`; plus `git status --porcelain` for uncommitted files outside `.harness/`.

Architecture field claimed by the milestone: `N/A (record and validation only)`. No components were claimed.

## Diagram

```mermaid
flowchart TD
  NEWJ["NEW-jobs-and-projects (unplanned; named C16 in D-M36-1, absent from ## Components)"]
  C4["C4 — Server HTTP layer (context, pre-existing)"]
  NEWF["NEW-review-bench-fixtures (unplanned)"]
  NEWJ -->|"in-process createServer(); POST /v1/jobs, /v1/jobs/{id}/answers, /v1/jobs/{id}/approve"| C4
```

The fixture component has no drawn edge. Its files are read at run time by pre-existing scripts (see Components Observed), but nothing changed in this milestone calls into those scripts.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| NEW-jobs-and-projects | Job lifecycle tests (job creation, answers, approve, checks, replays through the HTTP routes). Responsibility matches D-M36-1's C16, which is not listed under `## Components`. | 4 test files, all `M`: `server/src/http/jobsChecks.test.ts`, `server/src/http/jobsMislabelReplay02.test.ts`, `server/src/http/jobsPlanReplay01.test.ts`, `server/src/http/jobsSettledLabelsReplay02.test.ts` | No (claimed components: none) |
| NEW-review-bench-fixtures | Recorded TypeScript step-definition fixtures for the review bench and the M51s check proof. Read by `server/scripts/review-bench-build.ts` (DEFAULT_HOLDOUT_DIR), `server/scripts/m51s-check-proof.ts` (HOLDOUT_FIXTURES_DIR), and described in `server/src/jobs/reviewExamples.ts` (as the source of the good fixtures). | 11 fixture JSON files, all `M`: `server/scripts/fixtures/m51s/good/01-ts-farewell.json`, `.../m51s/good/02-ts-greet-title.json`, `.../m51s/good/03-ts-greet-hi-impossible.json`, `server/scripts/fixtures/review-holdout/bad/h02-ts-repeat.json`, `.../bad/h03-ts-initials.json`, `.../bad/h05-ts-reverse.json`, `.../bad/h07-ts-capitalise.json`, `server/scripts/fixtures/review-holdout/good/h02-ts-repeat.json`, `.../good/h03-ts-initials.json`, `.../good/h05-ts-reverse.json`, `.../good/h07-ts-capitalise.json` | No (claimed components: none) |
| C4 | Server HTTP layer (context only: edge target, not changed in this milestone) | none in the change set | No (claimed components: none) |

Observed change detail, for reference:
- The 11 fixture files each change only the `content` of one step-definition `.steps.ts` file: a `Before(() => { ... })` hook is added that resets the module-level `let` variables, and `Before` is added to the `@cucumber/cucumber` import.
- `jobsChecks.test.ts` removes one assertion (`expect(next).not.toContain("greet.test.ts:5")`).
- The three replay tests add a `withStateReset` helper that rewrites recorded step-definition replies with the same `Before` reset, and wrap the replies served through `calls.slice(...).map(withStateReset)`.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| NEW-jobs-and-projects | C4 | Test code imports `createServer` and `setValidToken` from the HTTP layer and sends requests to the job routes. | `server/src/http/jobsPlanReplay01.test.ts:5` (`import { createServer, setValidToken, ... } from "./server"`), `:45` (`createServer({ ... jobs: { ... } })`), `:83` (`post("/v1/jobs", ...)`), `:87` (`post(\`/v1/jobs/${created.id}/approve\`)`). Same import and route pattern in `jobsChecks.test.ts:5,111,117` and `jobsMislabelReplay02.test.ts:5,90,92,96` and `jobsSettledLabelsReplay02.test.ts:5,94,96,111`. |

Not drawn:
- `jobsChecks.test.ts`, `jobsMislabelReplay02.test.ts`, `jobsPlanReplay01.test.ts` and `jobsSettledLabelsReplay02.test.ts` all import `createProject` from `../jobs/createProject` and `JOB_NUM_CTX`/`JOB_NUM_PREDICT` from `../jobs/jobModel`. Both paths sit inside the job code, so they are not a boundary crossing to another component.
- The tests pass a stub `fakeOllama` object into `createServer`. They do not import C7 (Ollama client), so no edge to C7 is drawn.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` | Uncommitted (`??` in `git status --porcelain`). A markdown report, not system code. No agreed component or new component covers a written report. |
| `reports/Model roles and upgrade options.md` | Uncommitted (`??`). A markdown report, not system code. |
| `research_notes/Model roles and upgrade options/claude_tier_routing.md` | Uncommitted (`??`). Research note, not system code. |
| `research_notes/Model roles and upgrade options/job_model_candidates.md` | Uncommitted (`??`). Research note, not system code. |
| `research_notes/Model roles and upgrade options/review_chat_research_models.md` | Uncommitted (`??`). Research note, not system code. |
| `research_notes/Model roles and upgrade options/runtime_reliability_levers.md` | Uncommitted (`??`). Research note, not system code. |

Counts: 15 committed files in the change set, all attributed. 6 uncommitted files outside `.harness/`, all unmapped. Total 21 files, 15 attributed.

## Claim vs Observation

No claims were made (`Architecture field: N/A (record and validation only)`), so there is nothing to compare claim by claim.

Observations the reviewer may want to compare with the architecture document, stated without grading:
- Observed: a component responsibility (job lifecycle tests) that `architecture.md` names as C16 in `D-M36-1` (line 668) but that does not appear as a `### C16` entry under `## Components` (C1-C15 only). It is recorded here as `NEW-jobs-and-projects`, not as C16.
- Observed: the review-bench fixture files are not represented by any `## Components` entry.
- Observed: 6 uncommitted files outside `.harness/` (reports and research notes) were present at record time, alongside the committed change set.
