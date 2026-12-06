# As Built — M63zzzzzzo

Baseline: 97abbfbeb7c55cdf3e692b6140072583589a88af
Change source: git diff 97abbfbe HEAD (committed range, 4 files, excluding `.harness/`), plus `git status --porcelain` (uncommitted work, 111 untracked entries outside `.harness/`, no modified tracked files)

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (server/src/jobs/)"]
```

No boundary crossing to another component was observed in this milestone's change set. The milestone's code runs inside C16 only (see Edges below).

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (server/src/jobs/, plus the check-menu step file under server/check-menu/typescript/) | `server/src/jobs/checkMenu.ts` (modified), `server/src/jobs/checkMenuAbsentAttr.test.ts` (added), `server/src/jobs/checkMenuAbsentAttrProposal.test.ts` (added), `server/check-menu/typescript/ken-menu.steps.ts` (modified) | Yes (Architecture field: C16) |

Basis for attribution:
- `checkMenu.ts` is in `server/src/jobs/`, the location D-M36-1 gives C16 (`.harness/architecture.md` line 668).
- `ken-menu.steps.ts` has no Location line in the architecture. It is attributed to C16 by responsibility: the header of `checkMenu.ts` (line 4) says the file is the TypeScript check-menu step definitions copied into a job's working copy as `MENU_STEP_FILE`. Its path (`server/check-menu/`) is not named in any architecture Location line; this is noted, not corrected.
- The two new test files import only `./checkMenu`, `./createProject` (and `./packageInstall`/`./scenarios` through `checkMenu.ts`), all in `server/src/jobs/`.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| — | — | No edge between two components observed | Every committed file is C16. |

Internal imports within C16, recorded for completeness, not drawn:

| From | To | Evidence |
| --- | --- | --- |
| `server/src/jobs/checkMenu.ts` | `server/src/jobs/packageInstall.ts` | `import { NPM_NAME } from "./packageInstall";` (line 11) |
| `server/src/jobs/checkMenu.ts` | `server/src/jobs/scenarios.ts` | `import { checkProposal, ... } from "./scenarios";` (line 12) |
| `server/src/jobs/checkMenuAbsentAttr.test.ts` | `server/src/jobs/checkMenu.ts`, `server/src/jobs/createProject.ts` | `import ... from "./checkMenu";`, `import { createProject } from "./createProject";` (lines 5–6) |
| `server/src/jobs/checkMenuAbsentAttrProposal.test.ts` | `server/src/jobs/checkMenu.ts` | `import { ABSENT_ATTR_PHRASE, TYPESCRIPT_MENU, checkMenuProposal } from "./checkMenu";` (line 2) |
| `server/src/jobs/checkMenu.ts` | `server/check-menu/typescript/ken-menu.steps.ts` (file read, same component) | `readFileSync(source, "utf8")` in `menuStepFileContent` (line 479); header line 4 names the path |

File writes that leave the repository (not components, not drawn): `checkMenu.ts` writes `MENU_STEP_FILE` (`features/steps/ken-menu.steps.ts`, line 456) into a job's working copy. The absence-step test (`checkMenuAbsentAttr.test.ts`, line 52) symlinks `react` and `react-dom` from the repository's `node_modules` into a temporary fixture folder.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` | Untracked, 0 bytes. The name does not match any agreed responsibility; there is no content to attribute. |
| `server/scripts/e2e-runner-package.test.ts` | Untracked, not in the committed range. Its header cites M63zx / FR144. By path it is test tooling under `server/scripts/` (D-M63zi-1 places such tooling in C9), but it is not part of this milestone's commits, so it is not attributed here. |
| `server/fixtures/plan-replies/replies/` (58 files, untracked) | Replay fixtures dated 2026-11-11 to 2026-11-17. File names do not say which run produced them, so they cannot be tied to this milestone's change set. Not in the committed range. |
| `server/fixtures/red-tests/tests/` (37 files, untracked) | Same as above: red-test fixtures dated 2026-11-11 to 2026-11-17, not tied to this milestone by name, not in the committed range. |
| `reports/M51 series audit.md`, `reports/Model roles and upgrade options.md`, `reports/linkedin-graphic-src/`, `reports/linkedin-self-fixing-loop.gif`, `reports/linkedin-self-fixing-loop.mp4`, `reports/linkedin-self-fixing-loop.png`, `research_notes/Model roles and upgrade options/` (7 entries, 14 files) | Untracked documents and media; no agreed component's responsibility covers them. |

## Claim vs Observation

- `Claimed Components: C16`. Observed: C16, in the four committed files. Claimed and observed agree.
- C16 is not in the `## Components` section of `architecture.md` (that section ends at C15). The id is defined by decision records (D-M36-1, line 668, and later D-M53-1 through D-M63zi-1). The claim matches a component as defined by those records, not by the Components section.
- `server/check-menu/typescript/ken-menu.steps.ts` sits at a path no architecture Location line names. It is attributed to C16 by responsibility (see Components Observed).
- Milestone text, M63zzzzzzo-AC3 (`milestones.md` line 4372), says this run's plan-replay and red-test fixtures are committed. At HEAD there are 95 untracked fixture files under `server/fixtures/plan-replies/` and `server/fixtures/red-tests/`. They are not in the committed range, and file names do not say which of them belong to this run.
- No component was observed in the diff that is not C16. No unplanned (`NEW-`) component was observed.
