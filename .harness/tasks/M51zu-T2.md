TASK

Routing: tier=Mid, model=sonnet, reason_code=ORDINARY_IMPLEMENTATION, detail=new React Native component plus wiring into two screens; .tsx cannot be rendered under bun test so correctness is only partly settled by tests (static checks), and two existing wiring tests must be moved to the new seam without weakening them

Goal:
Replace the in-screen row of header links on the conversations list (mobile/src/app/conversations.tsx) and the chat screen (mobile/src/app/chat.tsx) with one ☰ button that opens a drop-down menu, built on the pure module mobile/src/ui/headerMenu.ts (already committed by task T1: `headerMenuItems(screen, mode)`, `closedMenu`, `toggleMenu`, `selectMenuItem`, `dismissMenu`, types `HeaderMenuItem`, `HeaderMenuState` — read it, do not change its behaviour). Add static wiring tests proving it.

Relevant Requirements:
FR85 (.harness/requirements.md lines 776-783), AC61 (lines 1175-1183). Milestone M51zu-AC2, M51zu-AC3, M51zu-AC4.

Acceptance Criteria:
1. New component `mobile/src/ui/HeaderMenuView.tsx`, exporting `HeaderMenu({ screen, mode }: { screen: "conversations" | "chat"; mode: AppMode })`:
   - holds `HeaderMenuState` in `useState(closedMenu)`; gets the router with `useRouter()` from expo-router;
   - renders exactly one ☰ button: a `TouchableOpacity` with `testID="header-menu-button"`, `accessibilityLabel="Menu"`, whose text is the single character `☰`, `onPress` = `toggleMenu`; small fixed footprint (no flex growth) so it always stays within the screen width;
   - when open, renders a react-native `Modal` (`transparent`, `visible={menu.open}`, `onRequestClose` = dismiss) containing a full-screen `Pressable` backdrop with `testID="header-menu-backdrop"` whose `onPress` calls `dismissMenu` (closes, never navigates), and a drop-down panel anchored top-right below the header (absolute position under the safe area, e.g. using `useSafeAreaInsets` only if react-native-safe-area-context is already a dependency, otherwise a fixed top offset) listing `headerMenuItems(screen, mode)` in order, each a `TouchableOpacity` with `testID={item.testID}` and the item's label, `onPress` = `selectMenuItem(menu, item, (route) => router.push(route as never))` (or whatever cast the existing code base uses for dynamic routes so `tsc --noEmit` passes), with the returned state set;
   - takes every colour and the font from `useLook()` (look.surface / look.border / look.accent / look.text / look.fontFamily etc.); no colour literals (the look tests in src/ui/screenLook.test.ts and src/ui/look.test.ts must keep passing).
2. `conversations.tsx`: the `<View style={styles.headerLinks}>...</View>` block (lines ~128-151, the Projects/Jobs/Models/Settings links) is replaced by `<HeaderMenu screen="conversations" mode={mode} />`; the `headerLinks` and `headerLink` styles are removed if now unused; the `<BrandHeaderTitle screen="conversations" mode={mode} />` line and the header View stay exactly as they are; any import that becomes unused (e.g. `showProjectsEntry`) is removed. Nothing else in the file changes.
3. `chat.tsx`: the `<View style={styles.headerLinks}>...</View>` block (lines ~377-387, Conversations/Models/Settings links) is replaced by `<HeaderMenu screen="chat" mode={mode} />`; the `headerLinks` and `settingsButton` style entries (layout at ~652-660 and the look-bound entry at ~823) are removed only if nothing else uses them; `<BrandHeaderTitle screen="chat" mode={mode} />` unchanged; the other `router.push("/models")` calls at ~557/569 stay. Nothing else in the file changes.
4. New test file `mobile/src/ui/headerMenuWiring.test.ts` (bun:test, source-text checks with comments stripped, same approach as src/ui/modelsScreenBack.test.ts / src/ui/projectsScreen.test.ts "structure" tests; .tsx is not bun-importable), test names prefixed `M51zu-AC2:` / `M51zu-AC3:`:
   - AC3: conversations.tsx and chat.tsx each contain exactly one `<HeaderMenu ` with the right `screen="..."` and `mode={mode}`; neither contains `headerLinks`, `styles.headerLink`, `settingsButton`, nor any of the text nodes `>Projects<`, `>Jobs<`, `>Models<`, `>Settings<`, `>Conversations<`; each still contains its `<BrandHeaderTitle screen="..." mode={mode} />`.
   - AC3: HeaderMenuView.tsx has exactly one `testID="header-menu-button"` and exactly one `☰`, and contains `headerMenuItems(screen, mode)`.
   - AC2: HeaderMenuView.tsx wires `selectMenuItem(` to the item press with `router.push`, wires `dismissMenu(` to the `header-menu-backdrop` press, wires `toggleMenu(` to the ☰ button, renders `testID={item.testID}`, and passes `visible={menu.open}` (or the equivalent state name) to the Modal.
   - Add `"ui/HeaderMenuView.tsx"` to the `LOOK_FILES` list in src/ui/screenLook.test.ts (adding coverage only).
