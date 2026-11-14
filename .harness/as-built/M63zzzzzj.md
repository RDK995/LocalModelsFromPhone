# As Built — M63zzzzzj

Baseline: 8add64d0c1c7e644cb155c6987bc5905957afd31
Change source: git diff 8add64d0c1c7e644cb155c6987bc5905957afd31 HEAD (empty once `.harness/` is excluded), plus `git status --porcelain` for uncommitted files outside `.harness/`.

Commits on the milestone branch `m63zzzzzj-planning-time-review-models` in range: 12648fc2 (T1), 8f853231 (T2), f718642f (T3), 6d0d8b0c (T4), 718759b7 (implementation complete). All of them touch only `.harness/` paths.

## Diagram

```mermaid
flowchart TD
  C9["C9 — Mac ops tooling (claimed; observed only as test tooling in server/scripts/)"]
  C16["C16 — Jobs and projects (claimed; observed only as test fixtures under server/fixtures/)"]
```

No boundary crossing between components is observed in this milestone's change set, so no labelled edge is drawn.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C9 | Mac ops tooling | `server/scripts/e2e-runner-package.test.ts` (uncommitted, untracked) | Yes |
| C16 | Jobs and projects | `server/fixtures/plan-replies/replies/*.json` (17 files, uncommitted, untracked); `server/fixtures/red-tests/tests/*.json` (6 files, uncommitted, untracked) | Yes |

Notes on attribution:
- `server/scripts/e2e-runner-package.test.ts` is attributed to C9 because decision D-M63zi-1 in `architecture.md` places the FR134 test tooling under `server/scripts/` with the C9 role. The agreed C9 `Location` is `ops/`, which this milestone does not touch.
- The 23 fixture files are recorded planning and red-test model replies. They are read by C16 tests (for example `server/src/jobs/planReplay.test.ts`, `server/src/jobs/redTaskFileImport.test.ts`, `server/src/jobs/gateCorpus.test.ts`, matched by a grep for `plan-replies` and `red-tests/tests`). They are attributed to C16 as test data for C16's planning and red-test code. None is product code.
- No committed file under `server/src/`, `mobile/`, `search/`, `ops/` or `shared/` is in this milestone's change set.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| — | — | None observed | `server/scripts/e2e-runner-package.test.ts` imports only `./e2e-runner` (same component, C9 test tooling) and Node/Bun built-ins (lines 1–6). The fixtures are data files with no import or request out of them. |

Context only (not part of this milestone's change set): `server/src/jobs/*.test.ts` read the fixture folders. That is a read of data files, not a request to another component.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` | Untracked and 0 bytes. The name looks like a typo of the existing `workerTurn.ts`, but an empty file carries no responsibility, so no component can be assigned. |
| `reports/M51 series audit.md` | Written report document. No system responsibility. |
| `reports/Model roles and upgrade options.md` | Written report document. No system responsibility. |
| `reports/linkedin-graphic-src/anim.js` | Graphic source for a social-media asset. No system responsibility. |
| `reports/linkedin-graphic-src/capture.ts` | Graphic source for a social-media asset. No system responsibility. |
| `reports/linkedin-graphic-src/gen4.py` | Graphic source for a social-media asset. No system responsibility. |
| `reports/linkedin-graphic-src/gen5.py` | Graphic source for a social-media asset. No system responsibility. |
| `reports/linkedin-graphic-src/self-fixing-loop.html` | Graphic source for a social-media asset. No system responsibility. |
| `reports/linkedin-self-fixing-loop.gif` | Image asset in `reports/`. No system responsibility. |
| `reports/linkedin-self-fixing-loop.mp4` | Video asset in `reports/`. No system responsibility. |
| `reports/linkedin-self-fixing-loop.png` | Image asset in `reports/`. No system responsibility. |
| `research_notes/Model roles and upgrade options/claude_tier_routing.md` | Research note document. No system responsibility. |
| `research_notes/Model roles and upgrade options/job_model_candidates.md` | Research note document. No system responsibility. |
| `research_notes/Model roles and upgrade options/review_chat_research_models.md` | Research note document. No system responsibility. |
| `research_notes/Model roles and upgrade options/runtime_reliability_levers.md` | Research note document. No system responsibility. |

Timestamps on the untracked fixture and report files were not checked against this milestone's window, so it is not established here which of them were produced during M63zzzzzj.

## Claim vs Observation

- C9 is claimed with the `ops/` location (LaunchAgents, Serve, pf anchor, token). The change set contains nothing under `ops/`. The only C9-attributed file is test tooling under `server/scripts/`, which is attributed to C9 by decision D-M63zi-1 and not by the `Location` line.
- C16 is claimed. The change set contains no C16 product code: the only C16-attributed files are uncommitted test fixtures, and the only file under `server/src/jobs/` in the change set (`orkerTurn.ts`) is empty and unattributed. C16 is not listed in the `## Components` section of `architecture.md` (which stops at C15). It is defined only by decision D-M36-1 and its successors.
- The milestone's committed deliverables (`.harness/evidence/M63zzzzzj/planning-time.md`, `planning-time.py`, `replay-reviews.ts`, `review-models.md`, the 26 raw replies under `.harness/evidence/M63zzzzzj/replies/`) all sit under `.harness/` and were excluded from the change set by rule. They are not counted as components here.
