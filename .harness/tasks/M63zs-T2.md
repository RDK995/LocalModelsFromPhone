TASK M63zs-T2 — Loop driver core: FR137's steps in order, stops, retry once, round log calls

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail: a pure state machine over injected step functions; fully unit-testable with fakes.

Goal:
`server/scripts/e2e-driver-core.ts`: a pure, injectable loop that runs FR137's steps in order (run a feature -> on pass the next feature; on fail diagnose -> plan the fix -> build -> review -> restart the test server with move-aside -> re-run), stops at every FR137 stop and at a step that fails to finish twice in a row, and at every stop or the end condition calls the alert with a plain-words text and ends the round log. No process spawning, no file IO of its own: everything goes through the injected deps.

Relevant Requirements:
.harness/requirements.md FR137 with its amendments (lines 1572-1609), FR138 (1610-1619), FR141 (1668-1698), AC139 (2764-2774). The hand-driven routine this automates: .harness/e2e/routine.md (Counters, (1)-(5), End condition, Stop).

Interface (other tasks build against this exactly; keep the names):

```ts
export type StepName = "run" | "diagnose" | "plan-fix" | "build" | "review" | "restart";
export interface StepResult { finished: boolean; reason?: string }          // finished=false: crash, no result, or time limit
export interface RunResult extends StepResult { result?: "pass" | "fail"; runId?: string; runnerReason?: string; codeCommit?: string; realServerBusy?: boolean }
export interface DiagnoseResult extends StepResult { fixProposed?: boolean; realServerBusy?: boolean; diagnosisPath?: string }
export interface PlanFixResult extends StepResult { milestone?: string }
export interface MilestoneResult extends StepResult { status?: string }       // milestone Status after the session: TODO|IN_PROGRESS|REVIEW|DONE|BLOCKED
export interface RestartResult extends StepResult { movedLine?: string }
export interface DriverSteps {
  run(feature: string): Promise<RunResult>;
  diagnose(runId: string): Promise<DiagnoseResult>;
  planFix(runId: string, round: number): Promise<PlanFixResult>;
  build(milestone: string): Promise<MilestoneResult>;   // one fresh session per call
  review(milestone: string): Promise<MilestoneResult>;  // one fresh session per call
  restart(feature: string, moveAside: boolean): Promise<RestartResult>;
  branchCheck(): Promise<{ ok: boolean; reason?: string }>; // refuses main; called before every step
}
export interface RoundLogSink {
  addRun(entry: { round: number; feature: string; runId?: string; codeCommit?: string; result?: "pass"|"fail"; runnerReason?: string }): Promise<void>;
  set(runId: string, fields: { diagnosis?: string; milestone?: string }): Promise<void>;
  step(runId: string | null, step: StepName, attempt: number, outcome: string): Promise<void>; // one line per step attempt
  end(reason: string): Promise<void>;                     // "Loop ended: <reason>, <date>"
}
export type StopKind = "end-condition" | "round-limit" | "no-fix" | "real-server-busy" | "milestone-blocked" | "failed-twice" | "on-main" | "stop-requested" | "session-limit";
export interface DriverStart { at: "run"; feature?: string } | { at: "build"; milestone: string; feature: string }
export interface DriverDeps {
  steps: DriverSteps; roundLog: RoundLogSink; alert(text: string): Promise<void>;
  features: string[]; round?: number; maxRounds?: number /*5*/; maxSessionsPerMilestone?: number /*8*/;
  start?: DriverStart; stopRequested(): boolean; log(line: string): void; now?(): Date;
}
export interface DriverOutcome { kind: StopKind; reason: string; alertText: string; round: number; streak: number }
export async function runLoop(deps: DriverDeps): Promise<DriverOutcome>;
export function alertText(kind: StopKind, detail: { feature?: string; round?: number; step?: StepName; reason?: string; milestone?: string }): string;
```

Acceptance Criteria:
- Order: `run(feature)`; on pass: streak+1, next feature in file order wrapping round; end condition when streak equals features.length (all passed one after another; a new fix resets streak to 0). On fail: streak=0, then `diagnose`; `fixProposed === false` -> stop "no-fix"; `realServerBusy` -> stop "real-server-busy"; round >= maxRounds -> stop "round-limit" (checked after the diagnosis, before planFix); else `planFix(runId, round+1)` -> `build(milestone)` repeated (each call a new session) until status is REVIEW, DONE or BLOCKED -> `review(milestone)` repeated until DONE or BLOCKED; BLOCKED at any point -> stop "milestone-blocked"; more than maxSessionsPerMilestone build+review calls for one milestone -> stop "session-limit"; then round+1, `restart(feature, true)` (move-aside of the failed feature), then `run` of the same feature, and carry on in turn from it.
- `start: {at:"build", milestone, feature}` begins at the build step for an already-planned milestone, then review, restart with move-aside for `feature`, then runs `feature` (this is how the first real job, M63zr, is started). `round` is the round count before that build; after its review DONE it becomes round+1.
- Retry: a step result with finished=false is retried once (a new call); two consecutive finished=false for the same step -> stop "failed-twice" with the step name and last reason. A successful step resets the count. A build/review call that finishes but leaves the status unchanged is a finished step (another session is started), bounded by maxSessionsPerMilestone.
- `branchCheck()` before every step; not ok -> stop "on-main" (no step started).
- `stopRequested()` checked before every step and before any retry: true -> stop "stop-requested".
- Round log: `addRun` after every run (with all known fields), `set(runId,{diagnosis})` after diagnose, `set(runId,{milestone})` after planFix, `step(...)` for every step attempt with its outcome, `end(reason)` exactly once at any stop or the end condition.
- `alert(text)` called exactly once at any stop or the end condition, with `alertText(kind, detail)`. Alert texts are plain words for the owner (see /Users/ryankenny/.claude/CLAUDE.md "Ask questions like I'm 10"): what happened and what the owner is asked to decide, if anything; no file paths, ids or acronyms except a milestone id may be omitted; under 400 characters each. The end-condition text says all three tests passed in a row and asks for the OK to restart the real server for the final phone run. The stop-requested text says the loop was stopped as asked and work so far is kept.
- Nothing else is alerted (other notes go to the round log / log only).
- Unit tests `server/scripts/e2e-driver-core.test.ts` (red first), with fake steps recording call order, covering: pass -> next feature; the full fail chain order (run, diagnose, plan-fix, build..., review..., restart(moveAside=true), run same feature); end condition after three passes in a row with one alert; each StopKind above; retry once then failed-twice; stopRequested between steps; start at build; alert called exactly once per outcome; round log end called once.

Relevant Files:
- .harness/e2e/routine.md (the routine being automated)
- server/scripts/e2e-round-log.ts, server/scripts/e2e-dry-run.ts (style)

Files Allowed To Change:
- server/scripts/e2e-driver-core.ts (new)
- server/scripts/e2e-driver-core.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests. Red, green, refactor.
- No IO in the core (no fs, no child_process, no fetch). Never push; never `git stash`. Do not commit.
- The project's PreToolUse hook rejects Bash commands containing the words `while` or `until`; this applies to your shell commands, not to TypeScript source.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-driver-core.test.ts

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
