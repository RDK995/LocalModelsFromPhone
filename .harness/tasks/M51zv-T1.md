TASK

Routing: tier=Mid, model=sonnet, reason_code=ORDINARY_IMPLEMENTATION, detail=layout change to two React Native screens; .tsx cannot be rendered under bun test, so the static source checks settle the wiring but not the on-device layout (live proof is M52/AC50) - being subtly wrong (e.g. a FlatList that no longer flexes and stops scrolling) is not caught by a command

Goal:
On the Projects screen (mobile/src/app/projects.tsx) and the Jobs screen (mobile/src/app/jobs.tsx), wrap the screen body - the list AND the create form below it - in a `KeyboardAvoidingView` following the existing Settings/Setup pattern, so the create form rises above the on-screen keyboard; give each screen's FlatList `keyboardShouldPersistTaps="handled"` so a tap on Create or a choice acts on the first tap while the keyboard is open; keep both lists scrollable. Add static source-text tests proving it.

Relevant Requirements:
FR86 (.harness/requirements.md lines 784-790), AC61 keyboard half (lines 1175-1181). Milestone M51zv-AC1, M51zv-AC2, M51zv-AC3, M51zv-AC4.

Acceptance Criteria:
1. Pattern to follow, verbatim from mobile/src/app/setup.tsx / settings.tsx:
   - `import { useHeaderHeight } from "expo-router/react-navigation";` and `const headerHeight = useHeaderHeight();` (hook called unconditionally at the top of the component, before any early return, to respect the rules of hooks)
   - `KeyboardAvoidingView` and `Platform` imported from "react-native"
   - `<KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={headerHeight}>` with a style entry `flex: { flex: 1 }`.
2. projects.tsx: in the main (coding-mode) return, inside the existing `<SafeAreaView style={[styles.container, ...]}>`, a single `KeyboardAvoidingView` (as above) contains both the loading/FlatList block and the `<View style={[styles.form, ...]}>` create form (TextInput `project-name-input`, the LANGUAGE_CHOICES choices, `project-create-error`, the `project-create` Create button). The FlatList gets `keyboardShouldPersistTaps="handled"` and `keyboardDismissMode="on-drag"`, and must still take the remaining height and scroll: give it `style={styles.flex}` (or equivalent flex: 1) so it fills the space above the form inside the KeyboardAvoidingView. The ActivityIndicator branch must also leave the form at the bottom (e.g. wrap the loading/list area in `<View style={styles.flex}>` if needed). The "Projects are in Ken Code." early return is unchanged. handleCreate, its `onPress={handleCreate}`, `disabled={isCreating}`, testIDs and all text stay exactly as they are.
3. jobs.tsx: same treatment in the main (coding-mode) return: one `KeyboardAvoidingView` inside the SafeAreaView containing both the FlatList (with its ListHeaderComponent Run queue etc. unchanged) and the `<View style={[styles.form, ...]}>` New job form (project choices `job-project-*`, `job-request-input`, `job-create-error`, `job-create`). FlatList gets `keyboardShouldPersistTaps="handled"`, `keyboardDismissMode="on-drag"` and `style={styles.flex}`. The "Jobs are in Ken Code." early return, handleCreate, the job-row press to `/job/${item.id}`, the poller and every testID/text stay unchanged.
4. Do NOT wrap the form in a TouchableWithoutFeedback/Keyboard.dismiss (that would compete with the choice and Create taps); `keyboardDismissMode="on-drag"` on the list is the dismiss mechanism.
5. Tests: add a NEW `describe("M51zv: Projects and Jobs create forms stay above the keyboard (FR86)", ...)` block at the end of mobile/src/app-routing/keyboardHandling.test.ts (do not change the existing describe or the helper; reuse `readScreen` and `hasDismissMechanism`). Strip comments before matching (e.g. `source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "")`) so a comment cannot satisfy a check. Test names prefixed `M51zv-AC1:` / `M51zv-AC2:` / `M51zv-AC3:`. For EACH of projects.tsx and jobs.tsx:
   - AC1: contains `<KeyboardAvoidingView` exactly once and `</KeyboardAvoidingView>` exactly once; contains `useHeaderHeight` and `keyboardVerticalOffset={headerHeight}`; contains `behavior={Platform.OS === "ios" ? "padding" : undefined}`; the index of `<KeyboardAvoidingView` is before the index of `<FlatList` and before the index of `styles.form`, and the index of `</KeyboardAvoidingView>` is after the index of the Create button's testID (`testID="project-create"` / `testID="job-create"`) - i.e. the form and the Create button are inside the container.
   - AC2: contains `keyboardShouldPersistTaps="handled"`; the `<FlatList ... >` opening tag text (from `<FlatList` up to the next `renderItem=` or the end of the tag) contains `keyboardShouldPersistTaps="handled"`; `hasDismissMechanism(source)` is true; the FlatList is not given `scrollEnabled={false}`; the FlatList carries a flex style (`style={styles.flex}`) and the styles contain `flex: { flex: 1 }`.
   - AC3: the Create button still wires the submit: contains `onPress={handleCreate}` exactly once, `testID="project-create"` / `testID="job-create"` exactly once, and the screen still calls `submitNewProject(` / `submitNewJob(` inside handleCreate (source contains the call).
6. Red first: write the new describe, run it and see the M51zv tests fail against the current screens, then change the screens.

Relevant Files:
- mobile/src/app/projects.tsx (main return lines 92-188, styles 191-205)
- mobile/src/app/jobs.tsx (main return ~118-219, styles ~222-236)
- mobile/src/app/setup.tsx lines 14-30, 55-65, 109 and mobile/src/app/settings.tsx lines 75-90, 175 (the pattern; read-only)
- mobile/src/app-routing/keyboardHandling.test.ts (add the new describe)
- mobile/src/ui/projectsScreen.test.ts, mobile/src/app-routing/jobsScreens.structure.test.ts, mobile/src/ui/screenLook.test.ts (existing tests that read projects.tsx / jobs.tsx - must keep passing unmodified)

Files Allowed To Change:
- mobile/src/app/projects.tsx
- mobile/src/app/jobs.tsx
- mobile/src/app-routing/keyboardHandling.test.ts (adding the new describe only)

Constraints:
- Follow existing repository patterns (update each screen's header doc comment to mention FR86 / M51zv in one line).
- Do not change unrelated behaviour; no other screen, no server file, no file under mobile/src/ui/.
- Do not introduce dependencies.
- Do not weaken tests; do not edit any existing test.
- Colours stay from `look` (no colour literals; screenLook.test.ts checks this).
- Do not run `git stash`, do not commit.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun test src/app-routing/keyboardHandling.test.ts src/ui/projectsScreen.test.ts src/app-routing/jobsScreens.structure.test.ts src/ui/screenLook.test.ts src/ui/look.test.ts src/ui/headerMenu.test.ts src/ui/headerMenuWiring.test.ts && bun test && bun run typecheck && bunx eslint src/app/projects.tsx src/app/jobs.tsx src/app-routing/keyboardHandling.test.ts --max-warnings 0
(Mobile suite only - never run the server suite. Baseline 3ff56a3: mobile `bun test` 1017 pass / 0 fail, typecheck exit 0. Repo-wide `bun run lint` has pre-existing errors in other files - leave them. If eslint reports errors in these three files, fix every one on a line you changed and list any on lines you did not change (pre-existing) in Unresolved Issues.)

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
