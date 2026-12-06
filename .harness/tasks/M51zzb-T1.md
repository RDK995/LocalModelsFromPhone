TASK — M51zzb T1: the phone job screen shows the sent-back note with the re-offered proposal

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail: one optional field added to a shared type, one small model function mirroring reviewObjection, one render block mirroring the objection block, tests mirroring the M51p objection tests.

Goal:
When the open proposal on a job (the one the owner is asked to approve) carries the server's `sent_back` note, the phone job screen shows a short heading saying the checks were sent back, with one line per scenario naming it and what happened, together with the re-offered proposal and above Approve / Reject. Nothing extra is shown for a proposal without the note. Approve, Reject and the reject note are unchanged.

The server already sends this (M51zza): each element of `job.proposals` in the job API view may carry
`sent_back?: { reasons: Array<{ scenario: string; sign: "new_passed" | "keeps_working_failed"; reason: string }>; output: string }`
(see server/src/jobs/jobStore.ts `MislabelSendBack`, ~:104-111; `reason` is already a plain sentence naming the scenario and what happened; `output` is the trimmed red-gate output, up to 4000 chars — do NOT show `output` on the phone).

Relevant Requirements:
FR67 (amended 2026-10-20): "...goes to the owner, shown with a short note that the checks were sent back and why; the owner approves or rejects as usual."

Acceptance Criteria:
- M51zzb-AC1: Mobile unit tests in mobile/src/ui/jobsScreen.test.ts show that an open proposal carrying the sent-back note yields a heading saying the checks were sent back and one line per scenario naming it and what happened, that a proposal without the note yields none (null), and that the existing review-objection model is unchanged. These tests fail on the code before your change (record the red run).
- M51zzb-AC2: mobile/src/app/job/[id].tsx renders the sent-back note with the re-offered proposal, inside the approval section ("Check these scenarios"), above the Approve control (testID="job-approve"), in a View with testID="job-sent-back-note"; Approve, Reject and the reject note are unchanged. Shown by route checks added to mobile/src/app-routing/jobsScreens.structure.test.ts in the style of the existing "M51p-AC2" test there (~:101-106). The mobile test suite and mobile typecheck pass.

Design (follow exactly):
1. shared/api.ts, interface JobProposalView (~:205-215): add, after review_objection,
   `/** FR67 (amended 2026-10-20): present on a proposal offered again after the approved checks were sent back for mislabelled scenarios; shown with the proposal. */`
   `sent_back?: { reasons: Array<{ scenario: string; sign: "new_passed" | "keeps_working_failed"; reason: string }>; output: string };`
2. mobile/src/ui/jobsScreen.ts, next to reviewObjection (~:237-249): add
   `export interface SentBackNoteModel { heading: string; lines: string[] }` and
   `export function sentBackNote(job: JobView): SentBackNoteModel | null` that reads `openProposal(job)?.sent_back?.reasons`; null when absent (or empty array); otherwise `{ heading: "The checks were sent back and proposed again:", lines: reasons.map((r) => \`${r.scenario}: ${r.reason}\`) }`. Do not change reviewObjection or pendingProposal.
3. mobile/src/app/job/[id].tsx: compute `const sentBack = sentBackNote(job)` where `objection = reviewObjection(job)` is computed, and inside the `proposal !== null` section, after the objection block (~:332) and before the Approve TouchableOpacity, render
   `{sentBack !== null && (<View testID="job-sent-back-note"><Text style={[styles.heading, font, { color: look.danger }]}>{sentBack.heading}</Text>{sentBack.lines.map((line, i) => (<Text key={i} style={[styles.line, font, { color: look.text }]}>{line}</Text>))}</View>)}`
   (same styles as the objection block). Import sentBackNote alongside reviewObjection.
4. Tests:
   - jobsScreen.test.ts: a job at waiting_for "approval" whose open proposal has sent_back with two reasons -> heading as above and two lines `"<scenario>: <reason>"` in order; same job without sent_back -> null; a job whose only proposal with sent_back is already decided (decision not null) -> null; a job with both review_objection and sent_back -> reviewObjection(job) returns exactly what it returns today (heading "The reviewer still objects:" and its lines). Reuse the existing fixtures/helpers in that file.
   - jobsScreens.structure.test.ts: a test "M51zzb-AC2: renders the sent-back note with the proposal above the approve control" asserting, on the slice from "Check these scenarios" to `testID="job-approve"`, that it includes `testID="job-sent-back-note"`, `sentBack.heading` and `sentBack.lines.map`, and that the file includes `sentBackNote(job)`. Do not edit any existing test.

Relevant Files:
- shared/api.ts
- mobile/src/ui/jobsScreen.ts
- mobile/src/ui/jobsScreen.test.ts
- mobile/src/app/job/[id].tsx
- mobile/src/app-routing/jobsScreens.structure.test.ts
- server/src/jobs/jobStore.ts (read only, for the shape)

Files Allowed To Change:
- shared/api.ts
- mobile/src/ui/jobsScreen.ts
- mobile/src/ui/jobsScreen.test.ts
- mobile/src/app/job/[id].tsx
- mobile/src/app-routing/jobsScreens.structure.test.ts

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. Do not introduce dependencies. Do not weaken tests; do not edit existing tests.
- Red -> Green: write the new tests first and run them to see them fail (record the command and failure), then implement.
- Commands run in the FOREGROUND, wrapped `perl -e 'alarm shift; exec @ARGV' <secs> ...` (`timeout` is not installed). Never background, never poll.
- Do not run the server suite. No live action. Do not commit; no git stash; do not edit .harness/.
- Run the mobile lint and prettier check on the changed files if quick (`bunx eslint <files>`, `bunx prettier --check <files>` from mobile/) and fix only your own lines.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && perl -e 'alarm shift; exec @ARGV' 300 bun test src/ui/jobsScreen.test.ts src/app-routing/jobsScreens.structure.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && perl -e 'alarm shift; exec @ARGV' 580 bun test
cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && perl -e 'alarm shift; exec @ARGV' 300 bun run typecheck
cd /Users/ryankenny/Projects/CodingHarnessv2/server && perl -e 'alarm shift; exec @ARGV' 300 bun run typecheck   (shared/api.ts is shared)

Return:
- Summary
- Files changed
- Tests run (each command, pass/fail counts, exit status)
- Test result
- Red evidence (command and failure seen before the implementation)
- Unresolved issues
