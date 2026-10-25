# As Built — M51zzzh

Baseline: 0112d0b25786926ec5916c1d7af2ec2dfa715f16
Change source: git diff 0112d0b25786926ec5916c1d7af2ec2dfa715f16 HEAD (branch m51zzzh-change-box-above-approve)

Uncommitted state at record time (`git status --porcelain`, excluding `.harness/`): untracked `reports/M51 series audit.md`, `reports/Model roles and upgrade options.md`, `research_notes/Model roles and upgrade options/`. None is under `mobile/` or `server/`; not counted as milestone change set.

## Diagram

```mermaid
flowchart TD
  C1["C1 — Phone screens"]
  C2["C2 — App server client (context)"]
  C1 -->|"createAPIClient() import; approve/reject calls via clientRef"| C2
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C1 | Phone screens | `mobile/src/app/job/[id].tsx` (modified); `mobile/src/app-routing/changeBoxPosition.structure.test.ts` (added) | Claimed by milestone (Architecture field: C1) |

C2 is pre-existing context only (not changed by this milestone; crossed by the edited screen).

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C1 | C2 | Job screen creates the API client and calls `approve`/`reject` through it | `mobile/src/app/job/[id].tsx` line 29: `import { createAPIClient } from "@/api/expoFetchClient";`; line 92: `const clientRef = useRef(createAPIClient());`; line 524: `onPress={async () => apply(await approve(clientRef.current, job.id))}` |

Edge is pre-existing in the edited file; this milestone did not add or change the import.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| (none) | — |

## Claim vs Observation

- Path note (not a component mismatch): the architecture's C1 Location is `mobile/app/` and `mobile/src/ui/`. The changed screen is at `mobile/src/app/job/[id].tsx`, under `mobile/src/app/`, not `mobile/app/`. Attributed to C1 on responsibility (the Job screen).
- Milestone change set contains no new component and no edge to a component other than C2.
