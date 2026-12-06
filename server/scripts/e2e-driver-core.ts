/**
 * Loop driver core (FR137, FR141): a pure, injectable state machine that runs the fix loop's steps in order.
 * Run a feature; on pass go to the next feature; on fail diagnose, plan the fix, build, review, restart the test server
 * with move-aside, and re-run. It stops at every FR137 stop and at a step that fails to finish twice in a row.
 * At every stop or at the end condition it ends the round log once and sends one alert. No IO of its own:
 * everything goes through the injected deps.
 */

export type StepName = "replay" | "run" | "diagnose" | "plan-fix" | "build" | "review" | "restart";
export interface StepResult {
  finished: boolean;
  reason?: string;
  /** Set when the session said Claude is not signed in or the plan's usage limit is reached: the loop stops at once, no second try. */
  hardStop?: { kind: "signed-out" | "out-of-usage" | "harness-missing"; resetAt?: string };
}
export interface RunResult extends StepResult {
  /** True when the run was a resume from a saved checkpoint (FR198) and not a fresh run. */
  resumed?: boolean;
  result?: "pass" | "fail";
  runId?: string;
  runnerReason?: string;
  codeCommit?: string;
  realServerBusy?: boolean;
  /** Number of stand-in (helped) answers in the run (FR225); a run with any is never a pass. */
  helped?: number;
}
export interface ReplayRefusal {
  gate: string;
  step: string;
  reason: string;
}
export interface ReplayStepResult extends StepResult {
  result?: "pass" | "refused";
  /** The replay's own evidence folder id, e.g. "replay-<id>". */
  runId?: string;
  refusals?: ReplayRefusal[];
  /** The replay's one-line verdict. */
  reason?: string;
  durationMs?: number;
  codeCommit?: string;
}
export interface DiagnoseResult extends StepResult {
  /** Kind of fix the diagnosis proposes (FR150); "none" exactly when fixProposed is false. */
  fixKind?: "code" | "prompt" | "both" | "none";
  fixProposed?: boolean;
  realServerBusy?: boolean;
  diagnosisPath?: string;
  /** The stage of the run where the fault lives, from diagnosis.json; null when missing or invalid (FR198 (5)). */
  faultStage?: string | null;
  /** Plain sentences for the owner's phone: what went wrong and the likely cause (FR142). */
  update?: string;
}
export interface PlanFixResult extends StepResult {
  milestone?: string;
  /** Set (with finished true) when the fix cannot be planned because it would need an existing test's checks changed. */
  stop?: string;
  /** Plain sentences for the owner's phone: what will change and what it should solve (FR142). */
  update?: string;
}
export interface MilestoneResult extends StepResult {
  status?: string;
}
export interface RestartResult extends StepResult {
  movedLine?: string;
}
export interface DriverSteps {
  /** `opts.resumeFrom` (a run id) asks the step to resume that run from its checkpoint instead of a fresh run. */
  run(feature: string, opts?: { resumeFrom: string }): Promise<RunResult>;
  /** Optional (FR244): replays the feature's saved good answers before every run step; a refusal means no run. Absent: no replay. */
  replay?(feature: string): Promise<ReplayStepResult>;
  /** `opts.helped` (FR225): the run had that many helped answers; the diagnosis covers every trap in it. */
  diagnose(runId: string, opts?: { helped?: number; replay?: { refusals: ReplayRefusal[]; reason: string } }): Promise<DiagnoseResult>;
  /** `opts.helped` (FR225): the diagnosis covers several traps; all its proposed fixes are planned as this one round. */
  planFix(runId: string, round: number, opts?: { helped?: number }): Promise<PlanFixResult>;
  build(milestone: string): Promise<MilestoneResult>;
  review(milestone: string): Promise<MilestoneResult>;
  /** `runId` (when given) is the run whose state is being moved aside (FR198 (1)). */
  restart(feature: string, moveAside: boolean, runId?: string): Promise<RestartResult>;
  /** Optional (FR198 (5)): decides whether the run just fixed can resume, and records it in that run's fix-plan.json. Absent: never resume. */
  decideResume?(input: { runId: string; milestone: string; feature: string; faultStage: string | null }): Promise<{ resume_ok: boolean; reason: string }>;
  /** Optional (FR198 (6)): the replay tests; ok false stops the loop before a resumed run. Absent: the gate passes. */
  replayGate?(): Promise<{ ok: boolean; reason?: string }>;
  branchCheck(): Promise<{ ok: boolean; reason?: string }>;
}
export type UpdateKind = "problem" | "fix";
export interface RoundLogSink {
  addRun(entry: {
    round: number;
    feature: string;
    runId?: string;
    codeCommit?: string;
    result?: "pass" | "fail";
    runnerReason?: string;
    /** Stand-in (helped) answers in the run (FR225); written as "fail (helped N)". */
    helped?: number;
    /** A pass that came from a resumed run: recorded as "passed from checkpoint" (FR198 (6)). */
    fromCheckpoint?: boolean;
    /** A re-check run (FR226): a feature that had passed, run fresh after the 5th built fix since the last re-check. */
    recheck?: boolean;
  }): Promise<void>;
  /** One replay result (FR244), pass or refused. */
  addReplay?(entry: {
    round: number;
    feature: string;
    runId?: string;
    codeCommit?: string;
    result: "pass" | "refused";
    refusals: ReplayRefusal[];
    reason?: string;
    durationMs?: number;
    recheck?: boolean;
  }): Promise<void>;
  set(runId: string, fields: { diagnosis?: string; milestone?: string }): Promise<void>;
  /** Notes one information-only phone update and whether it was sent (FR142). */
  note?(runId: string, kind: UpdateKind, outcome: string): Promise<void>;
  step(runId: string | null, step: StepName, attempt: number, outcome: string): Promise<void>;
  end(reason: string): Promise<void>;
}
export type StopKind =
  | "end-condition"
  | "round-limit"
  | "no-fix"
  | "real-server-busy"
  | "milestone-blocked"
  | "failed-twice"
  | "on-main"
  | "stop-requested"
  | "session-limit"
  | "fix-needs-test-change"
  | "signed-out"
  | "out-of-usage"
  | "harness-missing"
  | "replay-failed"
  | "code-changed";
