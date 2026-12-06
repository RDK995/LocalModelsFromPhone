# As Built — M63zzzzzx

Baseline: d6b6c8ec1dd6b08adc545b76b155d24b71d3023a
Change source: git diff d6b6c8ec1dd6b08adc545b76b155d24b71d3023a HEAD (committed, 5 files) plus `git status --porcelain` for uncommitted files outside `.harness/` (81 untracked files). HEAD at record time: c44110c5.

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects"]
  C4["C4 — Server HTTP layer (context)"]
  C16 -->|"test files call createServer and POST job routes (tests only)"| C4
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | `server/src/jobs/jobs.ts` (M), `server/src/jobs/reactTsconfig.ts` (M), `server/src/jobs/tsconfigDom.test.ts` (A), `server/src/http/jobsTsconfigDom.test.ts` (A, C4 directory, tests C16 job lifecycle), `server/src/http/jobsTsconfigDomSafetyNet.test.ts` (A, C4 directory, tests C16 job lifecycle) | Yes (`Claimed Components`: C16) |
| C4 | Server HTTP layer (context only) | No file changed. Imported by the two route tests (`import { createServer, ... } from "./server"`). | No (not in `Claimed Components`) |

Notes on C16 contents, from the code:
- `reactTsconfig.ts`: adds `setTsconfigDom` (lib "DOM" only), `htmlOnlyTaskFile` and `typecheckAsksForDom`; `setTsconfigForReact` now shares its load and write helpers.
- `jobs.ts`: new `RunContext.domSafetyNets` field; a `tsconfig_dom_added` / `tsconfig_not_set` event block before red_gate for interaction-step checks in TypeScript; a `ken-code: tsconfig DOM` commit before an .html-only task's first worker turn; `checkTaskWithDomNet` wrapping the two green-finish `checkTask` calls; `tsconfig.json` added to the frozen-checks commit when DOM was added.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (test files) | C4 | Test code calls `createServer` and drives job routes through the server (test-only; no production edge added or changed) | `server/src/http/jobsTsconfigDom.test.ts:11` and `server/src/http/jobsTsconfigDomSafetyNet.test.ts:12`: `import { createServer, setValidToken, type OllamaStateClient } from "./server";` |

Not drawn:
- `jobs.ts` imports `./reactTsconfig` (`server/src/jobs/jobs.ts` line 19). Both files are C16, so this is internal, not a boundary crossing.
- `reactTsconfig.ts` reads and writes `tsconfig.json` in the job worktree, and `jobs.ts` commits through the existing `commitUnlessStopped` path. These are filesystem and git operations, not agreed components, so no edge is drawn.
- The typecheck run via the existing `checkTask` is unchanged. No new call from C16 to C7 or C11 appears in this diff.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` | Untracked, 0 bytes, in C16's directory. Name matches no agreed responsibility and it has no content. Looks like a stray file; not attributed. |
| `server/scripts/e2e-runner-package.test.ts` | Untracked test for the e2e runner (`./e2e-runner`, `FR144 / AC142`). The e2e harness is not in the architecture's component list, so it has no agreed `C<n>`. Not attributed to C16. |
| `reports/M51 series audit.md`, `reports/Model roles and upgrade options.md`, `reports/linkedin-graphic-src/`, `reports/linkedin-self-fixing-loop.{gif,mp4,png}` | Untracked report and media files. Not code; no component responsibility. Not milestone code. |
| `research_notes/Model roles and upgrade options/` | Untracked research notes. Not code; no component responsibility. |
| `server/fixtures/plan-replies/replies/*.json` and `server/fixtures/red-tests/tests/*.json` (72 files together, dated 2026-11-11 to 2026-11-15 in their names) | Untracked recorded run outputs (plan and red-test replies from harness runs). They match no agreed responsibility, and it is not clear whether they are part of this milestone or of the e2e loop's runs. |

## Claim vs Observation

- `Claimed Components` lists only C16. The diff contains C16 (see table). No claimed component is missing from the diff.
- C4 appears in this milestone only as the target of test imports. It is not claimed and no C4 file changed.
- 81 untracked files outside `.harness/` were present at record time and are not in any commit on this branch (see Unmapped Files). Under the commit rule, this is uncommitted work. The committed diff is 5 files (+690 / -14 lines, per `git diff --stat`).
- The milestone's `### Baseline` note says the tree carried untracked files of unclear ownership; this record does not resolve that ownership.
