# As Built — M63zzzzj

Baseline: 1c29d14eee2bee35d5d1a26258764ad37ac646ff
Change source: git diff 1c29d14e HEAD (committed, 3 files) plus git status --porcelain (uncommitted, 27 untracked entries), `.harness/` excluded throughout. Diff range 1c29d14e..HEAD, HEAD b4adba07.

Architecture reference: C16 is claimed. Under `## Components` in `.harness/architecture.md` the ids run C1 to C15 only. C16 is defined in the decision records: D-M36-1 (architecture.md line 668), Location `server/src/jobs/`, "jobs and projects". Later decision records (D-M53-1, D-M57-1, D-M63zi-1, and others) extend C16 and do not change its location.

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (server/src/jobs/, job-API tests)"]
  C4["C4 — Server HTTP layer (context, not changed)"]
  C7["C7 — Ollama client (context, not changed)"]
  EXT["npm / PyPI package registry (external, no C-id)"]
  NEW1["NEW-e2e-loop-runner-tests (unplanned, uncommitted)"]
  E2E["server/scripts/e2e-runner.ts (context, tracked, not in change set)"]

  C16 -->|"job-API tests: createServer and HTTP fetch to 127.0.0.1"| C4
  C16 -->|"installPackage: spawned npm or pip install (network)"| EXT
  C16 -->|"worker request carries 'Already installed for this job' line"| C7
  NEW1 -->|"import ./e2e-runner"| E2E
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | `server/src/jobs/jobs.ts` (modified, +182/-28 vs baseline); `server/src/http/jobsTurnCapFinish.test.ts` (added); `server/src/http/jobsPackagesRestore.test.ts` (added). The two tests sit under `server/src/http/` (C4's Location) but exercise only the C16 job lifecycle. | Yes (Architecture field: C16) |
| NEW-e2e-loop-runner-tests | Tests for the automated end-to-end loop runner's answers to a job's package requests (provisional; one sentence: checks that the runner answers a package request from the project's own registry and refuses others) | `server/scripts/e2e-runner-package.test.ts` (untracked; file header cites M63zx / FR144 / AC142, not this milestone) | No |

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 job-API tests (`jobsTurnCapFinish.test.ts`) | C4 (`createServer`) | In-process server built from C4 with a fake Ollama client; requests sent over loopback HTTP to the job routes | `server/src/http/jobsTurnCapFinish.test.ts:5` (import from `./server`), `:55` (`createServer({ ollama: fakeOllama, port: 0, ... })`), `:60` (`fetch(url(path), ...)`) |
| C16 job-API tests (`jobsPackagesRestore.test.ts`) | C4 (`createServer`) | Same pattern: in-process server, loopback HTTP to `/v1/jobs...` routes | `server/src/http/jobsPackagesRestore.test.ts:5` (import from `./server`), `:62` (`createServer({`), `:72-73` (`fetch(\`http://127.0.0.1:${server.port}${path}\`, ...)`) |
| C16 (`jobs.ts`, `restoreAllowedPackages`) | external npm / PyPI registry | After a reset, `this.installPackage(...)` runs the install command for each allowed package; `installCommand` builds the argv (`server/src/jobs/packageInstall.ts:75`). The existing comment on this path says it is the only command a job runs with network access. | `server/src/jobs/jobs.ts` diff: `const installed = await this.installPackage(job, index, worktree, copy);`; comment "...the only command a job runs with network access" (pre-existing, in the same method group) |
| C16 (`jobs.ts`, worker turn) | C7 (Ollama client) | The milestone adds one prompt line ("Already installed for this job: ... Do not ask for them again.") to the worker's feedback text, which is carried in the worker's model request. The model call itself is pre-existing and not in the diff. | `server/src/jobs/jobs.ts` diff, `ladderNotes` construction; type-only imports at `server/src/jobs/jobs.ts:9` (`OllamaChatClient` from `../generations/manager`) and `:10` (`OllamaChatRequest` from `../ollama/client`), both pre-existing |
| NEW-e2e-loop-runner-tests (`e2e-runner-package.test.ts`) | `server/scripts/e2e-runner.ts` | Test imports the runner's exports (`packageAnswerFor`, `runFeature`) | `server/scripts/e2e-runner-package.test.ts:5` (`import { ... } from "./e2e-runner";`) |

Not drawn: `jobs.ts` runs local checks (`checkTask`, `runFinalChecks`, `guardAndCommit`) and git commands in the job worktree. These stay inside C16 and are not boundary crossings. The new `domPreloadForTest` call and `completeTask` helper are also local to C16.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` (untracked) | Zero bytes. No file in `server/` refers to it (the import in `jobs.ts:54` is `./workerTurn`, a different file). The name is not an agreed or planned responsibility, so there is nothing to attribute. |
| `server/fixtures/plan-replies/replies/2026-11-11T07-47-25-097Z-c5c5u1__a25adaaa__plan-1.json`, `...__split-1.json`, `...__split-2.json`; `server/fixtures/plan-replies/replies/2026-11-11T08-48-27-072Z-zuagv3__9542ee89__plan-1.json` (untracked) | Recorded plan-model replies, untracked. The run ids (c5c5u1, zuagv3) are not the ones this milestone's text cites. Data, not code, so no component is assigned. |
| `server/fixtures/red-tests/tests/2026-11-11T07-47-25-097Z-c5c5u1__a25adaaa__t0-a1.json`, `...__t0-a2.json`, `...__t0-a3.json`; `server/fixtures/red-tests/tests/2026-11-11T08-48-27-072Z-zuagv3__49a94db8__t0-a1.json`; `...__9542ee89__t0-a1.json`, `...__9542ee89__t0-a2.json`, `...__9542ee89__t1-a1.json` (untracked) | Recorded red-test model outputs, untracked, from the same run ids as above. Data, not code. |
| `reports/M51 series audit.md`, `reports/Model roles and upgrade options.md`, `reports/linkedin-graphic-src/anim.js`, `reports/linkedin-graphic-src/capture.ts`, `reports/linkedin-graphic-src/gen4.py`, `reports/linkedin-graphic-src/gen5.py`, `reports/linkedin-graphic-src/self-fixing-loop.html`, `reports/linkedin-self-fixing-loop.gif`, `reports/linkedin-self-fixing-loop.mp4`, `reports/linkedin-self-fixing-loop.png` (untracked) | Reports and graphics outside the system's code. No agreed component's responsibility covers them. |
| `research_notes/Model roles and upgrade options/claude_tier_routing.md`, `.../job_model_candidates.md`, `.../review_chat_research_models.md`, `.../runtime_reliability_levers.md` (untracked) | Research notes outside the system's code. No agreed component's responsibility covers them. |

Counting: 30 files in the change set (3 committed, 27 untracked). 4 attributed (C16 x3, NEW-e2e-loop-runner-tests x1). 26 unmapped.

## Claim vs Observation

- Claimed `C16`: observed (`server/src/jobs/jobs.ts` and the two new job-API tests). No claimed component is missing from the change set.
- Observed `NEW-e2e-loop-runner-tests` (`server/scripts/e2e-runner-package.test.ts`, uncommitted): not claimed. The milestone's commits (1c29d14e..HEAD) do not contain it; it is present only as an untracked file.
- Context, not a mismatch: the six tracked fixtures named in the milestone's Follow-ups (`...t3w504__1c44f603__plan-1.json`, `...__split-1.json`, `...__t0-a1..a4.json`) are in the baseline commit 1c29d14e ("M63zzzzj planned"), not in the 1c29d14e..HEAD diff. The Follow-ups' phrase "committed with this plan" matches that commit.
- Context, not a mismatch: `C16` has no entry under `## Components` in `architecture.md`; its definition is in decision record D-M36-1 (line 668).