/** A build start may name the failed run its milestone fixes (`resumeRun`, with that run's diagnosed fault stage): after the build the
 * loop makes the same resume decision as after a fix it planned itself (FR198 (5)); without it the first run is fresh. */
export type DriverStart =
  | { at: "run"; feature?: string; resumeFrom?: string }
  | { at: "build"; milestone: string; feature: string; resumeRun?: { runId: string; faultStage: string | null } };
export interface DriverDeps {
  steps: DriverSteps;
  roundLog: RoundLogSink;
  alert(text: string): Promise<void>;
  /** Sends one information-only phone update (FR142). Optional: when absent nothing is sent or noted. */
  update?(text: string): Promise<{ ok: boolean; detail: string }>;
  features: string[];
  round?: number;
  maxRounds?: number;
  maxSessionsPerMilestone?: number;
  start?: DriverStart;
  stopRequested(): boolean;
  log(line: string): void;
  now?(): Date;
  /** FR226: features that passed (fresh, unhelped) at least once before this loop started, from the round log. */
  passedBefore?: string[];
  /** FR226: loop fixes built since the last re-check, carried over from an earlier driver run (default 0). */
  fixesSinceRecheck?: number;
  /** FR226: a re-check runs when this many fixes have been built since the last one (default 5). */
  recheckEvery?: number;
  /** FR226: called with the new fix count every time it changes (so the driver can persist it). */
  onFixCount?(count: number): void | Promise<void>;
  /** FR230 (1): true when the driver's own code changed since it started; checked before each run step (never sends an alert). */
  codeChanged?: () => boolean;
}
export interface DriverOutcome {
  kind: StopKind;
  reason: string;
  alertText: string;
  round: number;
  streak: number;
  /** Only for "code-changed": where a fresh copy of the driver carries on. */
  feature?: string;
  resumeFrom?: string;
}

interface AlertDetail {
  feature?: string;
  round?: number;
  step?: StepName;
  reason?: string;
  milestone?: string;
  /** Build/review sessions used on one milestone. */
  sessions?: number;
  /** When the Claude plan's usage comes back, as the session gave it. */
  resetAt?: string;
}

const STEP_WORDS: Record<StepName, string> = {
  replay: "replaying the saved good answers",
  run: "running the test",
  diagnose: "working out what went wrong",
  "plan-fix": "planning the fix",
  build: "building the fix",
  review: "checking the fix",
  restart: "restarting the test server",
};

