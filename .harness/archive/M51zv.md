## M51zv — On Projects and Jobs, the create forms stay above the keyboard and Create works on the first tap

Status: DONE

### Outcome

FR86 (owner decision 2026-10-19 during M52's phone session (requirements Decisions, "Fix the keyboard and the top menu before the phone test"), "Fix first, then test", "Both screens (Recommended)", "Fix both (Recommended)", "Inside the phone test (Recommended)", agreed as FR85, FR86, AC61 with AC50 amended in requirements commit 36deed2). Owner report: on Projects, tapping the project name opens the keyboard, which covers the name field, the kit choice, Create and the bottom of the screen. On mobile/src/app/projects.tsx (create-project form) and mobile/src/app/jobs.tsx (new-job form) the form is wrapped in a keyboard-avoiding container following the KeyboardAvoidingView pattern already used by Settings and Setup, so the input, the kit or project choice, Create and any create error stay visible with the keyboard open; their scroll/list containers use keyboardShouldPersistTaps="handled" so a tap on Create or a choice acts first time; the existing lists stay scrollable. Completes AC61 once M51zu is DONE. Proven by the mobile test suite (static route checks as mobile/src/app-routing/keyboardHandling.test.ts); live proof on the iPhone is part of AC50 in M52. Second of two milestones from that decision; signals counted for this part: none (one subsystem C1, about 2-3 files, 2 worker tasks, no live proof); not split.

Owns: FR86. Traces to: FR86, AC61, AC50.

### Architecture

C1

### As-Built

.harness/as-built/M51zv.md - RECORDED: 3 of 3 files attributed, components C1, 2 edges, no claim mismatches

### Acceptance Criteria

- [x] **M51zv-AC1**: Mobile tests show the Projects create-project form and the Jobs new-job form are each wrapped in a keyboard-avoiding container (`KeyboardAvoidingView`, following the Settings/Setup pattern).
- [x] **M51zv-AC2**: Mobile tests show the scroll/list containers on both screens use `keyboardShouldPersistTaps="handled"` and the existing lists on both screens are still scrollable.
- [x] **M51zv-AC3**: Mobile tests show Create still submits on both screens (the existing project-create and job-create tests still pass unchanged in meaning).
- [x] **M51zv-AC4**: The existing mobile tests still pass (`cd mobile && bun test`, exit 0, with the mobile type-check if the project has one), including M51zu's menu tests, so every part of AC61 is green in one run; the diff from Baseline changes no other screen and no server file.

### Baseline

3ff56a3 on m51zv-forms-above-keyboard

### Evidence

- T1 (Projects and Jobs forms inside KeyboardAvoidingView; FlatList keyboardShouldPersistTaps=handled; static tests) - routed Mid (ORDINARY_IMPLEMENTATION: layout change to two React Native screens, static checks do not settle on-device layout), attempt 3, PASS, verifier-confirmed (.harness/evidence/M51zv-T1-verifier.log); packet .harness/tasks/M51zv-T1.md; commit 76e20b8.
- M51zv-AC1: keyboardHandling.test.ts M51zv-AC1 tests (projects.tsx, jobs.tsx): exactly one <KeyboardAvoidingView>...</KeyboardAvoidingView>, useHeaderHeight + keyboardVerticalOffset={headerHeight}, behavior={Platform.OS === "ios" ? "padding" : undefined}; opens before <FlatList and styles.form, closes after the Create testID - verifier .harness/evidence/M51zv-T1-verifier.log; commit 76e20b8
- M51zv-AC2: keyboardHandling.test.ts M51zv-AC2 tests: FlatList opening tag carries keyboardShouldPersistTaps="handled", keyboardDismissMode="on-drag", style={styles.flex} (flex: { flex: 1 }), no scrollEnabled={false}; hasDismissMechanism true - verifier .harness/evidence/M51zv-T1-verifier.log; on-device scrolling is live proof in M52/AC50
- M51zv-AC3: keyboardHandling.test.ts M51zv-AC3 tests (onPress={handleCreate} once, project-create/job-create testID once, submitNewProject(/submitNewJob( called); existing projectsScreen.test.ts and jobsScreens.structure.test.ts unmodified and passing - verifier .harness/evidence/M51zv-T1-verifier.log
- M51zv-AC4: cd mobile && bun test exit 0, 1023 pass / 0 fail across 65 files (baseline 1017/0; includes M51zu headerMenu.test.ts and headerMenuWiring.test.ts); bun run typecheck exit 0; git diff 3ff56a3..76e20b8 outside .harness touches only mobile/src/app/projects.tsx, mobile/src/app/jobs.tsx, mobile/src/app-routing/keyboardHandling.test.ts - .harness/evidence/M51zv-T1-verifier.log

### Validation

- `cd mobile && bun test` - exit 0, 1023 pass / 0 fail across 65 files (.harness/evidence/M51zv-T1-verifier.log)
- `cd mobile && bun run typecheck` - exit 0
- `cd mobile && bunx eslint src/app/projects.tsx src/app/jobs.tsx src/app-routing/keyboardHandling.test.ts --max-warnings 0` - exit 0
- full server bun test - NOT RUN (owner rule 2026-10-18; no server file changed)
- Milestone validation for the reviewer: `cd mobile && bun test && bun run typecheck`

### Review

- Cycle 1: PASS - reviewer tier Mid (sonnet), reason ORDINARY_IMPLEMENTATION (highest routed task T1 sonnet); diff 3ff56a3..d462e69, whole milestone; per-criterion AC1-AC4 PASS; findings 0 BLOCKER / 0 IMPORTANT / 0 OPTIONAL; reviewer re-ran cd mobile && bun test (1023/0) and bun run typecheck (exit 0); no report file.

### Review Cycles

0

### Follow-ups

- Planning note: Planned 2026-10-19 (owner decision 2026-10-19 during M52's phone session (requirements Decisions, "Fix the keyboard and the top menu before the phone test"), "Fix first, then test", "Both screens (Recommended)", "Fix both (Recommended)", "Inside the phone test (Recommended)", agreed as FR85, FR86, AC61 with AC50 amended in requirements commit 36deed2). Size/shape: 4 criteria (run it); shape OK (the mobile app's own test suite over its screens, as earlier phone milestones; live proof on the iPhone in M52). Operational complexity: no signal for this part. Part 2 of a two-way plan split on MULTIPLE_OUTCOMES (8 criteria combined).
- Ordering: inserted after M51zs and before M52 by the owner decision 2026-10-19 during M52's phone session (requirements Decisions, "Fix the keyboard and the top menu before the phone test"), "Fix first, then test", "Both screens (Recommended)", "Fix both (Recommended)", "Inside the phone test (Recommended)", agreed as FR85, FR86, AC61 with AC50 amended in requirements commit 36deed2: M51zu (FR85: the ☰ menu on the conversations list and in chat, AC61 menu half) -> M51zv (FR86: Projects and Jobs forms above the keyboard, AC61 keyboard half and the whole-suite check) -> M52, whose phone session starts only after AC61 passes (amended AC50). Split on MULTIPLE_OUTCOMES (the menu and the keyboard fix are independently demonstrable and reviewable) with 8 criteria combined (8+ splits); no other signal. Each milestone owns its FR and traces AC61 and AC50; live proof on the phone stays with M52 (AC61: "Live proof on the phone is part of AC50, not a separate session").
