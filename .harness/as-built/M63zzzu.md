# As Built — M63zzzu

Baseline: 7491aaa4e8d2c91da4e974f8ae95907afd4fe1d8
Change source: git diff 7491aaa4e8d2c91da4e974f8ae95907afd4fe1d8 HEAD (committed, excluding `.harness/`), plus `git status --porcelain` for uncommitted files outside `.harness/`

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (server/src/jobs/, per D-M36-1)"]
  C4["C4 — Server HTTP layer (context)"]
  C7["C7 — Ollama client (context, test stub only)"]
  C9["C9 — Mac ops tooling, server/scripts test tooling (uncommitted)"]
  C16 -->|"test imports createServer, setValidToken, OllamaStateClient type"| C4
  C16 -.->|"test passes a fake chat() as OllamaStateClient (no real Ollama)"| C7
```

Notes on the diagram:
- C16 is drawn from its location and responsibility as recorded in D-M36-1 (architecture.md line 668). The `## Components` section of `architecture.md` lists C1–C15 only.
- Internal C16 links (for example `redContent.ts` importing `redTestShape.ts`, and the test files importing their sibling modules) are inside one component and are not drawn as edges.
- C9 has no cross-component edge in this change set. Its one new file imports only `./e2e-runner`, which is in the same folder and is not part of this change set.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (`server/src/jobs/`) | `server/src/jobs/redTestShape.ts` (modified); `server/src/jobs/redTestShapeBareName.test.ts` (added); `server/src/jobs/redContentBareName.test.ts` (added); `server/src/http/jobsRedBareName.test.ts` (added, a C16 test that runs through C4's `createServer`) | Yes (claimed as C16) |
| C9 | Mac ops tooling (`server/scripts/`, test tooling role per D-M63zi-1 and line 749) | `server/scripts/e2e-runner-package.test.ts` (untracked, not committed) | No |
| C4 | Server HTTP layer | none in this change set; referenced as context | Not claimed for M63zzzu (context only) |
| C7 | Ollama client | none in this change set; a test double of its interface is passed in | Not claimed for M63zzzu (context only) |

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (`server/src/http/jobsRedBareName.test.ts`) | C4 (`server/src/http/server.ts`) | Test imports the server factory and token setter, and calls `createServer` (test-only) | `import { createServer, setValidToken, type OllamaStateClient } from "./server";` |
| C16 (`server/src/http/jobsRedBareName.test.ts`) | C7 (interface only, stubbed) | Job model calls go to a fake `chat()` that returns canned replies; no real Ollama is contacted (test-only) | `const fakeOllama = { chat: (request) => { requests.push(request); ... } } as unknown as OllamaStateClient;` |
| C16 (`server/src/jobs/redContent.ts`, pre-existing) | C16 (`server/src/jobs/redTestShape.ts`) | Internal to C16, recorded for completeness; not drawn | `import { ..., testUsesTaskFiles, usesNoTaskFileReason } from "./redTestShape";` (line 9 of `redContent.ts`) |

No edge is drawn from `e2e-runner-package.test.ts`: its only import is `./e2e-runner` (same folder, not in this change set), and it describes a stub server on a free loopback port, not C4.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` | Untracked markdown audit report. It is documentation and does not constitute any system responsibility in the architecture. |
| `reports/Model roles and upgrade options.md` | Untracked markdown report. Documentation, not a system component. |
| `research_notes/Model roles and upgrade options/claude_tier_routing.md` | Untracked research note (markdown). Documentation, not a system component. |
| `research_notes/Model roles and upgrade options/job_model_candidates.md` | Untracked research note (markdown). Documentation, not a system component. |
| `research_notes/Model roles and upgrade options/review_chat_research_models.md` | Untracked research note (markdown). Documentation, not a system component. |
| `research_notes/Model roles and upgrade options/runtime_reliability_levers.md` | Untracked research note (markdown). Documentation, not a system component. |

## Claim vs Observation

- Claimed `C16`: the diff contains C16 files (`server/src/jobs/redTestShape.ts` and three tests). Observed.
- Observed `C9` (`server/scripts/e2e-runner-package.test.ts`): not in the claimed components. The file is untracked, so it is uncommitted work outside the commit rule. Its header names M63zx, not M63zzzu.
- Six untracked files outside `.harness/` (two reports and four research notes, listed under Unmapped Files) are in `git status --porcelain` but not in the commit range. They are recorded here, not attributed.
- `C16` is not listed in the `## Components` section of `architecture.md` (which stops at C15). It is defined in decision record D-M36-1 (line 668) and the later D-M53-1 through D-M63zi-1 records. The claim relies on that record.