const MAX_FEATURE_CHARS = 100;
const MAX_REASON_CHARS = 200;
const MAX_UPDATE_CHARS = 600;

/** Cuts text longer than max to max characters, ending with "..." so the alert stays short. */
function clip(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max - 3).trimEnd()}...`;
}

/** Plain words for the owner: what happened and what, if anything, is asked of them. */
export function alertText(kind: StopKind, detail: AlertDetail): string {
  const feature = detail.feature ? ` on the "${clip(detail.feature, MAX_FEATURE_CHARS)}" test` : "";
  const why = detail.reason ? ` Last note: ${clip(detail.reason, MAX_REASON_CHARS)}.` : "";
  switch (kind) {
    case "end-condition":
      return "Good news: all three tests passed in a row, one after another. The loop is done. Can I have your OK to restart the real server so you can do the final run on your phone?";
    case "round-limit":
      return `The loop fixed things ${detail.round ?? "several"} times and a test still fails${feature}. I stopped so we do not go around forever. Do you want me to keep trying, or look at it together?`;
    case "no-fix":
      return `A test failed${feature}, but I could not find a fix that I can safely make myself. I stopped. Can you tell me how you want to handle it?`;
    case "real-server-busy":
      return `A test failed${feature}, but the run stalled because your real server was busy at the time. I stopped. When should I re-run it?`;
    case "milestone-blocked":
      return `The fix I was building got stuck and cannot go on without a decision from you. I stopped and kept the work so far.${why} What would you like me to do?`;
    case "failed-twice":
      return `One step failed to finish twice in a row (${STEP_WORDS[detail.step ?? "run"]}). I stopped rather than try a third time.${why} Do you want me to try again?`;
    case "on-main":
      return "The loop found itself on the main branch, which it must never change. I stopped before doing anything. Please put it back on its own branch and tell me to start again.";
    case "stop-requested":
      return "I stopped the loop as you asked. All the work so far is kept. Tell me when you want it to carry on.";
    case "session-limit":
      return `The fix took more working sessions than I allow (${detail.sessions ?? "too many"} working sessions) and is still not finished. I stopped and kept the work. Should I give it more time or change the plan?`;
    case "fix-needs-test-change":
      return `The fix would need an existing test's checks changed, so I stopped.${why} Should I be allowed to change what that test checks?`;
    case "signed-out":
      return `The loop stopped because Claude on the Mac is not signed in.${why} Please sign in to Claude again, then tell the driver to start again.`;
    case "replay-failed":
      return "Stopped: the saved plan or red-test replays fail on the new code, so the resumed run would not be trusted.";
    case "code-changed":
      return "The loop stopped because its own code changed; a fresh copy carries on from the same place. No action needed.";
    case "harness-missing":
      return "The test loop stopped because Claude could not find the harness it needs to build and review. Nothing was built. Can you check the harness folder and start the loop again?";
    case "out-of-usage":
      return `The loop stopped because the Claude plan is out of usage. It will not restart by itself.${detail.resetAt ? ` It resets ${clip(detail.resetAt, MAX_REASON_CHARS)}.` : ""} Tell me when you want it to carry on.`;
  }
}

class StopSignal {
  constructor(
    readonly kind: StopKind,
    readonly reason: string,
    readonly detail: AlertDetail = {},
  ) {}
}

