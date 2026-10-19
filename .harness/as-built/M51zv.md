# As Built — M51zv

Baseline: 3ff56a3dea84bb245fb34a9ddb505337e150e5b4
Change source: git diff 3ff56a3 HEAD (branch m51zv-forms-above-keyboard, HEAD d462e69; `git status --porcelain` empty; `.harness/` excluded)

## Diagram

```mermaid
flowchart TD
  C1["C1 — Phone screens"]
  C2["C2 — App server client (context, not changed)"]
  C3["C3 — Phone storage (context, not changed)"]
  C1 -->|"createAPIClient() from mobile/src/api/expoFetchClient.ts"| C2
  C1 -->|"getToken() from mobile/src/api/secureStoreToken.ts"| C3
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C1 | Phone screens | `mobile/src/app/jobs.tsx`, `mobile/src/app/projects.tsx`, `mobile/src/app-routing/keyboardHandling.test.ts` | Yes |

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C1 | C2 | Typed API client construction for the job and project list/create calls | `mobile/src/app/jobs.tsx:27` (`import { createAPIClient } from "@/api/expoFetchClient"`), `:44` (`useRef(createAPIClient())`); `mobile/src/app/projects.tsx:26`, `:40`. Present at baseline 3ff56a3 as well; not added by M51zv. |
| C1 | C3 | Bearer token read before API calls | `mobile/src/app/jobs.tsx:26` (`import { getToken } from "@/api/secureStoreToken"`), `:62` (`await getToken()`); `mobile/src/app/projects.tsx:25`, `:52`, `:75`. Present at baseline as well; not added by M51zv. `secureStoreToken.ts` sits under `mobile/src/api/` (C2's Location); it is drawn as C3 because it reads the token from secure storage, which the Data table assigns to C3. |

Intra-C1 imports (`@/ui/jobsScreen`, `@/ui/projectsScreen`, `@/ui/useAppMode`, `@/ui/useLook`) are not drawn as edges. `@shared/api` (type import in `jobs.tsx:23`) is a shared types folder, not a component, and is not drawn.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| (none) | All three changed files attributed. |

## Claim vs Observation

- Claimed `C1` and observed `C1`: the diff contains C1 files. No claimed component is missing from the diff.
- No component was observed in the diff that was not claimed.
- Factual notes (not graded):
  - C1's Location in `architecture.md` is `mobile/app/` (expo-router routes). The changed route files are at `mobile/src/app/`; `mobile/app/` does not exist in the repository.
  - C1's Responsibility text lists the model, chat, web-search and settings screens and does not name the Jobs or Projects screens. D-M49-1 in `architecture.md` assigns the phone job screens to C1/C2; the Projects screen is not named there.
  - Server-side Jobs and Projects is C16 per D-M36-1 (a Deviations entry, not an entry in `## Components`). No server file is in this milestone's change set.
  - The change set is layout-only in the files touched: it adds `KeyboardAvoidingView` wrapping (`jobs.tsx` and `projects.tsx`), a `useHeaderHeight` import from `expo-router/react-navigation`, and a static source-text test (`keyboardHandling.test.ts`, tests `M51zv-AC1` to `AC3`). No new network route or new component boundary appears in the diff.
