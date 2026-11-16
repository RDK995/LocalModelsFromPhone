# As Built — M63zzzzzze

Baseline: d7dcd0687ad98ceb3b46775e375ed0d2dd51295c
Change source: git diff d7dcd0687ad98ceb3b46775e375ed0d2dd51295c HEAD (plus git status --porcelain for uncommitted work)

Note: the range d7dcd068..HEAD includes M63zzzzzzda commits 09e8916e, 13556c49, f8df81fd and 62abb120. The only file they changed is `server/src/jobs/offLimits.ts` and its test (`13556c49`). That file is listed below and attributed to C16, but it was introduced by M63zzzzzzda, not by this milestone's commits (0442289a..23343d99).

## Diagram

```mermaid
flowchart TD
  C9["C9 — Mac ops tooling (test tooling in server/scripts)"]
  C16["C16 — Jobs and projects (server/src/jobs)"]
  C4["C4 — Server HTTP layer (context)"]
  C7["C7 — Ollama client (context)"]
  C9 -->|"GET /v1/jobs, /v1/jobs/{id}, /v1/features, /v1/features/{id}"| C4
  C9 -->|"start/stop a second server copy on its own port (test-server.ts)"| C16
  C7 -->|"Ollama HTTP calls, pointed at scripted model URL (ollamaUrl)"| C9
```

Notes on the diagram:
- C16 has no edge of its own in this milestone's code. `offLimits.ts` imports only `realpathSync` from `fs` (external) and has no import from or call into C9, C4 or C7.
- C4 and C7 are pre-existing and not in the change set; they appear only because this milestone's C9 code crosses into them.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C9 | Mac ops tooling (replay and scripted-model test tooling, server/scripts) | `server/scripts/e2e-replay.ts`, `server/scripts/e2e-scripted-model.ts`, `server/scripts/e2e-replay.test.ts`, `server/scripts/e2e-replay-verdict.test.ts`, `server/scripts/e2e-replay-planted.test.ts`, `server/scripts/e2e-scripted-model.test.ts`, `server/scripts/e2e-scripted-model-notasked.test.ts`, `server/scripts/e2e-runner-package.test.ts` (uncommitted) | Yes (C9 claimed). Location differs: architecture says `ops/`, observed under `server/scripts/` (recorded as D-M63zi-1 and D-M63zs-1). |
| C16 | Jobs and projects (job engine, off-limits gate) | `server/src/jobs/offLimits.ts`, `server/src/jobs/offLimits.test.ts` (both from M63zzzzzzda commit 13556c49) | Yes (C16 claimed). The observed C16 files are not from this milestone's commits. |

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C9 (`e2e-replay.ts`) | C4 (HTTP) | Read requests to the test server: `GET /v1/jobs`, `GET /v1/jobs/{id}`, `GET /v1/features`, `GET /v1/features/{id}`, with a bearer token | `server/scripts/e2e-replay.ts:163` `fetch(\`${baseUrl}${path}\`, …)`; path strings at lines 170, 172, 176, 178 |
| C9 (`e2e-replay.ts`) | C16 (second server copy) | Starts and stops a test server process running the unchanged C4/C16 code on its own port, with its own home folder | `server/scripts/e2e-replay.ts:19` imports `start, stop` from `./test-server`; `:287` `opts = { home, port, realHome, ollamaUrl: model.url }`; `:292` `await start(opts)` |
| C7 (Ollama client, inside the test server) | C9 (`e2e-scripted-model.ts`) | Ollama-style HTTP calls from the server are sent to the scripted model's URL | `server/scripts/e2e-replay.ts:287` passes `ollamaUrl: model.url` to the server; `server/scripts/e2e-scripted-model.ts:154` `startFakeOllama(…)`, `:186` proxies requests to `fake.url` |

Edges not drawn:
- `e2e-replay.ts` imports `./e2e-runner` (line 17) and `e2e-scripted-model.ts` imports `./e2e-stub-model` (line 10). Both are inside C9, so they are not component boundaries.
- `e2e-scripted-model.ts` imports `./fake-ollama` (line 9). This file is pre-existing, not in the change set, and sits inside C9's tooling, so no boundary is drawn.
- No file in this milestone's change set imports `offLimits.ts`, and `offLimits.ts` does not import any C9 file.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` | Untracked, 0 bytes. The name is not a known responsibility and the file has no content. Its path is under `server/src/jobs/` (C16), but an empty file does not constitute C16's responsibility. |
| 72 untracked files under `server/fixtures/plan-replies/replies/` and `server/fixtures/red-tests/tests/` (listed by `git status --porcelain -- server/fixtures`) | Untracked captured replies and red-test records, timestamped 2026-11-11 to 2026-11-15. None is in any commit in the range, and their names do not tie them to M63zzzzzze. They look like run artifacts, not code for a responsibility. |
| `reports/M51 series audit.md`, `reports/Model roles and upgrade options.md`, `reports/linkedin-graphic-src/`, `reports/linkedin-self-fixing-loop.gif`, `reports/linkedin-self-fixing-loop.mp4`, `reports/linkedin-self-fixing-loop.png` | Untracked documents and media outside the system's code (`reports/`). No component's responsibility. |
| `research_notes/Model roles and upgrade options/` | Untracked notes folder outside the system's code. No component's responsibility. |

## Claim vs Observation

- Milestone's own commits (0442289a..23343d99) touch only the seven C9 files. `server/src/jobs/offLimits.ts` and `offLimits.test.ts` were introduced by M63zzzzzzda commit 13556c49, which is inside the stated baseline range. The C16 claim is therefore not supported by this milestone's own commits.
- `server/scripts/e2e-runner-package.test.ts` (206 lines, C9) is in the working tree but in no commit. Its header cites M63zx and FR144/AC142.
- C9's Location in the architecture is `ops/`. The observed C9 files are under `server/scripts/`. This is covered by deviations D-M63zi-1 and D-M63zs-1.
- Every claimed component (C9, C16) was observed. No observed component was unclaimed.