export async function runLoop(deps: DriverDeps): Promise<DriverOutcome> {
  const { steps, roundLog, features } = deps;
  const maxRounds = deps.maxRounds ?? 5;
  const maxSessions = deps.maxSessionsPerMilestone ?? 8;
  let round = deps.round ?? 0;
  let streak = 0;
  let lastPassCommit: string | undefined;
  let currentFeature = "";
  let currentRunId: string | null = null;
  /** The failed run to resume from after its fix is built (FR198 (5)); undefined: the next run is fresh. */
  let resumeFrom: string | undefined;
  /** After a resumed pass the next run must be a fresh full run on a clean test server (FR198 (6)). */
  let forceFresh: { runId: string } | undefined;
  /** FR226: loop fixes built since the last re-check, and the features that have passed fresh at least once. */
  const recheckEvery = deps.recheckEvery ?? 5;
  let fixes = deps.fixesSinceRecheck ?? 0;
  const passed = new Set<string>((deps.passedBefore ?? []).filter((f) => features.includes(f)));
  /** Features still to re-check, fresh, before the loop goes on. */
  let recheckQueue: string[] = [];

  /** One step with the checks before every attempt and one retry of an unfinished attempt. */
  async function attempt<T extends StepResult>(name: StepName, fn: () => Promise<T>): Promise<T> {
    let last = "";
    for (let n = 1; n <= 2; n++) {
      if (deps.stopRequested()) throw new StopSignal("stop-requested", "stop requested", { step: name });
      const branch = await steps.branchCheck();
      if (!branch.ok) throw new StopSignal("on-main", branch.reason ?? "not on the loop's branch", { step: name });
      const res = await fn();
      await roundLog.step(currentRunId, name, n, res.finished ? "finished" : `not finished: ${res.reason ?? "no reason"}`);
      if (res.hardStop) {
        const { kind, resetAt } = res.hardStop;
        throw new StopSignal(kind, `${name} session: ${kind === "signed-out" ? "Claude is not signed in" : kind === "harness-missing" ? "the harness was not found" : "Claude plan out of usage"}`, { step: name, resetAt });
      }
      if (res.finished) return res;
      // a stop command kills the running step, which then looks unfinished: that is a stop, not a failure
      if (deps.stopRequested()) throw new StopSignal("stop-requested", "stop requested", { step: name });
      last = res.reason ?? "no reason";
      deps.log(`${name} attempt ${n} did not finish: ${last}`);
    }
    throw new StopSignal("failed-twice", `${name} did not finish twice in a row: ${last}`, { step: name, reason: last });
  }

  /** One information-only phone update (FR142): never throws, never stops or pauses the loop, not a step attempt. */
  async function sendUpdate(kind: UpdateKind, runId: string, text: string): Promise<void> {
    if (!deps.update) return;
    let outcome: string;
    try {
      const res = await deps.update(text);
      outcome = res.ok ? `sent: ${text}` : `not sent: ${res.detail}`;
    } catch (e) {
      outcome = `not sent: ${e instanceof Error ? e.message : String(e)}`;
    }
    if (outcome.startsWith("not sent")) deps.log(`${kind} update ${outcome}`);
    try {
      await roundLog.note?.(runId, kind, outcome);
    } catch (e) {
      deps.log(`round log note failed: ${String(e)}`);
    }
  }

  /** build then review until the milestone is DONE; each call is a fresh session. */
  async function buildAndReview(milestone: string): Promise<void> {
    let status = "TODO";
    let sessions = 0;
    for (;;) {
      if (status === "BLOCKED") throw new StopSignal("milestone-blocked", `milestone ${milestone} is blocked`, { milestone });
      if (status === "DONE") return;
      if (sessions >= maxSessions) {
        throw new StopSignal("session-limit", `milestone ${milestone} used ${sessions} sessions without finishing`, {
          milestone,
          sessions,
        });
      }
      sessions++;
      const res =
        status === "REVIEW"
          ? await attempt("review", () => steps.review(milestone))
          : await attempt("build", () => steps.build(milestone));
      if (res.status) status = res.status;
    }
  }

  /** After a fix is built: resume the failed run from its checkpoint when the decision allows it (FR198 (5)), else restart fresh. */
  async function resumeOrRestart(runId: string, milestone: string, feature: string, faultStage: string | null): Promise<void> {
    const decision = steps.decideResume ? await steps.decideResume({ runId, milestone, feature, faultStage }) : { resume_ok: false, reason: "no resume check" };
    if (decision.resume_ok) {
      const gate = steps.replayGate ? await steps.replayGate() : { ok: true };
      if (!gate.ok) throw new StopSignal("replay-failed", gate.reason ?? "the replay tests failed", { feature, round, reason: gate.reason });
      resumeFrom = runId;
    } else {
      await attempt("restart", () => steps.restart(feature, true, runId || undefined));
    }
  }

  /** FR226: a fix was built; at the 5th since the last re-check the count restarts and the passed features are queued for a fresh run. */
  async function fixBuilt(feature: string, runId: string): Promise<void> {
    fixes += 1;
    await deps.onFixCount?.(fixes);
    if (fixes < recheckEvery) return;
    fixes = 0;
    await deps.onFixCount?.(0);
    recheckQueue = features.filter((f) => passed.has(f));
    if (recheckQueue.length === 0) {
      deps.log(`${recheckEvery} fixes built since the last re-check; no feature has passed yet, nothing to re-check`);
      return;
    }
    deps.log(`${recheckEvery} fixes built since the last re-check; re-checking fresh: ${recheckQueue.join(", ")}`);
    if (resumeFrom) {
      deps.log("the re-check needs fresh runs: the resume is dropped and the test server restarted");
      resumeFrom = undefined;
      await attempt("restart", () => steps.restart(feature, true, runId || undefined));
    }
  }

  /** The loop's failure path (a failed run or a refused replay): diagnose, plan the fix, build, review, restart, count the fix. */
  async function failedTail(feature: string, runId: string, o: { helped: number; replay?: { refusals: ReplayRefusal[]; reason: string } }): Promise<void> {
    const { helped, replay } = o;
    const diag = await attempt("diagnose", () => (helped > 0 ? steps.diagnose(runId, { helped }) : replay ? steps.diagnose(runId, { replay }) : steps.diagnose(runId)));
    if (diag.diagnosisPath) await roundLog.set(runId, { diagnosis: diag.diagnosisPath });
    await sendUpdate(
      "problem",
      runId,
      diag.update?.trim()
        ? clip(diag.update.trim(), MAX_UPDATE_CHARS)
        : `A test failed: ${clip(feature, MAX_FEATURE_CHARS)} (round ${round + 1}). The cause is written up in the round log.`,
    );
    if (diag.fixProposed === false) throw new StopSignal("no-fix", "no fix proposed", { feature, round });
    if (diag.realServerBusy) throw new StopSignal("real-server-busy", "the real server is busy", { feature, round });
    if (round >= maxRounds) throw new StopSignal("round-limit", `round limit ${maxRounds} reached`, { feature, round });
    const plan = await attempt("plan-fix", async () => {
      const r = helped > 0 ? await steps.planFix(runId, round + 1, { helped }) : await steps.planFix(runId, round + 1);
      // finished without a milestone or a stop counts as not finished
      return r.finished && r.stop === undefined && !r.milestone ? { ...r, finished: false, reason: r.reason ?? "no plan: neither a milestone nor a stop" } : r;
    });
    if (plan.stop !== undefined) throw new StopSignal("fix-needs-test-change", plan.stop, { feature, round, reason: plan.stop });
    const milestone = plan.milestone ?? "";
    await roundLog.set(runId, { milestone });
    await sendUpdate(
      "fix",
      runId,
      plan.update?.trim()
        ? clip(plan.update.trim(), MAX_UPDATE_CHARS)
        : `A fix for ${clip(feature, MAX_FEATURE_CHARS)} has been planned and is being built now. The same test runs again once it is done.`,
    );
    await buildAndReview(milestone);
    round += 1;
    if (replay) await attempt("restart", () => steps.restart(feature, true));
    else await resumeOrRestart(runId, milestone, feature, diag.faultStage ?? null);
    await fixBuilt(feature, runId);
  }

  async function body(): Promise<DriverOutcome> {
    const start = deps.start;
    let idx = 0;
    if (start?.at === "run" && start.feature) idx = Math.max(0, features.indexOf(start.feature));
    if (start?.at === "run" && start.resumeFrom) resumeFrom = start.resumeFrom;
    if (start?.at === "build") {
      idx = Math.max(0, features.indexOf(start.feature));
      currentFeature = start.feature;
      await buildAndReview(start.milestone);
      round += 1;
      if (start.resumeRun) await resumeOrRestart(start.resumeRun.runId, start.milestone, start.feature, start.resumeRun.faultStage);
      else await attempt("restart", () => steps.restart(start.feature, true));
      await fixBuilt(start.feature, start.resumeRun?.runId ?? "");
    }

    for (;;) {
      const isRecheck = recheckQueue.length > 0;
      const feature = isRecheck ? recheckQueue.shift()! : features[idx];
      currentFeature = feature;
      currentRunId = null;
      if (forceFresh) {
        const moved = forceFresh.runId;
        forceFresh = undefined;
        await attempt("restart", () => steps.restart(feature, true, moved || undefined));
      }
      if (deps.codeChanged?.()) {
        // FR230 (1): do not run on old in-memory code; the driver starts a fresh copy. No round-log end, no alert.
        const reason = "the driver's code changed since it started";
        return { kind: "code-changed", reason, alertText: alertText("code-changed", {}), round, streak, feature, ...(resumeFrom ? { resumeFrom } : {}) };
      }
      if (steps.replay) {
        // FR244 (3): the saved good answers are replayed before every run step; a refusal means no run step
        const rp = await attempt("replay", async () => {
          const r = await steps.replay!(feature);
          currentRunId = r.runId ?? null;
          return r.finished && !r.result ? { ...r, finished: false, reason: r.reason ?? "no result" } : r;
        });
        const refusals = rp.result === "refused" ? (rp.refusals ?? []) : [];
        await roundLog.addReplay?.({
          round,
          feature,
          runId: rp.runId,
          codeCommit: rp.codeCommit,
          result: rp.result === "refused" ? "refused" : "pass",
          refusals,
          reason: rp.reason,
          durationMs: rp.durationMs,
          ...(isRecheck ? { recheck: true } : {}),
        });
        if (rp.result === "refused") {
          streak = 0;
          if (isRecheck) {
            recheckQueue = [];
            idx = features.indexOf(feature);
          }
          if (resumeFrom) {
            deps.log("the replay was refused: the resume is dropped, the run after the fix is fresh");
            resumeFrom = undefined;
          }
          await failedTail(feature, rp.runId ?? "", { helped: 0, replay: { refusals, reason: rp.reason ?? "" } });
          continue;
        }
        currentRunId = null;
      }
      const resumeId = resumeFrom;
      resumeFrom = undefined;
      const run = await attempt("run", async () => {
        const r = resumeId ? await steps.run(feature, { resumeFrom: resumeId }) : await steps.run(feature);
        // finished without a result counts as not finished
        return r.finished && !r.result ? { ...r, finished: false, reason: r.reason ?? "no result" } : r;
      });
      currentRunId = run.runId ?? null;
      const helped = run.helped && run.helped > 0 ? run.helped : 0;
      // FR225: a run with any helped answer is never a pass, whatever its result says
      const isPass = run.result === "pass" && helped === 0;
      await roundLog.addRun({
        round,
        feature,
        runId: run.runId,
        codeCommit: run.codeCommit,
        result: run.result,
        runnerReason: run.runnerReason,
        ...(helped > 0 ? { helped, result: "fail" as const } : {}),
        ...(isPass && run.resumed ? { fromCheckpoint: true } : {}),
        ...(isRecheck ? { recheck: true } : {}),
      });
      if (isPass && !run.resumed) passed.add(feature);
      if (isRecheck && isPass) continue;
      if (isRecheck) {
        // FR226: a failing re-check is an ordinary loop failure; the rest of the queue is dropped and that feature runs again after the fix
        recheckQueue = [];
        idx = features.indexOf(feature);
      }
      if (isPass && run.resumed) {
        // passed from checkpoint: it does not count toward the streak, and the next run is a fresh full run of the same feature
        deps.log(`run ${run.runId ?? "?"} passed from checkpoint; it does not count toward the streak, the next run is fresh`);
        forceFresh = { runId: run.runId ?? "" };
        continue;
      }
      if (isPass) {
        // FR138: the passes in a row must all be on the same code commit
        streak = streak > 0 && run.codeCommit !== lastPassCommit ? 1 : streak + 1;
        lastPassCommit = run.codeCommit;
        if (streak >= features.length) {
          const reason = "all features passed one after another";
          return finish("end-condition", reason, {});
        }
        idx = (idx + 1) % features.length;
        continue;
      }
      streak = 0;
      await failedTail(feature, run.runId ?? "", { helped });
    }
  }

  async function finish(kind: StopKind, reason: string, detail: AlertDetail): Promise<DriverOutcome> {
    const d = { feature: currentFeature, round, ...detail };
    const text = alertText(kind, d);
    try {
      await roundLog.end(reason);
    } catch (e) {
      deps.log(`round log end failed: ${String(e)}`);
    }
    await deps.alert(text);
    return { kind, reason, alertText: text, round, streak };
  }

  try {
    return await body();
  } catch (e) {
    if (e instanceof StopSignal) return finish(e.kind, e.reason, e.detail);
    throw e;
  }
}
