# As Built — M63zzx

Baseline: adff7097073d415d529fb7cb37e1910c22e71071
Change source: git diff adff7097073d415d529fb7cb37e1910c22e71071 HEAD (plus `git status --porcelain` for uncommitted and untracked files, excluding `.harness/`)

Milestone commits in range: 3893f3d3, 8c58cd35, f0658626, b9c20a45, deb60992, f81adb5c.
Branch: m63zzx-runner-tests-pass-again.

## Diagram

```mermaid
flowchart TD
  C9["C9 — Mac ops tooling (server/scripts test tooling, D-M63zi-1 / D-M63zs-1)"]
  C4["C4 — Server HTTP layer (test copy, context)"]
  C11["C11 — Ollama (fake stand-in, context)"]
  C9 -->|"HTTP requests to test server routes (/v1/projects, /v1/features, /v1/jobs/{id}/approve, ...)"| C4
  C9 -->|"proxied /api/chat forwarded to fake Ollama"| C11
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C9 | Mac ops tooling (test tooling in `server/scripts/`, C9 role per D-M63zi-1 and D-M63zs-1) | `server/scripts/e2e-runner.test.ts` (M), `server/scripts/e2e-runner-failures.test.ts` (M), `server/scripts/e2e-runner-package.test.ts` (new, untracked) | No (claimed: C16 only) |
| C4 | Server HTTP layer (context: the test copy it calls; no file of C4 is in the change set) | none in change set | No (not claimed) |
| C11 | Ollama (context: `fake-ollama.ts` stand-in, no file of it is in the change set) | none in change set | No (not claimed) |

C16 (jobs and projects, `server/src/jobs/` per D-M36-1) is claimed but has no file in the change set and is not observed.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C9 (`server/scripts/e2e-runner.test.ts`) | C4 (test copy) | HTTP GET/POST to the test server on its loopback port, bearer token | `server/scripts/e2e-runner.test.ts:78` `fetch(\`http://127.0.0.1:${port}${path}\`, ...)`; route strings `/v1/features/{id}/plan/approve`, `/v1/jobs/{id}/approve` at lines 155-158 |
| C9 (`server/scripts/e2e-runner-failures.test.ts`) | C4 (test copy) | HTTP requests to the test server URL, bearer token | `server/scripts/e2e-runner-failures.test.ts:82` `fetch(\`${url()}${path}\`, ...)` |
| C9 (`server/scripts/e2e-runner-failures.test.ts`) | C11 (fake stand-in) | Forwarded `${u.pathname}` request to the fake Ollama URL | `server/scripts/e2e-runner-failures.test.ts:123` `return fetch(fake.url + u.pathname, ...)` |

Not drawn as edges:
- `server/scripts/e2e-runner-package.test.ts:6` imports `./e2e-runner`, and `server/scripts/e2e-runner.test.ts:8` and `server/scripts/e2e-runner-failures.test.ts:8` import `./e2e-runner`, `./test-server` and `./fake-ollama`. These are inside C9 and are not boundary crossings.
- The package test talks to a stub it starts itself on a loopback port (its header comment). No C4 or C16 code is imported or called by it.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` (untracked) | Untracked markdown report outside `server/`, `mobile/`, `ops/` and `search/`. Not in any milestone commit. Its content does not constitute any agreed component. |
| `reports/Model roles and upgrade options.md` (untracked) | Untracked markdown report, same reason as above. |
| `research_notes/Model roles and upgrade options/claude_tier_routing.md` (untracked) | Untracked research note, same reason as above. Part of the untracked directory `research_notes/Model roles and upgrade options/`. |
| `research_notes/Model roles and upgrade options/job_model_candidates.md` (untracked) | Untracked research note, same reason as above. |
| `research_notes/Model roles and upgrade options/review_chat_research_models.md` (untracked) | Untracked research note, same reason as above. |
| `research_notes/Model roles and upgrade options/runtime_reliability_levers.md` (untracked) | Untracked research note, same reason as above. |

Files attributed: 3 of 9 in the change set (2 modified tracked, 1 new untracked test, 2 untracked reports and 4 untracked research notes = 9 counted as separate files).

## Claim vs Observation

- Claimed C16 (jobs and projects) is not in the diff: no file under `server/src/` changed in this milestone. The only C16 reference in the change set is route strings the test code calls through C4.
- C9 (Mac ops tooling, test tooling in `server/scripts/`) is observed in the diff and was not claimed.
- `architecture.md` `## Components` lists C1 to C15 only. C16 is defined in D-M36-1 (`server/src/jobs/`), not in `## Components`. The claimed location was therefore taken from the decision record.
- `e2e-runner-package.test.ts` (new test for the FR144 package-request answers) is untracked, not committed. It is in the change set above.
