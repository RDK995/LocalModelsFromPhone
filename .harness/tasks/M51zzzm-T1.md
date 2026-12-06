TASK

Tier: Cheap (haiku). Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK — detail: move one existing button in one screen into the FlatList footer and restyle it as a text link, with a new source-structure test as the oracle; behaviour code untouched.

Goal:
On the Jobs screen (mobile/src/app/jobs.tsx) the full-width "Delete all dead jobs" button that today sits inside the FlatList's `ListHeaderComponent` (about lines 213-225: a `TouchableOpacity` with `styles.button`, `backgroundColor: look.buttonPrimary`, `testID="jobs-delete-dead"`, followed by the `testID="jobs-delete-dead-message"` Text) is moved to a NEW `ListFooterComponent` prop on the same `FlatList`, so it appears after the last job row. React Native's FlatList renders `ListFooterComponent` after `ListEmptyComponent` when `data` is empty, so the link also shows in the same place when the filter has no jobs — do NOT guard the footer on `rows.length` or `emptyMessage`.

It becomes a small text link, not a button: no `styles.button`, no `backgroundColor`, no `look.buttonPrimary`/`look.onAccent`. Use a new style entry `link` in the `styles` StyleSheet (e.g. `link: { padding: 16, alignSelf: "center" }`) and a new `linkText` style (e.g. `linkText: { fontSize: 14, textDecorationLine: "underline" }`), text colour `look.accent` (or `look.textSecondary`; pick whichever exists in `look` — `look.accent` is already used for row state labels). Keep `onPress={handleDeleteDead}`, `accessibilityRole="button"` may become `accessibilityRole="link"`, keep `testID="jobs-delete-dead"` and the exact text "Delete all dead jobs". Move the `deleteDeadMessage` Text (`testID="jobs-delete-dead-message"`, `{deleteDeadMessage}`) into the footer right after the link. `handleDeleteDead` and everything it calls are NOT changed.

Relevant Requirements:
- FR98 (.harness/requirements.md ~line 991): "On the Jobs screen the 'Delete all dead jobs' action is no longer a full-width button above the job list; it is a small text link after the last job, reached by scrolling to the end of the list (and shown in the same place when the filter has no jobs). Its behaviour is FR96's unchanged: one confirmation naming the current filter, deletes every dead job shown under that filter (all projects under 'All'), then reports how many, or that there were none. Phone only; no server change."
- M51zzzm-AC1: Mobile tests show "Delete all dead jobs" is no longer a full-width button above the job list but a small text link after the last job, and that the link is present in the same place when the current filter has no jobs.
- M51zzzm-AC2: Mobile tests show the link keeps FR96's behaviour: one confirmation naming the current filter, one request limited to the filter's dead jobs (no project on "All"), then the returned count or the no-dead-jobs wording, and declining the confirmation sends nothing.

Acceptance Criteria:
- mobile/src/app/jobs.tsx: the delete-all TouchableOpacity and its message Text are removed from `ListHeaderComponent` and placed in a `ListFooterComponent={...}` prop of the same `<FlatList`, unconditionally (a `<View>` wrapper is fine). Styled as a link as described above. The filter row, load error, Run queue and queue message stay in the header unchanged. The New job form is untouched (another milestone changes it).
- New test file mobile/src/app-routing/jobsDeleteDeadLink.structure.test.ts (same style as mobile/src/app-routing/jobsDeleteDead.structure.test.ts: read jobs.tsx as text; plus behavioural calls to `@/ui/jobDelete`). Test names start with the criterion id:
  1. `M51zzzm-AC1:` slice the source into the `ListHeaderComponent={` region (from that token to `ListFooterComponent=` or `renderItem=`, whichever ends it) and the `ListFooterComponent={` region (from that token to the next FlatList prop such as `renderItem=` or the FlatList's closing `/>`). Assert `testID="jobs-delete-dead"` and "Delete all dead jobs" are NOT in the header region and ARE in the footer region; `testID="jobs-delete-dead-message"` is in the footer region.
  2. `M51zzzm-AC1:` within the footer region, the link uses no `styles.button` and no `buttonPrimary`/`backgroundColor`, and uses `styles.link`/`styles.linkText`; the StyleSheet defines `linkText` with a `fontSize` smaller than `button`'s text (`buttonText` fontSize 16) — parse the numbers from the source.
  3. `M51zzzm-AC1:` the footer is shown with no jobs: `ListFooterComponent=` appears exactly once, and the text between `ListFooterComponent={` and its first JSX `<` contains no `rows.length`, `emptyMessage`, `&&` or `?` (it is not conditional on there being jobs); `ListEmptyComponent=` is still present.
  4. `M51zzzm-AC2:` the footer's link has `onPress={handleDeleteDead}`, and the source still has exactly one `confirmDeleteDead(` call matching `confirmDeleteDead(askWithAlert(...), clientRef.current, filter)`.
  5. `M51zzzm-AC2:` behavioural, using `confirmDeleteDead`, `deleteDeadPrompt` from `@/ui/jobDelete` with a fake client recording `deleteDeadJobs(project, confirm?)` calls and an asker recording prompts: (a) filter "demo", ask returns true, server returns `{deleted: 2, ids:["a","b"]}` → exactly one prompt equal to `deleteDeadPrompt("demo")` which contains "demo", exactly one request whose first argument is "demo", outcome kind "done" with message "Deleted 2 dead jobs."; (b) filter null ("All"), ask true, server `{deleted:0, ids:[]}` → one request with first argument null, message "There are no dead jobs to delete."; (c) ask returns false → outcome `{kind:"declined"}` and zero requests sent. Read mobile/src/ui/jobDelete.ts and mobile/src/ui/jobDelete.test.ts first for the exact signatures and wording; if wording differs from the strings above, use the real strings from jobDelete.ts and say so.

Relevant Files:
- mobile/src/app/jobs.tsx (FlatList ~170-260, styles ~320-339)
- mobile/src/ui/jobDelete.ts — read only
- mobile/src/ui/jobDelete.test.ts — read only
- mobile/src/app-routing/jobsDeleteDead.structure.test.ts — read only (style; must still pass)
- mobile/src/app-routing/jobsScreens.structure.test.ts, jobsProjectFilter.structure.test.ts, jobsLoadProjects.structure.test.ts, keyboardHandling.test.ts — read only (must still pass)

Files Allowed To Change:
- mobile/src/app/jobs.tsx
- mobile/src/app-routing/jobsDeleteDeadLink.structure.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. Do not introduce dependencies. Do not weaken tests.
- Do NOT edit any existing test file. If an existing test fails after your change, stop and return FAIL naming the test file, the test name, the assertion and why it fails — editing existing tests needs the owner's OK.
- No server/, shared/ or other mobile file change.
- The repo-wide `bun run lint` has ~50 pre-existing errors in old test files; do not fix them. Lint only the two files you touch (command below).
- Never git stash, never commit, never run the whole suite; run only the command below, in the foreground.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun test src/app-routing src/ui/jobDelete.test.ts && bun run typecheck && bunx eslint --max-warnings 0 src/app/jobs.tsx src/app-routing/jobsDeleteDeadLink.structure.test.ts

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
