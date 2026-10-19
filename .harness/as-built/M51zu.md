# As Built — M51zu

Baseline: bbd3e67b954e77eda0de077a32b98bea7ec90a16
Change source: git diff bbd3e67 HEAD (branch m51zu-top-menu-dropdown). `git status --porcelain` shows only `?? .harness/evidence/M51zu-review.log`, which is under `.harness/` and excluded.

## Diagram

```mermaid
flowchart TD
  C1["C1 — Phone screens"]
  C2["C2 — App server client (context)"]
  C3["C3 — Phone storage (context)"]
  C1 -->|"chat.tsx and conversations.tsx import @/api/* (pre-existing, file touched)"| C2
  C1 -->|"conversations.tsx imports conversationStore (pre-existing, file touched)"| C3
  C1 -->|"projectsScreen.test.ts imports @/api/client and @/api/projectMessages"| C2
```

Within C1 the menu is wired as: `headerMenu.ts` (pure logic) <- `HeaderMenuView.tsx` (`HeaderMenu` component) <- `chat.tsx` and `conversations.tsx`. These are intra-component imports and are not drawn as boundary edges.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C1 | Phone screens | mobile/src/app/chat.tsx (M), mobile/src/app/conversations.tsx (M), mobile/src/ui/HeaderMenuView.tsx (A), mobile/src/ui/headerMenu.ts (A), mobile/src/ui/headerMenu.test.ts (A), mobile/src/ui/headerMenuWiring.test.ts (A), mobile/src/app-routing/jobsScreens.structure.test.ts (M), mobile/src/ui/projectsScreen.test.ts (M), mobile/src/ui/screenLook.test.ts (M) | Yes (Architecture field: C1) |

No NEW-* component was observed. The ☰ header menu (FR85) is a screen-level UI concern. It is attributed to C1 because C1's Location covers `mobile/src/ui/` and `mobile/app/` (the routes live under `mobile/src/app/` in the repository). C1's written Responsibility sentence does not list a header menu, so this attribution rests on the Location line, not on the Responsibility text.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C1 | C2 | Screen code calls the app server client (pre-existing import in a touched file) | mobile/src/app/chat.tsx:48 `import { getToken } from "@/api/secureStoreToken";`, :49 `import { createAPIClient } from "@/api/expoFetchClient";`, :51-52 `@/chat/conversationSession`, `@/api/errorMessages`. Context only: not introduced by this milestone. |
| C1 | C3 | Screen code reads and writes the conversation store (pre-existing import in a touched file) | mobile/src/app/conversations.tsx:25 `import { createConversationStore } from "@/store/conversationStore";`, :26 `import { asyncStoragePort } from "@/store/asyncStorage";`. Context only. |
| C1 | C2 | Test file imports the app server client modules | mobile/src/ui/projectsScreen.test.ts:11 `import { ServerError, UnreachableError } from "@/api/client";`, :19 `import { projectRefusalMessage } from "@/api/projectMessages";` |

Milestone-introduced cross-component edges: none. The new menu code imports only C1 modules: `headerMenu.ts` imports `./appMode` and `./projectsScreen` (mobile/src/ui/headerMenu.ts:9-10); `HeaderMenuView.tsx` imports `./headerMenu`, `./appMode`, `./useLook`, and `expo-router`/`react-native` (third-party, not a component).

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| (none) | All 9 changed files are attributed to C1. |

## Claim vs Observation

No mismatch.

Observation for the reviewer, not graded: C1's written Responsibility sentence does not name a header menu; the menu is observed under C1 by Location only (see Components Observed).
