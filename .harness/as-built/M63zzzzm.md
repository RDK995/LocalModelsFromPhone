# As Built — M63zzzzm

Baseline: 9a9294372baf7fcad3272c4dfe002d7f3df7ea9c
Change source: git diff 9a9294372baf7fcad3272c4dfe002d7f3df7ea9c HEAD (committed range; 4 files under server/ from commits 7cb1804b (T1) and 7ef434c7 (T2); commit 67affbb7 (T0) touches only .harness/) plus git status --porcelain (uncommitted, excluding .harness/)

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (server/src/jobs/)"]
  C4["C4 — Server HTTP layer (context)"]
  C16 -->|"test file imports createServer and drives the job API (test only)"| C4
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | `server/src/jobs/domTestPreload.ts` (modified), `server/src/jobs/jobs.ts` (modified), `server/src/jobs/playwrightSpecs.test.ts` (added), `server/src/http/jobsPlaywrightSpecs.test.ts` (added) | Yes (Architecture field: C16) |

Notes on C16 attribution:
- `server/src/jobs/` is named as C16's location in decision record D-M36-1 (`.harness/architecture.md`, line 672). The `## Components` section of `architecture.md` has entries only for C1 to C15; there is no `### C16` block.
- `server/src/http/jobsPlaywrightSpecs.test.ts` sits in C4's folder (`server/src/http/`), but its header states it tests the job-level Playwright behaviour (M63zzzzm-T2, FR209 (1)-(4)) and it imports `../jobs/createProject`. It is attributed to C16 on that basis; its only import of C4 is recorded under Edges.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (`server/src/http/jobsPlaywrightSpecs.test.ts`) | C4 (`server/src/http/server.ts`) | Test-only: test calls `createServer` and `setValidToken` to drive job requests | `server/src/http/jobsPlaywrightSpecs.test.ts` line 3: `import { createServer, setValidToken, type OllamaStateClient } from "./server";` |

Intra-component imports (not boundary crossings, not drawn):
- `server/src/jobs/jobs.ts` imports `setPlaywrightSpecsIgnored` and the existing `domTestPreload` exports from `./domTestPreload` (line 20 of jobs.ts, both in C16).
- `server/src/jobs/playwrightSpecs.test.ts` imports `findPlaywrightSpecs` and `setPlaywrightSpecsIgnored` from `./domTestPreload` (both in C16).

Non-component effect (recorded for completeness, not an edge): `domTestPreload.ts` and `jobs.ts` write `bunfig.toml` into the job's worktree and push `playwright_specs_ignored` / `playwright_specs_not_ignored` events onto the job record. Both stay inside C16's own files; no other component is called.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/scripts/e2e-runner-package.test.ts` (untracked) | Uncommitted. Its header names M63zx / FR144 / AC142 (a different milestone). Not in the M63zzzzm commit range. Not attributed to any component. |
| `server/src/jobs/orkerTurn.ts` (untracked, 0 bytes) | Uncommitted and empty. The name matches no agreed responsibility and no milestone text was read against it. |
| `server/fixtures/plan-replies/replies/2026-11-11T07-47-25-097Z-c5c5u1__a25adaaa__plan-1.json` | Uncommitted replay fixture. Run id `c5c5u1` is not `rr9vcm` (the run this milestone cites). Content not opened. |
| `server/fixtures/plan-replies/replies/2026-11-11T07-47-25-097Z-c5c5u1__a25adaaa__split-1.json` | As above (uncommitted fixture, run `c5c5u1`). |
| `server/fixtures/plan-replies/replies/2026-11-11T07-47-25-097Z-c5c5u1__a25adaaa__split-2.json` | As above (uncommitted fixture, run `c5c5u1`). |
| `server/fixtures/plan-replies/replies/2026-11-11T08-48-27-072Z-zuagv3__9542ee89__plan-1.json` | Uncommitted fixture, run `zuagv3`. |
| `server/fixtures/red-tests/tests/2026-11-11T07-47-25-097Z-c5c5u1__a25adaaa__t0-a1.json` | Uncommitted fixture, run `c5c5u1`. |
| `server/fixtures/red-tests/tests/2026-11-11T07-47-25-097Z-c5c5u1__a25adaaa__t0-a2.json` | Uncommitted fixture, run `c5c5u1`. |
| `server/fixtures/red-tests/tests/2026-11-11T07-47-25-097Z-c5c5u1__a25adaaa__t0-a3.json` | Uncommitted fixture, run `c5c5u1`. |
| `server/fixtures/red-tests/tests/2026-11-11T08-48-27-072Z-zuagv3__49a94db8__t0-a1.json` | Uncommitted fixture, run `zuagv3`. |
| `server/fixtures/red-tests/tests/2026-11-11T08-48-27-072Z-zuagv3__9542ee89__t0-a1.json` | Uncommitted fixture, run `zuagv3`. |
| `server/fixtures/red-tests/tests/2026-11-11T08-48-27-072Z-zuagv3__9542ee89__t0-a2.json` | Uncommitted fixture, run `zuagv3`. |
| `server/fixtures/red-tests/tests/2026-11-11T08-48-27-072Z-zuagv3__9542ee89__t1-a1.json` | Uncommitted fixture, run `zuagv3`. |
| `reports/M51 series audit.md` (untracked) | Document outside the system's code. Not part of this milestone. |
| `reports/Model roles and upgrade options.md` (untracked) | Document outside the system's code. |
| `reports/linkedin-graphic-src/` (untracked) | Graphic source material outside the system's code. |
| `reports/linkedin-self-fixing-loop.gif` (untracked) | Media outside the system's code. |
| `reports/linkedin-self-fixing-loop.mp4` (untracked) | Media outside the system's code. |
| `reports/linkedin-self-fixing-loop.png` (untracked) | Media outside the system's code. |
| `research_notes/Model roles and upgrade options/` (untracked) | Notes outside the system's code. |

Committed files in the change set, all attributed: 4 of 4. Including the uncommitted entries listed above, the total is 4 of 24 attributed.

## Claim vs Observation

- Claimed `C16`: observed. The four committed files that the diff contains all belong to C16's location and responsibility.
- Observed `C16` was claimed. No observed component is missing from the claim.
- Observation about the architecture document (not a claim mismatch): `C16` is defined only in decision record D-M36-1 and in later decision records. The `## Components` section lists C1 to C15 only.
- Observation about the working tree: 20 uncommitted, untracked entries outside `.harness/` exist (see Unmapped Files). The milestone's commits do not contain them.
- The milestone's Outcome names `server/src/jobs/domTestPreload.ts` and `server/src/jobs/jobs.ts` as the changed source files and says the test files are new. The diff matches that: two modified source files, two added test files, no modified existing test file in the committed range.
