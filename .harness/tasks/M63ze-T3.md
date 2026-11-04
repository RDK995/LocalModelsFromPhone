TASK — M63ze T3: the phone's check approval shows the send-back note (mobile + shared type)

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "one view-model function, one rendered block, one shared optional field; tests stated".

Goal:
On a job's check approval ("Check these scenarios", mobile/src/app/job/[id].tsx), when the open proposal carries the Mac's FR131 send-back note, show it above the rewritten checks; when it does not, the screen is unchanged.

Relevant Requirements:
- .harness/requirements.md lines 1496-1511 (FR131): "...shown to the owner with a short plain-words note that the checks were sent back because tests could not be written for them, and why".

Acceptance Criteria:
- M63ze-AC4: Mobile tests show a job's check approval ("Check these scenarios") shows the send-back note above the rewritten checks when the Mac sends one, and is unchanged when it does not (FR131).

What the Mac sends (decided, server task T1 writes it): on a proposal, the optional field
`untestable_note?: { note: string; reasons: string[] }` — `note` is "These checks were sent back and rewritten because tests could not be written for them."; `reasons` are lines like "attempt 1: red gate failed - ...".

Design:
1. shared/api.ts `JobProposalView` (~line 268-280): add `untestable_note?: { note: string; reasons: string[] };` with an FR131 doc comment like the neighbouring `sent_back` one.
2. mobile/src/ui/jobsScreen.ts: add `export function untestableNote(job: JobView): SentBackNoteModel | null` next to `sentBackNote` (~line 293): from `openProposal(job)?.untestable_note`; null when absent; else `{ heading: note, lines: reasons }` (heading is the note text as sent; the lines are the reasons). Pure.
3. mobile/src/app/job/[id].tsx: in the approval block (heading "Check these scenarios" ~line 545), render it with testID "job-untestable-note", using the same markup and styles as the existing `job-sent-back-note` block (~lines 583-591), placed ABOVE the rendered scenarios/checks of the proposal (before the check list, not after Approve). Compute it next to `const sentBack = sentBackNote(job);` (~line 267).
Unchanged when absent: no other change to that screen.

Relevant Files:
- shared/api.ts
- mobile/src/ui/jobsScreen.ts, mobile/src/ui/jobsScreen.test.ts (existing tests for sentBackNote ~lines 366-432 show the style)
- mobile/src/app/job/[id].tsx
- mobile/src/app-routing/jobsScreens.structure.test.ts (existing structure tests that slice the source from "Check these scenarios" ~lines 96-109 — copy their technique for a source-order test)

Files Allowed To Change:
- shared/api.ts
- mobile/src/ui/jobsScreen.ts
- mobile/src/app/job/[id].tsx
- mobile/src/ui/jobsScreen.test.ts (ADD tests only; do not edit existing tests)
- mobile/src/app-routing/untestableNote.structure.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. Do not introduce dependencies. Do not weaken or edit existing tests (adding new tests is fine). If an existing test fails because of your change, stop and report it.
- Red, green, refactor: write the tests first and see them fail.
- Focused tests only; never run the full mobile suite. Foreground only.
- Do not touch server/, reports/ or research_notes/. No git commits, no git stash.

New tests ("M63ze-AC4:" prefix):
- jobsScreen.test.ts: untestableNote returns heading = the note and lines = the reasons for an open proposal carrying `untestable_note`; returns null for an open proposal without it; returns null when there is no open proposal.
- untestableNote.structure.test.ts: in mobile/src/app/job/[id].tsx, inside the "Check these scenarios" approval block, the `job-untestable-note` block exists, is rendered conditionally on the untestableNote result being non-null, and appears in the source before the proposal's checks are rendered and before `testID="job-approve"`.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun run typecheck && bun test src/ui/jobsScreen.test.ts src/app-routing/untestableNote.structure.test.ts src/app-routing/jobsScreens.structure.test.ts src/app-routing/jobCheckLayout.structure.test.ts src/app-routing/changeBoxPosition.structure.test.ts

Return:
- Summary
- Files changed
- Tests run (exact command) and test result (pass/fail counts)
- Unresolved issues
