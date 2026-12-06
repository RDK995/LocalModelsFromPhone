## M51zu — On the conversations list and in chat, the top links become one ☰ menu that fits the phone screen

Status: DONE

### Outcome

FR85 (owner decision 2026-10-19 during M52's phone session (requirements Decisions, "Fix the keyboard and the top menu before the phone test"), "Fix first, then test", "Both screens (Recommended)", "Fix both (Recommended)", "Inside the phone test (Recommended)", agreed as FR85, FR86, AC61 with AC50 amended in requirements commit 36deed2). Owner report: the top navigation row (Ken Code, Projects, Jobs, Models, Settings) runs off the right edge of the iPhone screen. On mobile/src/app/conversations.tsx and mobile/src/app/chat.tsx the in-screen row of header links is replaced by one ☰ button that stays within the screen width; tapping it opens a drop-down of exactly the destinations that screen offers today (conversations list: Projects and Jobs in coding mode only, as showProjectsEntry, then Models, Settings; chat: Chats, Models, Settings); an item navigates and closes the menu, a tap outside closes it without navigating; the brand header title is unchanged. Proven by the mobile test suite (route files are checked statically and menu logic as a pure module, the existing pattern: src/app/*.tsx cannot be rendered under bun test); live proof on the iPhone is part of AC50 in M52. First of two milestones from that decision, split from the FR85/FR86/AC61 plan on MULTIPLE_OUTCOMES (8 criteria combined); signals counted for this part: none (one subsystem C1, about 3-4 files, 2-3 worker tasks, no live proof); not split further.

Owns: FR85. Traces to: FR85, AC61, AC50.

### Architecture

C1

### As-Built

.harness/as-built/M51zu.md - RECORDED: 9 of 9 files attributed, components C1, 3 edges, no claim mismatches

### Acceptance Criteria

- [x] **M51zu-AC1**: Mobile tests show the conversations list's ☰ menu lists Projects, Jobs, Models and Settings in coding mode (as `showProjectsEntry`) and only Models and Settings otherwise, and the chat screen's menu lists Chats, Models and Settings.
- [x] **M51zu-AC2**: Mobile tests show each menu item navigates to its route and closes the menu, and a tap outside the menu closes it without navigating.
- [x] **M51zu-AC3**: Mobile tests show the old header link row is no longer rendered on the conversations list or the chat screen, one ☰ button is in its place, and the brand header title (logo and mode name) is unchanged; the diff from Baseline changes no other screen and no server file.
- [x] **M51zu-AC4**: The existing mobile tests still pass (`cd mobile && bun test`, exit 0), with the mobile type-check if the project has one.

### Baseline

bbd3e67 on m51zu-top-menu-dropdown

### Evidence

- T1 (pure header menu module headerMenu.ts + headerMenu.test.ts) - Cheap (BOUNDED_LOW_RISK), attempt 1, PASS, verifier-confirmed (.harness/evidence/M51zu-T1-verifier.log); packet .harness/tasks/M51zu-T1.md; commit 82af6ab.
- T2 (HeaderMenu component wired into conversations.tsx and chat.tsx, static wiring tests, two existing wiring tests moved to the new seam) - routed Mid (ORDINARY_IMPLEMENTATION: new component + two screens, .tsx not renderable under bun test). Mid attempt 3 BLOCKED (packet defect: file name HeaderMenu.tsx collided with headerMenu.ts on the case-insensitive macOS file system; full suite 980/3 fail, typecheck exit 2) -> packet amended to HeaderMenuView.tsx (brandLogo.ts/BrandLogoView.tsx pattern) -> Top attempt 4 (escalated), PASS, verifier-confirmed (.harness/evidence/M51zu-T2-verifier.log); packet .harness/tasks/M51zu-T2.md; commit fb646e8.
- M51zu-AC1: headerMenu.test.ts M51zu-AC1 tests assert the exact label/route/testID arrays: conversations+coding Projects /projects, Jobs /jobs, Models /models, Settings /settings (gate via showProjectsEntry, not re-implemented); conversations+chat Models, Settings only; chat (both modes) Chats /conversations, Models, Settings.
- M51zu-AC2: headerMenu.test.ts M51zu-AC2 (selectMenuItem navigates once to each item's route and closes, for every item of every list; dismissMenu closes and never navigates; toggleMenu opens/closes) + headerMenuWiring.test.ts M51zu-AC2 (item onPress -> selectMenuItem(menu, item, route => router.push(...)); backdrop testID header-menu-backdrop onPress -> setMenu(dismissMenu(menu)); Modal transparent visible={menu.open}).
- M51zu-AC3: headerMenuWiring.test.ts M51zu-AC3 (each screen renders exactly one <HeaderMenu screen=... mode={mode} />, no headerLinks/headerLink/settingsButton and no >Projects</>Jobs</>Models</>Settings</>Conversations< text nodes, BrandHeaderTitle line kept; HeaderMenuView.tsx has one header-menu-button and one ☰). Verifier diff check: screen hunks are only the header row, its styles and imports; BrandHeaderTitle.tsx unchanged; no server file or other screen in git diff bbd3e67..fb646e8. Existing wiring tests in projectsScreen.test.ts and jobsScreens.structure.test.ts moved to the menu seam (route, testID and showProjectsEntry gate still asserted); verifier: not weakened.
- M51zu-AC4: `cd mobile && bun test` exit 0, 1017 pass / 0 fail (baseline 995 / 0); `bun run typecheck` exit 0.

### Validation

- `cd mobile && bun test` - exit 0, 1017 pass / 0 fail across 65 files (.harness/evidence/M51zu-T2-verifier.log)
- `cd mobile && bun run typecheck` - exit 0
- `cd mobile && bunx eslint src/ui/headerMenu.ts src/ui/headerMenu.test.ts src/ui/HeaderMenuView.tsx src/ui/headerMenuWiring.test.ts --max-warnings 0` - exit 0 (repo-wide `bun run lint` exits 1 at baseline with 46 pre-existing errors in other files)
- full server bun test - NOT RUN (owner rule 2026-10-18; no server file changed)

### Review

- Cycle 1: PASS - tier Top, reviewer opus (ORDINARY_IMPLEMENTATION; T2 accepted at opus), diff bbd3e67..6e503e0, whole milestone, every criterion graded: AC1-AC4 PASS; 0 BLOCKER, 0 IMPORTANT, 1 OPTIONAL (recorded under Follow-ups). Reviewer re-ran `cd mobile && bun test` 1017/0 exit 0 and `bun run typecheck` exit 0. No report file (PASS); log .harness/evidence/M51zu-review.log.

### Review Cycles

0

### Follow-ups

- Planning note: Planned 2026-10-19 (owner decision 2026-10-19 during M52's phone session (requirements Decisions, "Fix the keyboard and the top menu before the phone test"), "Fix first, then test", "Both screens (Recommended)", "Fix both (Recommended)", "Inside the phone test (Recommended)", agreed as FR85, FR86, AC61 with AC50 amended in requirements commit 36deed2). Size/shape: 4 criteria (run it); shape OK (the mobile app's own test suite over its screens, as earlier phone milestones; live proof on the iPhone in M52). Operational complexity: no signal for this part. Part 1 of a two-way plan split on MULTIPLE_OUTCOMES (8 criteria combined).
- Ordering: inserted after M51zs and before M52 by the owner decision 2026-10-19 during M52's phone session (requirements Decisions, "Fix the keyboard and the top menu before the phone test"), "Fix first, then test", "Both screens (Recommended)", "Fix both (Recommended)", "Inside the phone test (Recommended)", agreed as FR85, FR86, AC61 with AC50 amended in requirements commit 36deed2: M51zu (FR85: the ☰ menu on the conversations list and in chat, AC61 menu half) -> M51zv (FR86: Projects and Jobs forms above the keyboard, AC61 keyboard half and the whole-suite check) -> M52, whose phone session starts only after AC61 passes (amended AC50). Split on MULTIPLE_OUTCOMES (the menu and the keyboard fix are independently demonstrable and reviewable) with 8 criteria combined (8+ splits); no other signal. Each milestone owns its FR and traces AC61 and AC50; live proof on the phone stays with M52 (AC61: "Live proof on the phone is part of AC50, not a separate session").
- Archiving check at M51zu open: milestones.md 1687 lines, but every settled milestone except M51zs (most recently settled, kept) is already a stub with a Detail pointer (126 archive files); nothing further archivable.
- Repo-wide `cd mobile && bun run lint` already fails at baseline bbd3e67 (46 errors, 'Strings must use doublequote', e.g. brandLogo.test.ts, projectsScreen.test.ts); out of M51zu scope.
- Not seen on a device: the drop-down's look and position (useSafeAreaInsets().top + 52 fixed offset) and the ☰ button footprint are proven only statically; live check is part of AC50 in M52.
- Tapping empty space inside the drop-down panel bubbles to the backdrop and closes the menu without navigating (consistent with FR85; noted by the T2 worker).
- Review cycle 1 OPTIONAL (not routed): headerMenu.test.ts 'M51zu-AC2: dismissMenu on an open menu closes it and never navigates' asserts on a navigate mock never passed to dismissMenu, so its 'never navigates' half proves nothing; the real proof is the backdrop onPress check in headerMenuWiring.test.ts.
