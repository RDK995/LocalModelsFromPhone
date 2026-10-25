# As Built — M51zzzc

Baseline: 4f5b389544ee17630f552fb412f8f4f9560b8df8
Change source: git diff 4f5b389544ee17630f552fb412f8f4f9560b8df8 HEAD (plus git status --porcelain; untracked non-.harness paths listed under Unmapped Files)

## Diagram

```mermaid
flowchart TD
  C1["C1 — Phone screens"]
  C2["C2 — App server client (context)"]
  C1 -->|"submitNewProject -> client.createProject; ServerError and createAPIClient imports"| C2
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C1 | Phone screens | mobile/src/app/projects.tsx (M); mobile/src/ui/projectsScreen.ts (M); mobile/src/ui/projectNameWarning.test.ts (A); mobile/src/app-routing/projectNameWarning.structure.test.ts (A) | Yes |
| C2 | App server client | none changed in this milestone (context only, crossed by C1) | No (context only; not in the milestone Architecture field) |

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C1 | C2 | Project creation request via APIClient.createProject, and typed error class | mobile/src/ui/projectsScreen.ts line 8 `import type { APIClient } from "@/api/client";`; line 9 `import { describeError, PROJECT_INVALID_NAME_MESSAGE } from "@/api/errorMessages";`; mobile/src/ui/projectNameWarning.test.ts line 2 `import { ServerError } from "@/api/client";` and line 3-7 import from "@/api/errorMessages"; mobile/src/app/projects.tsx `submitNewProject(` call inside handleCreate (existing import of createAPIClient from "@/api/expoFetchClient", pre-existing, unchanged) |

Intra-C1 imports (not edges): mobile/src/app/projects.tsx imports `projectFormMessage` and `validateProjectName` from "@/ui/projectsScreen" (both files are C1).

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| reports/M51 series audit.md | Untracked document outside mobile/ and server/; a report, not system code. Appears in git status --porcelain only. |
| reports/Model roles and upgrade options.md | Untracked document outside mobile/ and server/; a report, not system code. Appears in git status --porcelain only. |
| research_notes/Model roles and upgrade options/ | Untracked directory of research notes; not system code. Appears in git status --porcelain only. |

## Claim vs Observation

No mismatch.

Claimed C1 (Phone screens): observed in the diff (projects.tsx and projectsScreen.ts edits, two new test files under mobile/src/ui and mobile/src/app-routing). C2 is not claimed in the milestone's Architecture field and no C2 file changed; it appears only as the target of an existing import edge. Untracked .harness/evidence/M51zzzc-review.log is excluded as harness record.
