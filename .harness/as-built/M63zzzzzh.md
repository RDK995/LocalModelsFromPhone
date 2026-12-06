# As Built — M63zzzzzh

Baseline: 71c6ff4e65c390154f79332b39021fac68b74723
Change source: git diff 71c6ff4e65c390154f79332b39021fac68b74723 HEAD (committed, 8 files), plus `git status --porcelain` (uncommitted, 39 files, listed under Unmapped Files or attributed below). Branch: m63zzzzzh-helped-run-fail. `.harness/` excluded throughout.

## Diagram

```mermaid
flowchart TD
  C9["C9 — Mac ops tooling (e2e driver tooling in server/scripts)"]
  EXT_CLAUDE["Headless Claude CLI (external process, not a component)"]
  EXT_GIT["git (external process, not a component)"]
  C9 -->|"spawns headless claude sessions: diagnose, plan-fix, stand-in answer (e2e-driver.ts:222, :593; e2e-driver-sessions.ts:273, :341)"| EXT_CLAUDE
  C9 -->|"spawnSync git diff --name-only (e2e-driver.ts:506)"| EXT_GIT
```

Notes on the diagram:
- Only C9 is observed. No file in the committed change set lies under `server/src/`, `mobile/`, `search/`, `ops/` or any other agreed component Location.
- The two external nodes are processes the driver starts. They are not in `architecture.md` as components, so they are drawn as external context, not as components.
- Edges between the driver's own files (`e2e-driver.ts` imports `e2e-driver-core.ts` and `e2e-driver-sessions.ts`; `e2e-driver-helped.test.ts` imports `e2e-driver.ts`) stay inside C9 and are not drawn as boundary crossings.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C9 | Mac ops tooling (as used in this milestone: the e2e driver and round-log/run-table helpers in `server/scripts/`, per decisions D-M63zi-1 and D-M63zs-1) | `server/scripts/e2e-driver-core.ts`, `server/scripts/e2e-driver-helped.test.ts` (added), `server/scripts/e2e-driver-sessions.ts`, `server/scripts/e2e-driver.ts`, `server/scripts/e2e-round-log.test.ts`, `server/scripts/e2e-round-log.ts`, `server/scripts/e2e-run-table.test.ts`, `server/scripts/e2e-run-table.ts`; uncommitted: `server/scripts/e2e-runner-package.test.ts` | Yes (Architecture field: C9) |

No `NEW-<name>` component was observed. The committed change set's responsibilities (driver stand-in answers, helped-run result, helped-aware diagnosis and plan-fix prompts, round-log and run-table "fail (helped N)" rendering) are all in the e2e driver tooling that architecture decisions D-M63zi-1 and D-M63zs-1 already place in the C9 role.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C9 (`e2e-driver.ts`) | External: headless Claude CLI | Process spawn of a headless `claude` session for a step (diagnose, plan-fix) and for a stand-in answer | `server/scripts/e2e-driver.ts:222` and `:593` (`spawn(cmd, args, ...)`); command built in `server/scripts/e2e-driver-sessions.ts:273` (`sessionCommand`) and `:341` (stand-in command, added this milestone's lineage per FR225 comment) |
| C9 (`e2e-driver.ts`) | External: git | `git -C <repo> diff --name-only <baseline>..HEAD` | `server/scripts/e2e-driver.ts:506` (`spawnSync("git", ...)`) |

Edges considered and not drawn:
- C9 to the real server (`http://127.0.0.1:7789`, `DEFAULT_REAL_URL`, `server/scripts/e2e-driver.ts:70`) and the test server (`TEST_URL`, `:69`). These constants exist in the driver but were not changed by this milestone's diff, and no changed line in the diff issues an HTTP request. Not drawn as a crossing of this milestone.
- The "existing answer route" used by the stand-in answer (described in the prior milestone's commit 71c6ff4e). The code that calls it (`e2e-runner.ts`) is not in this milestone's change set, so no edge is cited.
- The `--real-url` read-only busy check and the session prompt rule about GET-only requests to 7789 (`e2e-driver-sessions.ts:144`). These are text in prompts and pre-existing; no changed code calls the server.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` | Uncommitted, 0 bytes. The name does not match any agreed component's responsibility, and an empty file has no content to attribute. |
| `reports/M51 series audit.md` | Report document, not system code; no agreed component owns `reports/`. |
| `reports/Model roles and upgrade options.md` | Report document, not system code; no agreed component owns `reports/`. |
| `reports/linkedin-graphic-src/anim.js` | Graphic source for a LinkedIn asset; no agreed component owns it. |
| `reports/linkedin-graphic-src/capture.ts` | Graphic source for a LinkedIn asset; no agreed component owns it. |
| `reports/linkedin-graphic-src/gen4.py` | Graphic source for a LinkedIn asset; no agreed component owns it. |
| `reports/linkedin-graphic-src/gen5.py` | Graphic source for a LinkedIn asset; no agreed component owns it. |
| `reports/linkedin-graphic-src/self-fixing-loop.html` | Graphic source for a LinkedIn asset; no agreed component owns it. |
| `reports/linkedin-self-fixing-loop.gif` | Binary media asset; no agreed component owns it. |
| `reports/linkedin-self-fixing-loop.mp4` | Binary media asset; no agreed component owns it. |
| `reports/linkedin-self-fixing-loop.png` | Binary media asset; no agreed component owns it. |
| `research_notes/Model roles and upgrade options/claude_tier_routing.md` | Research note, not system code. |
| `research_notes/Model roles and upgrade options/job_model_candidates.md` | Research note, not system code. |
| `research_notes/Model roles and upgrade options/review_chat_research_models.md` | Research note, not system code. |
| `research_notes/Model roles and upgrade options/runtime_reliability_levers.md` | Research note, not system code. |
| `server/fixtures/plan-replies/replies/*.json` (17 files, dated 2026-11-11 and 2026-11-12) | Recorded model-reply fixture data for the e2e replay corpus. No agreed component's responsibility names `server/fixtures/`, and the architecture does not state which component owns it. |
| `server/fixtures/red-tests/tests/*.json` (6 files, dated 2026-11-11 and 2026-11-12) | Recorded red-test fixture data for the e2e replay corpus. Same reason as above. |

Attribution count for this record: 9 of 47 files attributed (8 committed, 1 uncommitted test file, both C9). 38 files unmapped.

## Claim vs Observation

- C9 is claimed. The change set touches C9 only through `server/scripts/` (e2e driver tooling). No file under `ops/`, which is the agreed C9 Location, is in the committed change set or the uncommitted status.
- No other claimed component was checked against this milestone's change set, because the Architecture field names only C9.
- Observed but not claimed: none. No `NEW-<name>` component was observed.
