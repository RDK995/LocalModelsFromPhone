TASK M51zzq-T2 — phone note for a locked-check send-back

Tier: Cheap (haiku). Routing: BOUNDED_LOW_RISK — small isolated view-model function with stated input/output, plus one render line, tested.

Goal:
The phone's job screen shows a short note when the job's checks were sent back to be rewritten (FR67 amended 2026-10-23: "The phone shows a short note naming the scenario and why its checks were sent back; the job does not wait for the owner").

Relevant Requirements:
- FR67 amendment "A locked check that keeps failing goes back" (.harness/requirements.md ~lines 647-665); M51zzq-AC3 (phone part).

Acceptance Criteria:
- New exported function in mobile/src/ui/jobsScreen.ts: `lockedCheckSentBackNote(job: JobView): SentBackNoteModel | null`. Returns null when `job.locked_check_send_backs` is absent or empty. Otherwise returns `{ heading: "The checks were sent back to be rewritten:", lines: job.locked_check_send_backs.map((s) => `${s.scenario}: ${s.reason}`) }` (all entries, oldest first).
- The JobView type in the mobile code gains an optional field `locked_check_send_backs?: Array<{ at: string; task: number; scenario: string; reason: string; output: string; worker_reason: string; replaced_files: string[]; discarded_commits: Array<{ sha: string; subject: string }> }>` (find where JobView / the job API type is declared; mirror server/src/jobs/jobStore.ts LockedCheckSendBack — the server field is added by a parallel task with exactly this shape).
- mobile/src/app/job/[id].tsx renders the note the same way it renders `sentBackNote(job)` (heading + lines), whenever it is non-null, regardless of waiting state (no button, no owner action).
- Tests in mobile/src/ui/jobsScreen.test.ts: null when absent, null when empty, heading and lines for one and for two entries. If mobile/src/app-routing/jobsScreens.structure.test.ts asserts the screen's structure for sentBackNote, add the analogous assertion `s.includes("lockedCheckSentBackNote(job)")`.

Relevant Files:
- mobile/src/ui/jobsScreen.ts (sentBackNote at ~line 250-264 is the pattern)
- mobile/src/ui/jobsScreen.test.ts (~lines 340-400)
- mobile/src/app/job/[id].tsx (~line 42, ~159)
- mobile/src/app-routing/jobsScreens.structure.test.ts (~line 109)

Files Allowed To Change:
- mobile/src/ui/jobsScreen.ts
- mobile/src/ui/jobsScreen.test.ts
- mobile/src/app/job/[id].tsx
- mobile/src/app-routing/jobsScreens.structure.test.ts
- the mobile file declaring the JobView type (if not jobsScreen.ts)
- .harness/evidence/M51zzq-T2-worker.log

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour.
- No dependencies. Do not weaken or edit existing assertions.
- Red -> Green -> Refactor. No server changes. Commit nothing.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun test src/ui/jobsScreen.test.ts src/app-routing/jobsScreens.structure.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
