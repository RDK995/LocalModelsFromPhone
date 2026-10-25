TASK

Tier: Mid (sonnet). Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION — detail: move the change box above Approve/Reject and give the Job screen the FR86 keyboard-avoiding layout (it has none today), plus structure tests; ordinary UI change in one screen.

Goal:
On the Job screen's "Check these scenarios" step (mobile/src/app/job/[id].tsx, section starting ~line 464 with `proposal !== null`), the "What should change?" box (`TextInput testID="job-reject-note"`, ~line 500) is placed ABOVE both the Approve button (`testID="job-approve"`, ~line 492) and the Reject button (`testID="job-reject"`, ~line 516). Approve and Reject keep exactly their current `onPress` behaviour. FR86's keyboard rule applies: the screen gets the KeyboardAvoidingView layout used by mobile/src/app/jobs.tsx (lines ~14, 24, 52, 152-160, 292) so that while the box is focused it and the buttons below it stay above the on-screen keyboard and a tap on Approve/Reject with the keyboard open acts on the first tap.

Relevant Requirements:
- FR95 (.harness/requirements.md 965-967): "On the 'Check these scenarios' step of the Job screen, the 'What should change?' box is placed above the Approve and Reject buttons. Behaviour is unchanged; FR86's keyboard rule applies."
- FR86 (.harness/requirements.md 910-916): focused text input moves above the keyboard, following the KeyboardAvoidingView pattern used by Settings/Setup/Projects/Jobs; taps act on the first tap (`keyboardShouldPersistTaps="handled"`); the content stays scrollable.
- M51zzzh-AC1: A mobile test shows that on the scenario step the "What should change?" box comes before both Approve and Reject, inside the screen's keyboard-avoiding layout (FR86).
- M51zzzh-AC2: Mobile tests show Approve and Reject send the same requests as before (Reject with the box's text), and that the sign-off step's layout is unchanged by this milestone.

Acceptance Criteria:
- mobile/src/app/job/[id].tsx:
  - In the `proposal !== null` section, order becomes: heading, proposal lines, objection, sent-back note (all unchanged), then the `TextInput testID="job-reject-note"` (unchanged props), then Approve (`testID="job-approve"`, unchanged onPress `apply(await approve(clientRef.current, job.id))`), then Reject (`testID="job-reject"`, unchanged onPress calling `reject(clientRef.current, job.id, note)`, clearing the note on ok, then `apply(result)`). Approve stays before Reject as today.
  - The screen's main `ScrollView` (~line 303) is wrapped in ONE `KeyboardAvoidingView` (import from "react-native") with `behavior={Platform.OS === "ios" ? "padding" : undefined}`, `keyboardVerticalOffset={headerHeight}` where `const headerHeight = useHeaderHeight();` imported from "expo-router/react-navigation" exactly as jobs.tsx does, and `style={{ flex: 1 }}` (or the jobs.tsx equivalent). The ScrollView gets `keyboardShouldPersistTaps="handled"` and `keyboardDismissMode="on-drag"`. The progress `Modal` (~line 762) stays outside the ScrollView as now; it may sit inside or outside the KeyboardAvoidingView, but must remain rendered and unchanged.
  - Nothing else changes: the sign-off section ("Ready for sign-off", ~line 621 onward), the questions flow, the package section, Cancel, Stop/Resume, the state line and the progress pop-up are byte-for-byte untouched apart from indentation forced by the new wrapper (prefer to avoid re-indenting if prettier/lint allows; if lint requires re-indentation, that is acceptable).
- New test file mobile/src/app-routing/changeBoxPosition.structure.test.ts (style of mobile/src/app-routing/jobsScreens.structure.test.ts and keyboardHandling.test.ts: read the .tsx source as text), test names prefixed with the criterion id:
  1. `M51zzzh-AC1:` within the slice from "Check these scenarios" to the end of that section, the index of `testID="job-reject-note"` is less than the index of `testID="job-approve"` and less than the index of `testID="job-reject"`; the TextInput's placeholder is "What should change?".
  2. `M51zzzh-AC1:` the source has exactly one `<KeyboardAvoidingView` and one `</KeyboardAvoidingView>`; the "Check these scenarios" heading, `testID="job-reject-note"`, `testID="job-approve"` and `testID="job-reject"` all lie between them; it passes `keyboardVerticalOffset={headerHeight}` and uses `useHeaderHeight(`; the ScrollView has `keyboardShouldPersistTaps="handled"`.
  3. `M51zzzh-AC2:` the Approve button's onPress calls `approve(clientRef.current, job.id)` and the Reject button's onPress calls `reject(clientRef.current, job.id, note)`, clears the note only on `result.ok` (`setNote("")`), and the TextInput is bound `value={note}` / `onChangeText={setNote}` — i.e. Reject sends the box's text.
  4. `M51zzzh-AC2:` the sign-off section is unchanged: extract the slice of the source from `Ready for sign-off` up to the next section boundary you choose (e.g. the closing of that `{... && (` block) at HEAD and compare it, after normalising leading whitespace on each line, against the same slice read from `git show <BASELINE>:mobile/src/app/job/[id].tsx` — OR, if invoking git from bun test is not a pattern in this repo, assert the sign-off slice's ordered list of `testID="..."` values and its `onPress` call expressions equal a literal list captured from the baseline file (capture it by reading the file BEFORE you edit it; baseline commit 0112d0b25786926ec5916c1d7af2ec2dfa715f16). State which approach you used.
  5. `M51zzzh-AC2:` behavioural check of the request helpers in mobile/src/ui/jobsScreen.ts (read only, ~lines 309-330): with a fake client recording calls, `approve(fake, "j1")` calls `approveJob("j1")` once, and `reject(fake, "j1", "please add X")` calls the client's reject method with "j1" and "please add X" (use whatever the existing signature is; read it). If an existing test already proves this, still add these as new tests (do not edit the old one).

Relevant Files:
- mobile/src/app/job/[id].tsx (imports 10-72, render 301-765)
- mobile/src/app/jobs.tsx (KeyboardAvoidingView pattern) — read only
- mobile/src/ui/jobsScreen.ts (approve ~309, reject ~314) — read only
- mobile/src/app-routing/jobsScreens.structure.test.ts, keyboardHandling.test.ts, jobQuestionFlow.structure.test.ts, jobProgressPopup.structure.test.ts — read only (style, and they must still pass)

Files Allowed To Change:
- mobile/src/app/job/[id].tsx
- mobile/src/app-routing/changeBoxPosition.structure.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. Do not introduce dependencies. Do not weaken tests.
- Do NOT edit any existing test file. If an existing test fails or seems to need a change, stop and return FAIL naming the test, the assertion and why — editing existing tests needs the owner's OK.
- No server, shared, or other mobile file change.
- The repo-wide `bun run lint` has ~50 pre-existing errors in old test files; do not fix them. Lint only the two files you touch (command below).
- Never git stash, never commit, never run a whole suite; run only the command below, in the foreground.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun test src/app-routing/changeBoxPosition.structure.test.ts src/app-routing/jobsScreens.structure.test.ts src/app-routing/keyboardHandling.test.ts src/app-routing/jobQuestionFlow.structure.test.ts src/app-routing/jobProgressPopup.structure.test.ts src/ui/screenLook.test.ts && bun run typecheck && bunx eslint --max-warnings 0 "src/app/job/[id].tsx" src/app-routing/changeBoxPosition.structure.test.ts

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
