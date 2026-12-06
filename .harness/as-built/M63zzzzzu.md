# As Built — M63zzzzzu

Baseline: 4ba84634a8a5bf9a0b8d4fc71dbb6a11c4a63671
Change source: git diff 4ba84634a8a5bf9a0b8d4fc71dbb6a11c4a63671 HEAD (branch m63zzzzzu-harness-own-work-dropped, HEAD f5eff162), plus git status --porcelain for uncommitted work. `.harness/` excluded throughout.

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (changed)"]
  C4["C4 — Server HTTP layer (context)"]
  C5["C5 — Model manager (context)"]
  C6["C6 — Generation manager (context)"]
  C7["C7 — Ollama client (context)"]
  C16 -.->|"test only: createServer, setValidToken"| C4
  C16 -.->|"test only: ModelManager"| C5
  C16 -.->|"test only: GenerationManager"| C6
  C16 -.->|"test only: OllamaClient"| C7
```

No production (non-test) edge is drawn: the committed change adds no import or call from C16 into another component. Dashed edges are imports made only by a test file.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (`server/src/jobs/`, per D-M36-1 in architecture.md; no `C16` entry in the `## Components` section) | `server/src/jobs/featurePlan.ts` (modified); `server/src/jobs/featurePlanHarnessOwnWork.test.ts` (added); `server/src/http/featureChecksFixUpHarnessFolder.test.ts` (added, tests C16, sits in C4's directory); `server/fixtures/feature-plans/2026-11-15T11-47-58-707Z-ij4d9t__0ee0b5f8__job-list.json` (added, fixture for C16's test) | Yes |
| C4 | Server HTTP layer | none changed; touched by test import only | No (context) |
| C5 | Model manager | none changed; touched by test import only | No (context) |
| C6 | Generation manager | none changed; touched by test import only | No (context) |
| C7 | Ollama client | none changed; touched by test import and construction only | No (context) |

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (test) | C4 | `createServer`, `setValidToken` (test-only) | `server/src/http/featureChecksFixUpHarnessFolder.test.ts:6` `import { createServer, setValidToken, type OllamaStateClient } from "./server";` |
| C16 (test) | C5 | `ModelManager` (test-only) | `server/src/http/featureChecksFixUpHarnessFolder.test.ts:10` `import { ModelManager } from "../models/manager";` |
| C16 (test) | C6 | `GenerationManager` (test-only) | `server/src/http/featureChecksFixUpHarnessFolder.test.ts:9` `import { GenerationManager } from "../generations/manager";` |
| C16 (test) | C7 | `OllamaClient` import and `new OllamaClient(fake.url)` (test-only) | `server/src/http/featureChecksFixUpHarnessFolder.test.ts:11` import; `:54` `const client = new OllamaClient(fake.url);` |

Not drawn:
- `server/src/jobs/featurePlan.ts` imports only sibling C16 modules (`./featureQuestions`, `./featureStore`, `./scenarios`, `./stepLibrary`, `./provableCheckRule`, `./checkMenu`, `./createProject`) and a shared type from `@shared/api`. It has no import of C5, C6 or C7. Its model calls go through the injected `FeatureQuestionDeps` (defined in `./featureQuestions`, which is not in the change set), so no C16 to C7 edge is drawn from this milestone's code.
- `server/src/jobs/featurePlanHarnessOwnWork.test.ts` imports only `./featureStore` and `./featurePlan` (intra-C16).
- `../../scripts/fake-ollama` (imported by the fix-up test) is a test helper outside the agreed component list and is not drawn.

## Unmapped Files

Uncommitted entries from `git status --porcelain -uall` (79 entries, all untracked; none is in the baseline..HEAD diff, and none is modified tracked content outside `.harness/`).

| File | Why it could not be attributed |
| --- | --- |
| `server/scripts/e2e-runner-package.test.ts` (206 lines, untracked) | Its header cites M63zx / FR144 (the e2e runner's package-request answer), a different milestone. It is harness tooling for the e2e loop, not in the architecture. Not part of M63zzzzzu's commits. |
| `server/src/jobs/orkerTurn.ts` (0 bytes, untracked) | Empty file. The name does not match any agreed component or any responsibility in the milestone. |
| `server/fixtures/plan-replies/replies/*` (untracked, 2026-11-11 to 2026-11-15 timestamps; plan-1, plan-2, split-1, split-2, plan-3 files) | Recorded harness plan replies. Captures from harness runs, not system code. Their timestamps overlap this milestone's period, but nothing in the milestone's diff references them, so they cannot be tied to M63zzzzzu. |
| `server/fixtures/red-tests/tests/*` (untracked, same date range) | Recorded red-test outputs from harness runs. Same reason as above. |
| `reports/linkedin-graphic-src/*`, `reports/linkedin-self-fixing-loop.{gif,mp4,png}`, `reports/M51 series audit.md`, `reports/Model roles and upgrade options.md` (untracked) | Reports and media. Outside every component's Location. |
| `research_notes/Model roles and upgrade options/*` (untracked) | Research notes. Outside every component's Location. |

## Claim vs Observation

- C16 is claimed and observed. The committed diff contains C16 code (`featurePlan.ts`) and C16 tests and fixture.
- C16 has no entry in the `## Components` section of `.harness/architecture.md` (only C1 to C15 are listed there). Its Location (`server/src/jobs/`) comes from decision D-M36-1 (architecture.md line 668) and later C16 decision records. The file contains no reference to FR237 or M63zzzzzu.
- Location note (not a claim mismatch): one of C16's new test files, `server/src/http/featureChecksFixUpHarnessFolder.test.ts`, sits under the C4 directory (`server/src/http/`), though it exercises the C16 checks fix-up.
- Uncommitted work exists (79 untracked entries listed above). Two of them, `server/scripts/e2e-runner-package.test.ts` and `server/src/jobs/orkerTurn.ts`, are under `server/` and are not part of the commit range.