5. Two existing wiring tests assert the old row and will fail; move them to the new seam WITHOUT weakening them (each replacement must check at least the same facts — the route, the testID, and that it is gated on showProjectsEntry(mode) — now where they live):
   - src/ui/projectsScreen.test.ts lines ~165-170 ("conversations.tsx pushes /projects behind showProjectsEntry(mode)"): keep the `it`, change its assertions to: conversations.tsx contains `<HeaderMenu screen="conversations" mode={mode}`; ui/headerMenu.ts contains `showProjectsEntry(mode)`; `headerMenuItems("conversations", "coding")` contains `{ label: "Projects", route: "/projects", testID: "projects-entry" }` and `headerMenuItems("conversations", "chat")` has no item with route `/projects`; HeaderMenuView.tsx contains `router.push`. You may rename it to "conversations.tsx offers /projects through the ☰ menu behind showProjectsEntry(mode)".
   - src/app-routing/jobsScreens.structure.test.ts lines ~180-185 (same for /jobs, testID jobs-entry): same treatment.
   Do not change any other existing test.
6. Red first: write headerMenuWiring.test.ts and the updated assertions, see them fail, then implement.

Relevant Files:
- mobile/src/ui/headerMenu.ts, mobile/src/ui/headerMenu.test.ts (T1, read-only)
- mobile/src/app/conversations.tsx (header at 125-152, styles ~216-240)
- mobile/src/app/chat.tsx (header at 375-388, styles ~640-660 and ~815-835)
- mobile/src/ui/BrandHeaderTitle.tsx (read-only; must not change)
- mobile/src/ui/useLook.tsx, mobile/src/ui/look.ts (Look tokens)
- mobile/src/ui/projectsScreen.test.ts, mobile/src/app-routing/jobsScreens.structure.test.ts, mobile/src/ui/screenLook.test.ts, mobile/src/ui/look.test.ts, mobile/src/ui/brandLogo.test.ts (lines 146-147 check the BrandHeaderTitle lines)
- mobile/package.json (dependencies — do not add any)

Files Allowed To Change:
- mobile/src/ui/HeaderMenuView.tsx (new)
- mobile/src/ui/headerMenuWiring.test.ts (new)
- mobile/src/app/conversations.tsx
- mobile/src/app/chat.tsx
- mobile/src/ui/projectsScreen.test.ts (only the one `it` named above)
- mobile/src/app-routing/jobsScreens.structure.test.ts (only the one `it` named above)
- mobile/src/ui/screenLook.test.ts (only adding "ui/HeaderMenuView.tsx" to LOOK_FILES)

Constraints:
- Follow existing repository patterns (header doc comment naming FR85 / M51zu).
- Do not change unrelated behaviour; no other screen, no server file, no headerMenu.ts behaviour change.
- Do not introduce dependencies.
- Do not weaken tests.
- Do not run `git stash`, do not commit.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun test src/ui/headerMenuWiring.test.ts src/ui/headerMenu.test.ts src/ui/projectsScreen.test.ts src/app-routing/jobsScreens.structure.test.ts src/ui/screenLook.test.ts src/ui/look.test.ts src/ui/brandLogo.test.ts && bun test && bun run typecheck && bunx eslint src/ui/HeaderMenuView.tsx src/ui/headerMenuWiring.test.ts --max-warnings 0
(Baseline bbd3e67: bun test 995 pass / 0 fail, typecheck exit 0; repo-wide `bun run lint` already fails with 46 pre-existing errors in other files, including single quotes in projectsScreen.test.ts — leave those alone; only the two new files must lint clean.)

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues

Packet amendment (after attempt 3): the component file is `mobile/src/ui/HeaderMenuView.tsx` (exporting the component `HeaderMenu`), following the existing brandLogo.ts / BrandLogoView.tsx pair. The original name `HeaderMenu.tsx` collided with `headerMenu.ts` on the case-insensitive macOS file system (bun resolved `./headerMenu` to the .tsx). Imports in the screens are `import { HeaderMenu } from "@/ui/HeaderMenuView";` and the JSX stays `<HeaderMenu screen="..." mode={mode} />`. Files Allowed To Change additionally covers deleting `mobile/src/ui/HeaderMenu.tsx` (the colliding file left by attempt 3). After the change, `git status` must show no file named HeaderMenu.tsx.

Previous Attempt(s):
- Attempt 3 (Mid, sonnet): implemented everything in the packet, red seen first, but under the original file name `mobile/src/ui/HeaderMenu.tsx`. Result BLOCKED: on macOS `./headerMenu` and `@/ui/HeaderMenu` resolve to the same file, so headerMenu.test.ts, projectsScreen.test.ts, jobsScreens.structure.test.ts and headerMenuWiring.test.ts failed to load (react-native imported under bun: "Unexpected typeof"), full suite 980 pass / 3 fail / 3 errors, typecheck exit 2 ("Module '@/ui/HeaderMenu' has no exported member 'HeaderMenu'" in chat.tsx and conversations.tsx). The cause was the packet's file name, not the implementation. Its uncommitted work is still in the working tree (HeaderMenu.tsx, headerMenuWiring.test.ts, edits to conversations.tsx, chat.tsx, projectsScreen.test.ts, jobsScreens.structure.test.ts, screenLook.test.ts): start from the current repository state, review it against the packet rather than trusting it, move the component to HeaderMenuView.tsx, update every reference (screens' imports, LOOK_FILES entry, the "ui/HeaderMenu.tsx" reads in the test files), and re-run the full Tests line including eslint on HeaderMenuView.tsx (attempt 3 never linted the component).

Escalated: tier (attempt 4, Top/opus; routed Mid; ladder rung after attempt 3 BLOCKED)
