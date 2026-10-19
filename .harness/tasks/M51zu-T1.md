TASK

Routing: tier=Cheap, model=haiku, reason_code=BOUNDED_LOW_RISK, detail=small isolated pure module with stated inputs/outputs and stated test assertions

Goal:
Add a pure, bun-testable module `mobile/src/ui/headerMenu.ts` that defines the ☰ header menu's items per screen and its open/close/select logic, with behavioural tests in `mobile/src/ui/headerMenu.test.ts`. No .tsx file and no screen is touched in this task (a later task wires it in).

Relevant Requirements:
FR85 (.harness/requirements.md lines 776-783), AC61 (lines 1175-1183). Milestone M51zu-AC1, M51zu-AC2.

Acceptance Criteria:
- `headerMenuItems(screen: "conversations" | "chat", mode: AppMode): HeaderMenuItem[]` where
  `HeaderMenuItem = { label: string; route: string; testID: string }`, returning exactly, in order:
  - screen "conversations", mode "coding" (i.e. when `showProjectsEntry(mode)` is true — call
    `showProjectsEntry` from `./projectsScreen`, do not re-implement the check):
    Projects `/projects` testID `projects-entry`; Jobs `/jobs` testID `jobs-entry`;
    Models `/models` testID `models-entry`; Settings `/settings` testID `settings-entry`.
  - screen "conversations", any other mode (e.g. "chat"): only Models and Settings (same routes/testIDs).
  - screen "chat" (any mode): Chats `/conversations` testID `chats-entry`; Models `/models`; Settings `/settings`.
- Menu state logic, pure, no React: a `HeaderMenuState = { open: boolean }`, `closedMenu: HeaderMenuState` (open false), and
  - `toggleMenu(state)` -> `{ open: !state.open }` (the ☰ button);
  - `selectMenuItem(state, item, navigate: (route: string) => void)` -> calls `navigate(item.route)` exactly once and returns `{ open: false }`;
  - `dismissMenu(state)` (tap outside the menu) -> returns `{ open: false }` and never navigates (takes no navigate callback).
- Tests in `mobile/src/ui/headerMenu.test.ts` (bun:test, same style as e.g. `src/ui/modelsBack.test.ts`) asserting, with test names prefixed `M51zu-AC1:` / `M51zu-AC2:`:
  - AC1: the exact label/route lists above for conversations+coding, conversations+chat, chat+coding and chat+chat (use `toEqual` on the full arrays of labels and of routes).
  - AC2: for every item of every list, starting from an open menu, `selectMenuItem` calls navigate once with that item's route and returns a closed menu; `dismissMenu` on an open menu returns closed with a navigate spy never called; `toggleMenu(closedMenu)` is open and toggling again closes.
- Red first: write the test, see it fail (module missing), then implement.

Relevant Files:
- mobile/src/ui/projectsScreen.ts (showProjectsEntry, line ~26)
- mobile/src/ui/appMode.ts (re-exports type AppMode from ../store/appMode)
- mobile/src/app/conversations.tsx lines 126-152 and mobile/src/app/chat.tsx lines 375-388 (the current link rows, read-only reference for destinations)
- mobile/src/ui/modelsBack.ts and modelsBack.test.ts (style reference for a pure module + test)

Files Allowed To Change:
- mobile/src/ui/headerMenu.ts (new)
- mobile/src/ui/headerMenu.test.ts (new)

Constraints:
- Follow existing repository patterns (header doc comment naming FR85 / M51zu, as other src/ui modules do).
- Do not change unrelated behaviour. Do not touch any other file.
- Do not introduce dependencies.
- Do not weaken tests.
- Do not run `git stash`, do not commit.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun test src/ui/headerMenu.test.ts && bun test && bun run typecheck && bunx eslint src/ui/headerMenu.ts src/ui/headerMenu.test.ts --max-warnings 0
(Baseline bbd3e67: bun test 995 pass / 0 fail, typecheck exit 0; the repo-wide `bun run lint` already fails with 46 pre-existing errors in other files — leave those alone, only the two new files must lint clean.)

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
