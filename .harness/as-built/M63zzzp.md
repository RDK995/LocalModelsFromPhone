# As Built — M63zzzp

Baseline: 681f712704889d602842cf4228e3d7ae08cf1673
Change source: git diff 681f712704889d602842cf4228e3d7ae08cf1673 HEAD (59 files, committed on m63zzzp-red-test-replay, excluding `.harness/`), plus `git status --porcelain` (24 uncommitted files outside `.harness/`, included below)

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (server/src/jobs/)"]
  NEW1["NEW-e2e-harness (unplanned) — red-test collector, driver hook, session prompt text, red-test and plan-reply fixtures"]
  C16 -->|"reads red-test fixture JSON from a folder passed in (server/fixtures/red-tests/tests/); type-only import of RedTestFixture (server/scripts/red-test-collect.ts)"| NEW1
```

Not drawn: `e2e-driver-sessions.ts` prompt text names `cd server && bun test src/jobs/redReplay.test.ts` (a string, not an import, call, spawn or request), so it is not an edge.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (server/src/jobs/; defined in architecture.md decision D-M36-1, not in the `## Components` list) | `server/src/jobs/redContent.ts` (new), `server/src/jobs/redContent.test.ts` (new), `server/src/jobs/redReplay.ts` (new), `server/src/jobs/redReplay.test.ts` (new), `server/src/jobs/taskRedGreen.ts` (modified: red-stage content checks moved behind `redContentCheck`) — 5 files | Yes (Architecture field "C16, C9") |
| NEW-e2e-harness | Provisional. End-to-end test-harness tooling: collects saved red-stage tests and plan replies from run folders, adds them to fixture folders, hooks them into the driver's run step and names them in session prompts | Committed (6 code files): `server/scripts/red-test-collect.ts` (new), `server/scripts/red-test-collect.test.ts` (new), `server/scripts/e2e-driver.ts` (modified), `server/scripts/e2e-driver.test.ts` (modified), `server/scripts/e2e-driver-sessions.ts` (modified), `server/scripts/e2e-driver-sessions.test.ts` (modified). Committed fixtures (48): `server/fixtures/red-tests/known-wrong.json`, `server/fixtures/red-tests/labels.json`, 46 files under `server/fixtures/red-tests/tests/`. Uncommitted (19): `server/fixtures/plan-replies/replies/*.json` (17 files, written by the driver's plan-reply collector, `e2e-driver.ts` imports `addRunReplies` from `./plan-replay-collect`), `server/scripts/e2e-runner-package.test.ts` (untracked; its header cites M63zx, not this milestone) | No |

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (`server/src/jobs/redReplay.ts`) | NEW-e2e-harness (`server/scripts/red-test-collect.ts`) | Type-only import of the fixture type `RedTestFixture` (compile-time only, no runtime call); and a runtime read of fixture JSON files from a folder passed in as an argument (`readdirSync(dir)`, `readFileSync(join(dir, f))`) | `server/src/jobs/redReplay.ts:8` (`import type { RedTestFixture } from "../../scripts/red-test-collect"`); `server/src/jobs/redReplay.ts:27-30` (`loadRedFixtures`) |

Edges inside a component are not drawn (for example `taskRedGreen.ts` → `redContent.ts` at `server/src/jobs/taskRedGreen.ts:14`, `redContent.ts` → `redCrash.ts` and `redTestShape.ts` at `server/src/jobs/redContent.ts:7-8`, and `e2e-driver.ts` → `red-test-collect.ts` at `server/scripts/e2e-driver.ts:59`).

Text reference, not counted as an edge: `server/scripts/e2e-driver-sessions.ts` (`implementPrompt`, the "Tests:" line) names `cd server && bun test src/jobs/redReplay.test.ts`, and `planFixPrompt` step 5 names `server/fixtures/red-tests/`.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` (untracked) | Prose report outside `server/` and `ops/`; no agreed component's responsibility is a document store, and it is not code |
| `reports/Model roles and upgrade options.md` (untracked) | Same as above: prose report |
| `research_notes/Model roles and upgrade options/claude_tier_routing.md` (untracked) | Prose research note; not code |
| `research_notes/Model roles and upgrade options/job_model_candidates.md` (untracked) | Prose research note; not code |
| `research_notes/Model roles and upgrade options/review_chat_research_models.md` (untracked) | Prose research note; not code |
| `research_notes/Model roles and upgrade options/runtime_reliability_levers.md` (untracked) | Prose research note; not code |

Attributed: 77 of 83 (59 committed + 24 uncommitted outside `.harness/`; 6 unmapped).

## Claim vs Observation

- C9 (Mac ops tooling) is claimed in the Architecture field; no file in the change set is under `ops/` or implements its responsibility (LaunchAgents, token, Tailscale Serve, pf anchor, Chromium install). C9 was not observed.
- C16 is claimed and observed (5 files under `server/src/jobs/`), but architecture.md's `## Components` list has no C16 entry (it stops at C15, line 197). C16's Location (`server/src/jobs/`) comes from decision D-M36-1 (architecture.md line 668).
- NEW-e2e-harness was observed and not claimed: no agreed component's Location or Responsibility covers `server/scripts/` e2e tooling or `server/fixtures/red-tests/` and `server/fixtures/plan-replies/`.
- Uncommitted work: 24 files outside `.harness/` are not in any commit on the branch, including 17 `server/fixtures/plan-replies/replies/*.json` files and `server/scripts/e2e-runner-package.test.ts` (both attributed to NEW-e2e-harness above) and 6 files under `reports/` and `research_notes/` (unmapped).
- Existing test files changed only by addition, per `git diff --numstat`: `server/scripts/e2e-driver.test.ts` 103 added / 0 deleted; `server/scripts/e2e-driver-sessions.test.ts` 13 added / 0 deleted.
