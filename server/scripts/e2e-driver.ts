/**
 * Loop driver command (FR141, FR137): starts the automatic end-to-end fix loop in the background, stops it, and reports its status.
 * It wires the core loop (e2e-driver-core.ts) to the real steps: the test server and the runner are run by the driver itself,
 * the judgement steps (diagnose, plan the fix, build, review) are fresh headless `claude` processes (e2e-driver-sessions.ts),
 * the round log is written through e2e-round-log.ts and the alert goes through e2e-alert.ts.
 *
 * Usage (from server/):
 *   bun run scripts/e2e-driver.ts <start|run|stop|status|check> [options]
 *   start   launches `run` as a detached child (own process group, output to <state-dir>/driver.log), writes <state-dir>/driver.pid,
 *           prints `driver started: pid <n>` and exits 0; exits 1 when a driver from the pid file is still alive.
 *   run     the loop itself (what `start` launches): keeps the Mac awake with `caffeinate -i -s -w <own pid>`, runs the loop, writes
 *           <state-dir>/outcome.json, removes driver.pid, exits 0.
 *   stop    writes <state-dir>/stop-request and sends SIGTERM; the driver ends its current child step (SIGTERM, SIGKILL after 20 s),
 *           the loop ends with "stop-requested" (round log ended, alert sent). Waits up to 60 s, prints `driver stopped`, exits 0;
 *           exits 1 when the driver is still alive. Commits and the round log are left in place.
 *   check   runs one very short Claude session built like every step (same command builder, same environment) and prints `signed in`
 *           (exit 0; `harness:implement visible` goes to stderr), or the plain message when Claude is not signed in or out of usage (exit 1). Sends no alert; `start` runs the same
 *           check first and refuses to start the loop when it fails (terminal message, phone alert, no driver.pid, no step).
 *   status  prints running / not running, the pid and the current step (<state-dir>/current-step.json), exits 0.
 * Options (relative paths are taken from the repo root):
 *   --state-dir (.harness/evidence/e2e/driver)  --round-log (.harness/evidence/e2e/round-log.md)  --features (.harness/e2e/test-features.json)
 *   --evidence-dir (.harness/evidence/e2e)  --claude-bin (~/.local/bin/claude)  --runner-cmd ("bun run scripts/e2e-runner.ts")
 *   --test-server-cmd ("bun run scripts/test-server.ts")  --alert-to-file <path> (append alerts to a file instead of the phone)
 *   --round <n>  --start-at build --milestone <id> --feature <name>  (or --feature <name> alone: start the runs at that feature)
 *   --resume-run <run id> (only with --start-at build: the failed run the milestone fixes; after the build the loop makes its usual
 *   resume decision from that run's diagnosis.json fault_stage instead of always starting fresh)
 *   --max-rounds <n> (the round limit: the loop stops after the run of round n fails; default 5; a whole number of at least 1)
 *   --real-url (http://127.0.0.1:7789; given to the runner for its read-only busy check)  --no-real-url (leave it out entirely)
 *   --practice-fail-updates (practice/test only: problem and fix updates fail to send; stop alerts are unaffected)
 *   --repo-root <path>, --runner-limit-ms <n>, --session-limit-ms <n> (override the 3 h / per-step limits; for practice runs and tests),
 *   --plugin-dir <folder> (the harness plugin every session loads; default /Users/ryankenny/Tools/AgenticCodingHarness; it must hold
 *   skills/implement/SKILL.md, and the check session must see harness:implement, else the loop does not start: stop kind harness-missing)
 *   --stop-wait-ms <n> (how long `stop` waits; default 60000)
 *
 * FR226: after every 5th loop fix built, the loop re-runs fresh each feature that has passed (the count is kept in <state-dir>/recheck.json,
 * {"fixes_since_recheck": n}); each re-check run is marked "Re-check: yes" in the round log.
 *
 * Every child process the driver starts is appended, with its pid and command line (never a token: tokens are passed as token FILES;
 * a claude prompt is shown only by its length), to <state-dir>/commands.log, one tab-separated line: time, pid, label, command.
 * A plan-fix session that writes fix-plan.json {"milestone": null, "stop": <reason>} makes the plan-fix step finish with that stop reason;
 * the core then ends with "fix-needs-test-change". An unexpected error in the driver itself ends in outcome.json
 * {"kind": "driver-error"}, after one plain-words alert and an attempt to end the round log.
 */
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { createHash } from "node:crypto";
import { appendFileSync, closeSync, existsSync, mkdirSync, openSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { sendAlert } from "./e2e-alert";
import { alertText, runLoop, type DriverOutcome, type DriverStart, type DriverSteps, type RoundLogSink, type StepResult } from "./e2e-driver-core";
import {
  expectedOutputs,
  refuseMain,
  SESSION_TIME_LIMITS_MS,
  classifySessionAnswer,
  DEFAULT_PLUGIN_DIR,
  harnessSkillFile,
  sessionCommand,
  type SessionContext,
  type SessionStep,
} from "./e2e-driver-sessions";
import { previewResume } from "./e2e-checkpoint";
import { decideAndRecordResume, parseFaultStage } from "./e2e-driver-resume";
import { appendReplay, appendRun, appendStepNote, appendUpdateNote, createRoundLog, endRoundLog, passedFeatures, setLaterFields } from "./e2e-round-log";
import { writeRunTable } from "./e2e-run-table";
import { newRunId, queueHoldersIn } from "./e2e-runner";
import { addRunReplies } from "./plan-replay-collect";
import { addRedTests } from "./red-test-collect";
import { defaultTestHome, testServerPaths } from "./test-server";

const SERVER_DIR = resolve(import.meta.dir, "..");
const REPO_ROOT = resolve(SERVER_DIR, "..");
const TEST_URL = "http://127.0.0.1:7799";
const DEFAULT_REAL_URL = "http://127.0.0.1:7789";
const RUNNER_LIMIT_MS = 3 * 60 * 60 * 1000;
const KILL_GRACE_MS = 20_000;

export interface StepsConfig {
  repoRoot: string;
  /** Where the runner and the test-server command run from (server/). */
  serverDir: string;
  stateDir: string;
  evidenceDir: string;
  roundLogPath: string;
  featuresPath: string;
  claudeBin: string;
  /** The harness plugin folder every session loads with --plugin-dir; absent: the default folder. */
  pluginDir?: string;
  runnerCmd: string[];
  testServerCmd: string[];
  /** The owner's real server, for the runner's read-only busy check; absent: not passed at all. */
  realUrl?: string;
  /** The test home's projects.json; when it lists the feature's name the run step moves that leftover project aside first (FR168). Absent: never checked. */
  testProjectsFile?: string;
  /** FR229: the test home's jobs folder, one <id>.json per job; before a fresh run other projects whose jobs hold the queue are moved aside. Absent: never checked. */
  testJobsDir?: string;
  runnerLimitMs?: number;
  /** Replaces every judgement step's time limit (short limits for tests and practice runs). */
  sessionLimitMs?: number;
  killGraceMs?: number;
  /** Where the run table is written; absent: run-table.md in the evidence folder (FR153). */
  runTablePath?: string;
  /** Where the one "run table not written" line goes; absent: stdout, which is driver.log. */
  log?: (line: string) => void;
  /** Where each run's new plan / split replies are added (FR179 (4)); absent: none are added. */
  planRepliesDir?: string;
  /** Where each run's new red tests are added (FR186 (5)); absent: none are added. */
  redTestsDir?: string;
  /** The test server's home, for the resume preview (FR198 (5)); absent: the default test home. */
  testHome?: string;
  /** The replay gate command, run from serverDir; absent: bun test of the plan and red-test replay tests (FR198 (5)). */
  replayCmd?: string[];
  /** The known-good replay command, run from serverDir (FR244); absent: ["bun", "scripts/e2e-replay.ts"]. */
  knownGoodReplayCmd?: string[];
}

interface ChildResult {
  pid?: number;
  code: number | null;
  signal: string | null;
  timedOut: boolean;
  error?: string;
  output: string;
}

const iso = () => new Date().toISOString();

/** FR228 (3): the runner's command line for one run; an ordinary fresh run turns the runner's queue check on, a resumed run does not. */
export function runnerArgs(o: { evidenceDir: string; featuresPath: string; feature: string; runId: string; testUrl: string; tokenFile: string; testHome?: string; resumeFrom?: string }): string[] {
  const common = ["--features", o.featuresPath, "--name", o.feature, "--out-dir", join(o.evidenceDir, o.runId)];
  return o.resumeFrom
    ? ["--resume-from", o.resumeFrom, "--evidence-root", o.evidenceDir, ...(o.testHome ? ["--home", o.testHome] : []), ...common]
    : ["--base-url", o.testUrl, "--token-file", o.tokenFile, ...common, "--queue-check"];
}

/** Appends one line to <state-dir>/commands.log: time, pid, label, command line. */
export function logCommand(stateDir: string, pid: number | undefined, label: string, line: string): void {
  mkdirSync(stateDir, { recursive: true });
  appendFileSync(join(stateDir, "commands.log"), `${iso()}\t${pid ?? "-"}\t${label}\t${line.replace(/\s*\n\s*/g, " ")}\n`);
}

function killGroup(pid: number, graceMs: number): void {
  try {
    process.kill(-pid, "SIGTERM");
  } catch {
    return;
  }
  setTimeout(() => {
    try {
      process.kill(-pid, "SIGKILL");
    } catch {
      // already gone
    }
  }, graceMs).unref();
}

/** The session's plain phone update, trimmed; undefined when missing or not a non-empty string (it never makes a step unfinished). */
function updateOf(j: Record<string, unknown>): string | undefined {
  return typeof j.phone_update === "string" && j.phone_update.trim() !== "" ? j.phone_update.trim() : undefined;
}

/** FR226: loop fixes built since the last re-check, from <state-dir>/recheck.json; 0 when missing, unreadable or not a non-negative whole number. */
export function readRecheckCount(stateDir: string): number {
  try {
    const n = (JSON.parse(readFileSync(join(stateDir, "recheck.json"), "utf8")) as { fixes_since_recheck?: unknown }).fixes_since_recheck;
    return typeof n === "number" && Number.isInteger(n) && n >= 0 ? n : 0;
  } catch {
    return 0;
  }
}

export function writeRecheckCount(stateDir: string, n: number): void {
  writeFileSync(join(stateDir, "recheck.json"), JSON.stringify({ fixes_since_recheck: n }, null, 2) + "\n");
}

/** The round log as the core's sink. A failing write is logged, never thrown, except that the log's end is always tried. */
export function makeRoundLogSink(
  path: string,
  log: (line: string) => void,
  runFolder: (runId: string) => string = (runId) => `.harness/evidence/e2e/${runId}/`,
): RoundLogSink {
  const guard = async (what: string, fn: () => unknown) => {
    try {
      fn();
    } catch (e) {
      log(`round log ${what} failed: ${e instanceof Error ? e.message : String(e)}`);
    }
  };
  return {
    async addRun(entry) {
      if (!entry.runId || !entry.result) return;
      await guard("addRun", () =>
        appendRun(path, {
          round: entry.round,
          feature: entry.feature,
          runId: entry.runId!,
          runFolder: runFolder(entry.runId!),
          codeCommit: entry.codeCommit ?? "-",
          result: entry.result!,
          ...(entry.helped && entry.helped > 0 ? { helped: entry.helped } : {}),
          ...(entry.recheck ? { recheck: true } : {}),
          reason: entry.fromCheckpoint ? `passed from checkpoint: ${entry.runnerReason ?? "-"}` : (entry.runnerReason ?? "-"),
          date: iso(),
        }),
      );
    },
    async addReplay(entry) {
      if (!entry.runId) return;
      await guard("addReplay", () =>
        appendReplay(path, {
          round: entry.round,
          feature: entry.feature,
          runId: entry.runId!,
          runFolder: runFolder(entry.runId!),
          codeCommit: entry.codeCommit ?? "-",
          result: entry.result,
          refusals: entry.refusals,
          reason: entry.reason ?? "-",
          durationMs: entry.durationMs ?? 0,
          ...(entry.recheck ? { recheck: true } : {}),
          date: iso(),
        }),
      );
    },
    async set(runId, fields) {
      await guard("set", () => setLaterFields(path, runId, fields));
    },
    async step(runId, step, attempt, outcome) {
      if (runId === null) {
        log(`step ${step} attempt ${attempt}: ${outcome}`);
        return;
      }
      await guard("step", () => appendStepNote(path, runId, step, attempt, outcome));
    },
    async note(runId, kind, outcome) {
      await guard("note", () => appendUpdateNote(path, runId, kind, outcome));
    },
    async end(reason) {
      endRoundLog(path, reason, iso());
    },
  };
}

/** The run folder as written in the round log and handed to sessions: relative to the repo root when inside it. */
export function runFolderFor(cfg: Pick<StepsConfig, "repoRoot" | "evidenceDir">, runId: string): string {
  const rel = relative(cfg.repoRoot, join(cfg.evidenceDir, runId));
  return rel.startsWith("..") || isAbsolute(rel) ? join(cfg.evidenceDir, runId) : rel;
}

/** Builds the real DriverSteps. terminateCurrent() ends the process group of every child step still running (SIGTERM, then SIGKILL). */
export function createSteps(cfg: StepsConfig): { steps: DriverSteps; terminateCurrent(): void } {
  const grace = cfg.killGraceMs ?? KILL_GRACE_MS;
  const running = new Set<number>();
  let seq = 0;
  mkdirSync(join(cfg.stateDir, "steps"), { recursive: true });

  function beginStep(step: string, info: Record<string, unknown> = {}): void {
    writeFileSync(join(cfg.stateDir, "current-step.json"), JSON.stringify({ step, ...info, startedAt: iso(), driverPid: process.pid }) + "\n");
  }

  async function runChild(
    label: string,
    cmd: string,
    args: string[],
    o: { cwd: string; env?: Record<string, string>; timeoutMs?: number; logLine?: string },
  ): Promise<ChildResult> {
    const outFile = join(cfg.stateDir, "steps", `${String(++seq).padStart(4, "0")}-${label}.log`);
    const fd = openSync(outFile, "w");
    let child: ChildProcess;
    try {
      child = spawn(cmd, args, { cwd: o.cwd, env: o.env ?? process.env, detached: true, stdio: ["ignore", fd, fd] });
    } catch (e) {
      closeSync(fd);
      return { code: null, signal: null, timedOut: false, error: String(e), output: "" };
    }
    closeSync(fd);
    logCommand(cfg.stateDir, child.pid, label, o.logLine ?? [cmd, ...args].join(" "));
    const pid = child.pid;
    if (pid !== undefined) running.add(pid);
    let timedOut = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (o.timeoutMs !== undefined && pid !== undefined) {
      timer = setTimeout(() => {
        timedOut = true;
        killGroup(pid, grace);
      }, o.timeoutMs);
    }
    const done = await new Promise<{ code: number | null; signal: string | null; error?: string }>((res) => {
      child.once("error", (e) => res({ code: null, signal: null, error: e.message }));
      child.once("exit", (code, signal) => res({ code, signal }));
    });
    if (timer) clearTimeout(timer);
    if (pid !== undefined) running.delete(pid);
    let output = "";
    try {
      output = readFileSync(outFile, "utf8");
    } catch {
      // no output
    }
    return { pid, ...done, timedOut, output };
  }

  const plain = (label: string, cmd: string[], args: string[], timeoutMs?: number) =>
    runChild(label, cmd[0], [...cmd.slice(1), ...args], { cwd: cfg.serverDir, timeoutMs });
  const git = (args: string[]) => runChild("git", "git", args, { cwd: cfg.repoRoot, timeoutMs: 30_000 });
  const testServer = (args: string[]) => plain("test-server", cfg.testServerCmd, args, 120_000);
  const exitText = (r: ChildResult) => (r.error ? `could not start (${r.error})` : `exited with status ${r.code ?? r.signal}`);

  const runFolderOf = (runId: string) => runFolderFor(cfg, runId);

  function sessionContext(step: SessionStep, extra: Partial<SessionContext>): SessionContext {
    return { repoRoot: cfg.repoRoot, roundLogPath: cfg.roundLogPath, ...extra };
  }

  /**
   * Runs one judgement session as a fresh process. Returns the not-finished reason (with a hardStop when the session said Claude is
   * not signed in or out of usage), or undefined when it ended well with its outputs.
   */
  async function session(step: SessionStep, ctx: SessionContext): Promise<{ reason: string; hardStop?: StepResult["hardStop"] } | undefined> {
    const cmd = sessionCommand(step, ctx, { claudeBin: cfg.claudeBin, pluginDir: cfg.pluginDir });
    const prompt = cmd.args[cmd.args.indexOf("-p") + 1] ?? "";
    const name = cmd.args[cmd.args.indexOf("--name") + 1] ?? step;
    const r = await runChild(step, cmd.cmd, cmd.args, {
      cwd: cmd.cwd,
      env: cmd.env,
      timeoutMs: cfg.sessionLimitMs ?? SESSION_TIME_LIMITS_MS[step],
      logLine: `${cmd.cmd} -p <prompt: ${prompt.length} chars> --name ${name}`,
    });
    const answer = classifySessionAnswer(r.output, { exitCode: r.code });
    if (answer.kind !== "ok") {
      const hardStop = answer.kind === "signed-out" ? { kind: answer.kind } : { kind: answer.kind, resetAt: answer.resetAt };
      return { reason: `${step} session said ${answer.kind === "signed-out" ? "Claude is not signed in" : "the Claude plan is out of usage"}`, hardStop };
    }
    if (r.timedOut) return { reason: `${step} session passed its time limit and was killed` };
    if (r.error || r.code !== 0) return { reason: `${step} session ${exitText(r)}` };
    const missing = expectedOutputs(step, ctx).filter((f) => !existsSync(f));
    if (missing.length) return { reason: `no result: ${missing.map((m) => relative(cfg.repoRoot, m)).join(", ")} not written` };
    return undefined;
  }

  function readJson(file: string): Record<string, unknown> | undefined {
    try {
      const v = JSON.parse(readFileSync(file, "utf8"));
      return v && typeof v === "object" ? (v as Record<string, unknown>) : undefined;
    } catch {
      return undefined;
    }
  }

  function milestoneStatus(milestone: string): string | undefined {
    const state = readJson(join(cfg.repoRoot, ".harness", "state.json"));
    const ms = state?.milestones as unknown;
    const entry = Array.isArray(ms)
      ? (ms as Array<{ id?: string; status?: string }>).find((m) => m.id === milestone)
      : (ms as Record<string, { status?: string }> | undefined)?.[milestone];
    return typeof entry?.status === "string" ? entry.status : undefined;
  }

  async function implementStep(step: "build" | "review", milestone: string) {
    beginStep(step, { milestone });
    const skill = harnessSkillFile(cfg.pluginDir ?? DEFAULT_PLUGIN_DIR);
    if (!existsSync(skill)) {
      return { finished: false, reason: `the harness plugin folder has no implement skill (${skill} is missing); no ${step} session was started`, hardStop: { kind: "harness-missing" as const } };
    }
    const why = await session(step, sessionContext(step, { milestone }));
    if (why) return { finished: false, reason: why.reason, hardStop: why.hardStop };
    const status = milestoneStatus(milestone);
    if (!status) return { finished: false, reason: `milestone ${milestone} has no status in .harness/state.json` };
    return { finished: true, status };
  }

  /** Regenerates the run table (FR153); a failure is one log line and never changes the step result. */
  function refreshRunTable(): void {
    try {
      writeRunTable(cfg.evidenceDir, cfg.roundLogPath, cfg.runTablePath);
    } catch (e) {
      const msg = (e instanceof Error ? e.message : String(e)).replace(/\s*\n\s*/g, " ");
      (cfg.log ?? ((l) => console.log(`${iso()} ${l}`)))(`run table not written: ${msg}`);
    }
  }

  /** Adds the run's new plan / split replies to the plan-replay fixtures (FR179 (3), (4)); a failure is one log line and never changes the step result. */
  function addPlanReplies(runId: string): void {
    if (!cfg.planRepliesDir) return;
    try {
      addRunReplies(join(cfg.evidenceDir, runId), cfg.planRepliesDir);
    } catch (e) {
      const msg = (e instanceof Error ? e.message : String(e)).replace(/\s*\n\s*/g, " ");
      (cfg.log ?? ((l) => console.log(`${iso()} ${l}`)))(`plan replies not added: ${msg}`);
    }
  }

  /** Adds the run's new red tests to the red-test fixtures (FR186 (5)); a failure is one log line and never changes the step result. */
  function addRedTestsOf(runId: string): void {
    if (!cfg.redTestsDir) return;
    try {
      addRedTests(cfg.evidenceDir, cfg.redTestsDir, { runIds: [runId] });
    } catch (e) {
      const msg = (e instanceof Error ? e.message : String(e)).replace(/\s*\n\s*/g, " ");
      (cfg.log ?? ((l) => console.log(`${iso()} ${l}`)))(`red tests not added: ${msg}`);
    }
  }

  /** True when the test home's projects.json lists a project named `feature`; a missing, unreadable or invalid file is "not listed". */
  function leftoverListed(feature: string): boolean {
    if (!cfg.testProjectsFile) return false;
    try {
      const file = JSON.parse(readFileSync(cfg.testProjectsFile, "utf8"));
      return Array.isArray(file?.projects) && file.projects.some((p: { name?: unknown } | null) => p?.name === feature);
    } catch {
      return false;
    }
  }

  /** FR229 / FR231: other projects' queue holders; the scan itself is queueHoldersIn in e2e-runner.ts. */
  function queueHolders(feature: string): Array<{ project: string; id: string; state: string }> {
    return cfg.testJobsDir ? queueHoldersIn(cfg.testJobsDir, feature) : [];
  }

  /** Stop the test server, move each listed project aside (the first one's line is returned as movedLine), start it again; each stage is checked. */
  async function restartServer(moveAsideProjects: string[], moveAsideRunId?: string): Promise<{ finished: false; reason: string; movedLine?: string } | { finished: true; movedLine?: string }> {
    const stopped = await testServer(["stop"]);
    if (stopped.code !== 0) return { finished: false, reason: `test server stop ${exitText(stopped)}` };
    const gone = await testServer(["status"]);
    if (gone.code !== 0 || !/^not running/.test(gone.output.trim())) return { finished: false, reason: "the test server is still running after stop" };
    let movedLine: string | undefined;
    for (const [i, project] of moveAsideProjects.entries()) {
      const m = await testServer(["move-aside", "--project", project, ...(moveAsideRunId ? ["--run-id", moveAsideRunId] : [])]);
      if (m.code !== 0) return { finished: false, reason: `move-aside ${exitText(m)}` };
      if (i === 0) movedLine = m.output.split("\n").find((l) => l.startsWith("moved: ") || l.startsWith("nothing to move: "))?.trim();
    }
    const started = await testServer(["start"]);
    if (started.code !== 0) return { finished: false, reason: `test server start ${exitText(started)}`, movedLine };
    const up = await testServer(["status"]);
    if (up.code !== 0 || !/^running/.test(up.output.trim())) return { finished: false, reason: "the test server is not running after start", movedLine };
    return { finished: true, movedLine };
  }

  const steps: DriverSteps = {
    async replay(feature) {
      beginStep("replay", { feature });
      const runId = `replay-${newRunId()}`;
      const outDir = join(cfg.evidenceDir, runId);
      const head = await git(["rev-parse", "HEAD"]);
      const codeCommit = head.code === 0 ? head.output.trim() : undefined;
      // the default command only runs for a feature that has saved good answers; there is nothing to replay for any other
      if (!cfg.knownGoodReplayCmd && !existsSync(join(cfg.repoRoot, ".harness", "e2e", "known-good", feature))) {
        return { finished: true as const, result: "pass" as const, runId, refusals: [], reason: `no known-good replies for ${feature}; nothing to replay`, durationMs: 0, codeCommit };
      }
      mkdirSync(cfg.evidenceDir, { recursive: true });
      const r = await plain("replay", cfg.knownGoodReplayCmd ?? ["bun", "scripts/e2e-replay.ts"], ["--feature", feature, "--out-dir", outDir], 30 * 60 * 1000);
      const notDone = (reason: string) => ({ finished: false as const, reason, runId, codeCommit });
      if (r.timedOut) return notDone("the replay passed its time limit and was killed");
      if (r.error) return notDone(`the replay ${exitText(r)}`);
      const j = readJson(join(outDir, "replay.json"));
      if (!j) return notDone(`the replay left no readable replay.json (it ${exitText(r)})`);
      const reason = typeof j.reason === "string" ? j.reason : "";
      if (reason.startsWith("the replay stopped:")) return notDone(reason);
      const durationMs = typeof j.durationMs === "number" ? j.durationMs : undefined;
      if (j.pass === true) return { finished: true as const, result: "pass" as const, runId, refusals: [], reason, durationMs, codeCommit };
      const refusals = Array.isArray(j.refusals)
        ? (j.refusals as Array<Record<string, unknown> | null>).map((x) => ({ gate: String(x?.gate ?? ""), step: String(x?.step ?? ""), reason: String(x?.reason ?? "") }))
        : [];
      return { finished: true as const, result: "refused" as const, runId, refusals, reason, durationMs, codeCommit };
    },

    async run(feature, opts) {
      const resumeFrom = opts?.resumeFrom;
      const say = (l: string) => (cfg.log ?? ((x) => console.log(`${iso()} ${x}`)))(l);
      beginStep("run", resumeFrom ? { feature, resumeFrom } : { feature });
      const head = await git(["rev-parse", "HEAD"]);
      const codeCommit = head.code === 0 ? head.output.trim() : undefined;
      if (!resumeFrom && cfg.testJobsDir && cfg.testHome && testServerPaths(cfg.testHome).jobs !== cfg.testJobsDir) {
        return { finished: false, reason: `the driver's test jobs folder ${cfg.testJobsDir} is not the test server's jobs folder ${testServerPaths(cfg.testHome).jobs}`, codeCommit };
      }
      const holders = !resumeFrom && cfg.testJobsDir ? queueHolders(feature) : [];
      if (!resumeFrom && cfg.testJobsDir) {
        say(`queue holders in ${cfg.testJobsDir}: ${holders.length === 0 ? "none" : holders.map((h) => `${h.project} (job ${h.id}, ${h.state})`).join(", ")}`);
      }
      if (resumeFrom) {
        // the runner stops the test server, restores the checkpoint and starts the server itself
      } else if (leftoverListed(feature) || holders.length > 0) {
        const own = leftoverListed(feature);
        const again = await restartServer([...(own ? [feature] : []), ...holders.map((h) => h.project)]);
        if (!again.finished) return { finished: false, reason: again.reason, codeCommit };
        for (const h of holders) say(`moved aside leftover queue holder: ${h.project} (job ${h.id}, ${h.state})`);
      } else {
        const st = await testServer(["status"]);
        if (st.code !== 0) return { finished: false, reason: `test server status ${exitText(st)}` };
        if (!/^running/.test(st.output.trim())) {
          const started = await testServer(["start"]);
          if (started.code !== 0) return { finished: false, reason: `test server start ${exitText(started)}` };
        }
      }
      mkdirSync(cfg.evidenceDir, { recursive: true });

      /** One runner call with a new run id; the result as the step returns it, plus the runner's output and report for the not-cleared check. */
      const runOnce = async (resumeFrom?: string) => {
        const before = new Set(readdirSync(cfg.evidenceDir));
        const id = newRunId();
        const args = runnerArgs({
          evidenceDir: cfg.evidenceDir,
          featuresPath: cfg.featuresPath,
          feature,
          runId: id,
          testUrl: TEST_URL,
          tokenFile: join(homedir(), ".phone-models-test", "token"),
          testHome: cfg.testHome,
          resumeFrom,
        });
        if (cfg.realUrl) args.push("--real-url", cfg.realUrl, "--real-token-file", join(homedir(), ".phone-models", "token"));
        const r = await plain("run", cfg.runnerCmd, args, cfg.runnerLimitMs ?? RUNNER_LIMIT_MS);
        if (r.timedOut) return { out: { finished: false as const, reason: "the runner passed its time limit and was killed", codeCommit }, text: "" };
        if (r.error || (r.code !== 0 && r.code !== 1)) return { out: { finished: false as const, reason: `the runner ${exitText(r)}`, codeCommit }, text: "" };
        const fresh = readdirSync(cfg.evidenceDir).filter((n) => !before.has(n));
        const runId = fresh.includes(id) ? id : fresh.sort().pop();
        if (!runId) return { out: { finished: false as const, reason: "the runner left no run folder", codeCommit }, text: "" };
        const line = r.output.split("\n").filter((l) => /^(PASS|FAIL)\b/.test(l)).pop();
        let report = "";
        try {
          report = readFileSync(join(cfg.evidenceDir, runId, "report.md"), "utf8");
        } catch {
          // no report
        }
        // FR225: a report saying FAIL (helped N) is a fail whatever the runner's exit code was
        const helpedMatch = /^- Result: FAIL \(helped (\d+)\)/m.exec(report);
        const helped = helpedMatch ? Number(helpedMatch[1]) : 0;
        return {
          out: {
            finished: true as const,
            result: (r.code === 0 && helped === 0 ? "pass" : "fail") as "pass" | "fail",
            ...(helped > 0 ? { helped } : {}),
            runId,
            runnerReason: line?.trim() ?? `runner exit ${r.code}`,
            codeCommit,
            realServerBusy: /real server:\s*became busy/i.test(report),
            ...(resumeFrom ? { resumed: !/^fresh run:/m.test(r.output) } : {}),
          },
          text: `${r.output}\n${report}`,
        };
      };

      const first = await runOnce(resumeFrom);
      // a run that really resumed is never retried; a resume that fell back to a fresh run is (FR231 (2))
      if (!first.out.finished || (resumeFrom && first.out.resumed === true)) return first.out;
      // FR230 (3): the runner still found another project's job holding the queue: move it aside and run once more
      const held = /the test server was not cleared: job (\S+) of project (\S+) is/.exec(first.text);
      if (!held || held[2] === feature) return first.out;
      say(`queue still held by ${held[2]} (job ${held[1]}) after clean-up; moving it aside and running once more`);
      const again = await restartServer([held[2]]);
      if (!again.finished) return { finished: false, reason: again.reason, codeCommit };
      return (await runOnce(undefined)).out;
    },

    async diagnose(runId, opts) {
      beginStep("diagnose", { runId });
      const runFolder = runFolderOf(runId);
      const ctx = sessionContext("diagnose", { runId, runFolder, codePaths: ["server/src", "server/scripts"], ...(opts?.helped ? { helped: opts.helped } : {}), ...(opts?.replay ? { replay: opts.replay } : {}) });
      const why = await session("diagnose", ctx);
      if (why) return { finished: false, reason: why.reason, hardStop: why.hardStop };
      const j = readJson(join(cfg.repoRoot, runFolder, "diagnosis.json"));
      const invalid = { finished: false, reason: "no result: diagnosis.json is not valid" };
      if (!j || typeof j.fix_proposed !== "boolean") return invalid;
      const kind = j.fix_kind;
      if (kind !== "code" && kind !== "prompt" && kind !== "both" && kind !== "none") return invalid;
      if (j.fix_proposed ? kind === "none" : kind !== "none") return invalid;
      if (kind === "prompt" && (typeof j.why_not_code !== "string" || j.why_not_code.trim() === "")) return invalid;
      return {
        finished: true,
        fixKind: kind,
        update: updateOf(j),
        fixProposed: j.fix_proposed,
        realServerBusy: j.real_server_busy === true,
        diagnosisPath: `${runFolder.replace(/\/$/, "")}/diagnosis.md`,
        faultStage: parseFaultStage(j.fault_stage),
      };
    },

    async planFix(runId, round, opts) {
      beginStep("plan-fix", { runId, round });
      const runFolder = runFolderOf(runId);
      const why = await session("plan-fix", sessionContext("plan-fix", { runId, runFolder, round, ...(opts?.helped ? { helped: opts.helped } : {}) }));
      if (why) return { finished: false, reason: why.reason, hardStop: why.hardStop };
      const j = readJson(join(cfg.repoRoot, runFolder, "fix-plan.json"));
      if (j && typeof j.milestone === "string" && j.milestone) return { finished: true, milestone: j.milestone, update: updateOf(j) };
      if (j && j.milestone === null && typeof j.stop === "string" && j.stop.trim() !== "") {
        return { finished: true, stop: j.stop };
      }
      return { finished: false, reason: "no result: fix-plan.json is not valid" };
    },

    build: (milestone) => implementStep("build", milestone),
    review: (milestone) => implementStep("review", milestone),

    async restart(feature, moveAside, runId) {
      beginStep("restart", { feature, moveAside });
      return restartServer(moveAside ? [feature] : [], runId);
    },

    async decideResume({ runId, milestone, feature, faultStage }) {
      beginStep("decide-resume", { runId });
      return decideAndRecordResume({
        runId,
        milestone,
        faultStage: parseFaultStage(faultStage),
        fixPlanPath: join(cfg.repoRoot, runFolderOf(runId), "fix-plan.json"),
        statePath: join(cfg.repoRoot, ".harness", "state.json"),
        changedFiles: (baseline) => {
          const r = spawnSync("git", ["-C", cfg.repoRoot, "diff", "--name-only", `${baseline}..HEAD`], { encoding: "utf8" });
          return r.status === 0 ? r.stdout.split("\n").map((l) => l.trim()).filter(Boolean) : undefined;
        },
        preview: () => previewResume({ runId, home: cfg.testHome ?? defaultTestHome(), evidenceRoot: cfg.evidenceDir, project: feature }),
      });
    },

    async replayGate() {
      beginStep("replay-gate");
      const cmd = cfg.replayCmd ?? ["bun", "test", "src/jobs/planReplay.test.ts", "src/jobs/redReplay.test.ts"];
      const r = await plain("replay-gate", cmd, [], 10 * 60 * 1000);
      return r.code === 0 && !r.error && !r.timedOut ? { ok: true } : { ok: false, reason: `the replay tests ${r.timedOut ? "timed out" : exitText(r)}` };
    },

    async branchCheck() {
      const r = await git(["rev-parse", "--abbrev-ref", "HEAD"]);
      if (r.code !== 0) return { ok: false, reason: `could not read the current branch (git ${exitText(r)})` };
      return refuseMain(r.output);
    },
  };

  const runOnly = steps.run;
  const diagnoseOnly = steps.diagnose;
  steps.run = async (feature, opts) => {
    let result: Awaited<ReturnType<typeof runOnly>> | undefined;
    try {
      result = await runOnly(feature, opts);
      return result;
    } finally {
      if (result?.runId) {
        addPlanReplies(result.runId);
        addRedTestsOf(result.runId);
      }
      refreshRunTable();
    }
  };
  steps.diagnose = async (runId, opts) => {
    try {
      return await diagnoseOnly(runId, opts);
    } finally {
      refreshRunTable();
    }
  };

  return {
    steps,
    terminateCurrent() {
      for (const pid of running) killGroup(pid, grace);
    },
  };
}

export type SignInCheck =
  | { ok: true }
  | { ok: false; kind: "signed-out" | "out-of-usage" | "harness-missing" | "failed"; resetAt?: string; message: string };

/** True when the check session's JSON `result` text is the word ok (trimmed, any case). */
function checkAnswerSaysOk(output: string): boolean {
  const lines = [output.trim(), ...output.split("\n").reverse()];
  for (const t of lines) {
    try {
      const v: unknown = JSON.parse(t.trim());
      if (v && typeof v === "object" && !Array.isArray(v)) {
        const r = (v as { result?: unknown }).result;
        return typeof r === "string" && r.trim().toLowerCase() === "ok";
      }
    } catch {
      // try the next candidate
    }
  }
  return false;
}

/** One very short Claude session through the driver's own command builder (same environment as every step); says if Claude is signed in. */
export async function signInCheck(opts: { claudeBin?: string; pluginDir?: string; repoRoot: string; stateDir: string; timeoutMs?: number }): Promise<SignInCheck> {
  const pluginDir = opts.pluginDir ?? DEFAULT_PLUGIN_DIR;
  const harnessMissing: SignInCheck = { ok: false, kind: "harness-missing", message: alertText("harness-missing", {}) };
  if (!existsSync(harnessSkillFile(pluginDir))) return harnessMissing;
  const cmd = sessionCommand("check", { repoRoot: opts.repoRoot, roundLogPath: "" }, { claudeBin: opts.claudeBin, pluginDir });
  const prompt = cmd.args[cmd.args.indexOf("-p") + 1] ?? "";
  const name = cmd.args[cmd.args.indexOf("--name") + 1] ?? "check";
  const timeoutMs = opts.timeoutMs ?? SESSION_TIME_LIMITS_MS.check;
  mkdirSync(join(opts.stateDir, "steps"), { recursive: true });
  const outFile = join(opts.stateDir, "steps", "check.log");
  const fd = openSync(outFile, "w");
  let child: ChildProcess;
  try {
    child = spawn(cmd.cmd, cmd.args, { cwd: cmd.cwd, env: cmd.env, detached: true, stdio: ["ignore", fd, fd] });
  } catch (e) {
    closeSync(fd);
    return { ok: false, kind: "failed", message: `The Claude check could not start (${e instanceof Error ? e.message : String(e)}).` };
  }
  closeSync(fd);
  logCommand(opts.stateDir, child.pid, "check", `${cmd.cmd} -p <prompt: ${prompt.length} chars> --max-turns 1 --name ${name}`);
  const pid = child.pid;
  let timedOut = false;
  const timer = pid === undefined ? undefined : setTimeout(() => {
    timedOut = true;
    killGroup(pid, KILL_GRACE_MS);
  }, timeoutMs);
  const done = await new Promise<{ code: number | null; error?: string }>((res) => {
    child.once("error", (e) => res({ code: null, error: e.message }));
    child.once("exit", (code) => res({ code }));
  });
  if (timer) clearTimeout(timer);
  let output = "";
  try {
    output = readFileSync(outFile, "utf8");
  } catch {
    // no output
  }
  if (done.error) return { ok: false, kind: "failed", message: `The Claude check could not start (${done.error}).` };
  const answer = classifySessionAnswer(output, { exitCode: done.code });
  if (answer.kind === "signed-out") return { ok: false, kind: "signed-out", message: alertText("signed-out", {}) };
  if (answer.kind === "out-of-usage") {
    return { ok: false, kind: "out-of-usage", resetAt: answer.resetAt, message: alertText("out-of-usage", { resetAt: answer.resetAt }) };
  }
  if (timedOut) return { ok: false, kind: "failed", message: "The Claude check took too long and was stopped, so I cannot tell if Claude is signed in." };
  if (done.code !== 0) return { ok: false, kind: "failed", message: `The Claude check did not finish well (it exited with status ${done.code}), so I cannot tell if Claude is signed in.` };
  return checkAnswerSaysOk(output) ? { ok: true } : harnessMissing;
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Command line

const VALUE_OPTIONS = [
  "--state-dir", "--round-log", "--features", "--evidence-dir", "--claude-bin", "--runner-cmd", "--test-server-cmd", "--alert-to-file",
  "--round", "--max-rounds", "--resume-run", "--resume-from", "--start-at", "--milestone", "--feature", "--real-url", "--plugin-dir", "--repo-root", "--runner-limit-ms", "--session-limit-ms", "--stop-wait-ms", "--test-projects-file", "--test-jobs-dir", "--red-tests-dir",
];

/** The --resume-run start: the run folder must hold a diagnosis.json; its fault_stage feeds the resume decision (null when unknown). */
export function resumeRunFor(cfg: Pick<StepsConfig, "repoRoot" | "evidenceDir">, runId: string): { runId: string; faultStage: string | null } {
  const folder = runFolderFor(cfg, runId);
  const file = join(isAbsolute(folder) ? folder : join(cfg.repoRoot, folder), "diagnosis.json");
  if (!existsSync(file)) throw new Error(`--resume-run ${runId}: no diagnosis.json at ${file}`);
  const j = JSON.parse(readFileSync(file, "utf8")) as { fault_stage?: unknown };
  return { runId, faultStage: parseFaultStage(j.fault_stage) };
}

/** FR230 (1): sha256 over the entry file and every local file it reaches through relative imports, only inside root (default server/). */
export function driverCodeFingerprint(entry: string, root: string = SERVER_DIR): string {
  const rootAbs = resolve(root);
  const inside = (f: string) => f.startsWith(rootAbs + "/");
  const seen = new Set<string>();
  const queue = [resolve(entry)];
  for (let file = queue.pop(); file !== undefined; file = queue.pop()) {
    if (seen.has(file) || !inside(file) || !existsSync(file)) continue;
    seen.add(file);
    const text = readFileSync(file, "utf8");
    for (const m of text.matchAll(/(?:from|import)\s*["'](\.{1,2}\/[^"']*)["']/g)) {
      const base = resolve(dirname(file), m[1]);
      for (const cand of [base, `${base}.ts`, join(base, "index.ts")]) {
        if (cand.endsWith(".ts") && existsSync(cand) && inside(cand)) {
          queue.push(cand);
          break;
        }
      }
    }
  }
  const hash = createHash("sha256");
  for (const file of [...seen].sort()) hash.update(`${relative(rootAbs, file)}\n${readFileSync(file, "utf8")}\n`);
  return hash.digest("hex");
}

/** FR230 (1): the arguments of the fresh copy: every other option kept, the old position options replaced by the loop's current place. */
export function freshCopyArgs(originalArgs: string[], o: { feature: string; round: number; resumeFrom?: string }): string[] {
  const drop = ["--feature", "--round", "--start-at", "--milestone", "--resume-run", "--resume-from"];
  const out: string[] = [];
  for (let i = 0; i < originalArgs.length; i++) {
    if (drop.includes(originalArgs[i])) {
      i++;
      continue;
    }
    out.push(originalArgs[i]);
  }
  out.push("--feature", o.feature, "--round", String(o.round));
  if (o.resumeFrom) out.push("--resume-from", o.resumeFrom);
  return out;
}

/** The run start from the command line: --feature alone, or --feature with --resume-from (a resumed first run). */
export function runStartFromArgs(values: Map<string, string>): Extract<DriverStart, { at: "run" }> | undefined {
  const feature = values.get("--feature");
  const resumeFrom = values.get("--resume-from");
  if (resumeFrom && !feature) throw new Error("--resume-from needs --feature");
  if (resumeFrom && values.get("--start-at") === "build") throw new Error("--resume-from cannot be used with --start-at build");
  if (!feature) return undefined;
  return { at: "run", feature, ...(resumeFrom ? { resumeFrom } : {}) };
}

export function parseArgs(argv: string[]): { values: Map<string, string>; noRealUrl: boolean } {
  const values = new Map<string, string>();
  for (let i = 0; i < argv.length; i++) {
    if (VALUE_OPTIONS.includes(argv[i]) && i + 1 < argv.length) values.set(argv[i], argv[++i]);
  }
  return { values, noRealUrl: argv.includes("--no-real-url") };
}

function pidAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function readPid(file: string): number | undefined {
  try {
    const n = Number(readFileSync(file, "utf8").trim());
    return Number.isInteger(n) && n > 0 ? n : undefined;
  } catch {
    return undefined;
  }
}

export function paths(argv: string[]) {
  const { values, noRealUrl } = parseArgs(argv);
  const repoRoot = resolve(values.get("--repo-root") ?? REPO_ROOT);
  const at = (name: string, fallback: string) => resolve(repoRoot, values.get(name) ?? fallback);
  const stateDir = at("--state-dir", ".harness/evidence/e2e/driver");
  const num = (name: string) => (values.has(name) ? Number(values.get(name)) : undefined);
  const cfg: StepsConfig = {
    repoRoot,
    serverDir: SERVER_DIR,
    stateDir,
    evidenceDir: at("--evidence-dir", ".harness/evidence/e2e"),
    roundLogPath: at("--round-log", ".harness/evidence/e2e/round-log.md"),
    featuresPath: at("--features", ".harness/e2e/test-features.json"),
    claudeBin: values.get("--claude-bin") ?? join(homedir(), ".local", "bin", "claude"),
    pluginDir: values.get("--plugin-dir") ?? DEFAULT_PLUGIN_DIR,
    runnerCmd: (values.get("--runner-cmd") ?? "bun run scripts/e2e-runner.ts").split(/\s+/).filter(Boolean),
    testServerCmd: (values.get("--test-server-cmd") ?? "bun run scripts/test-server.ts").split(/\s+/).filter(Boolean),
    realUrl: noRealUrl ? undefined : (values.get("--real-url") ?? DEFAULT_REAL_URL),
    runnerLimitMs: num("--runner-limit-ms"),
    sessionLimitMs: num("--session-limit-ms"),
    testProjectsFile: values.has("--test-projects-file") ? resolve(values.get("--test-projects-file")!) : testServerPaths(defaultTestHome()).projectsFile,
    testJobsDir: values.has("--test-jobs-dir") ? resolve(values.get("--test-jobs-dir")!) : testServerPaths(defaultTestHome()).jobs,
    planRepliesDir: at("--plan-replies-dir", "server/fixtures/plan-replies"),
    redTestsDir: at("--red-tests-dir", "server/fixtures/red-tests"),
  };
  return {
    values,
    cfg,
    pidFile: join(stateDir, "driver.pid"),
    stopFile: join(stateDir, "stop-request"),
    stopWaitMs: num("--stop-wait-ms") ?? 60_000,
  };
}

async function start(argv: string[]): Promise<number> {
  const p = paths(argv);
  const existing = readPid(p.pidFile);
  if (existing !== undefined && pidAlive(existing)) {
    console.log(`driver already running: pid ${existing}`);
    return 1;
  }
  mkdirSync(p.cfg.stateDir, { recursive: true });
  const check = await signInCheck({ claudeBin: p.cfg.claudeBin, pluginDir: p.cfg.pluginDir, repoRoot: p.cfg.repoRoot, stateDir: p.cfg.stateDir });
  if (!check.ok) {
    console.log(check.message);
    const alertTo = p.values.get("--alert-to-file");
    const sent = await sendAlert(check.message, alertTo ? { toFile: alertTo } : {});
    console.log(`alert ${sent.ok ? "sent" : "not sent"} via ${sent.channel}: ${sent.detail}`);
    if (check.kind === "harness-missing") {
      const reason = "the harness plugin folder has no implement skill, or the check session did not report harness:implement";
      writeFileSync(join(p.cfg.stateDir, "outcome.json"), JSON.stringify({ kind: "harness-missing", reason }, null, 2) + "\n");
    }
    return 1;
  }
  for (const f of ["stop-request", "outcome.json", "current-step.json"]) rmSync(join(p.cfg.stateDir, f), { force: true });
  const pid = spawnDriverCopy(p.cfg.stateDir, p.pidFile, argv);
  if (pid === undefined) {
    console.log("driver could not be started");
    return 1;
  }
  console.log(`driver started: pid ${pid}`);
  return 0;
}

/** Starts `run` as a detached child writing to <state-dir>/driver.log, writes the pid file with the child's pid and records the command. */
function spawnDriverCopy(stateDir: string, pidFile: string, argv: string[]): number | undefined {
  const logFd = openSync(join(stateDir, "driver.log"), "a");
  const child = spawn(process.execPath, ["run", "scripts/e2e-driver.ts", "run", ...argv], {
    cwd: SERVER_DIR,
    detached: true,
    stdio: ["ignore", logFd, logFd],
  });
  child.unref();
  closeSync(logFd);
  if (child.pid === undefined) return undefined;
  writeFileSync(pidFile, `${child.pid}\n`);
  logCommand(stateDir, child.pid, "driver", `${process.execPath} run scripts/e2e-driver.ts run ${argv.join(" ")}`);
  return child.pid;
}

async function run(argv: string[]): Promise<number> {
  const p = paths(argv);
  const { cfg, values } = p;
  mkdirSync(cfg.stateDir, { recursive: true });
  const log = (line: string) => console.log(`${iso()} ${line}`);
  writeFileSync(p.pidFile, `${process.pid}\n`);
  const alertTo = values.get("--alert-to-file");
  const sendOwner = async (text: string) => {
    const r = await sendAlert(text, alertTo ? { toFile: alertTo } : {});
    log(`alert ${r.ok ? "sent" : "not sent"} via ${r.channel}: ${r.detail}`);
  };
  const sendUpdate = async (text: string) => {
    if (argv.includes("--practice-fail-updates")) {
      // Practice/test option only (M63zv-T3): makes every problem/fix update fail to send so the "not sent" path runs for real; stop alerts are unaffected.
      log("update not sent via practice: --practice-fail-updates");
      return { ok: false, detail: "the practice sender was told to fail" };
    }
    const r = await sendAlert(text, alertTo ? { toFile: alertTo } : {});
    log(`update ${r.ok ? "sent" : "not sent"} via ${r.channel}: ${r.detail}`);
    return { ok: r.ok, detail: r.detail };
  };
  let roundLogStarted = false;
  const startPrint = driverCodeFingerprint(import.meta.path);
  try {
    const caff = spawn("caffeinate", ["-i", "-s", "-w", String(process.pid)], { detached: true, stdio: "ignore" });
    caff.on("error", (e) => log(`caffeinate could not start: ${e.message}`));
    caff.unref();
    if (caff.pid !== undefined) {
      log(`caffeinate pid ${caff.pid}`);
      logCommand(cfg.stateDir, caff.pid, "caffeinate", `caffeinate -i -s -w ${process.pid}`);
    }

    const features = (JSON.parse(readFileSync(cfg.featuresPath, "utf8")).features as Array<{ name: string }>).map((f) => f.name);
    createRoundLog(cfg.roundLogPath);
    let stopFlag = false;
    const { steps, terminateCurrent } = createSteps(cfg);
    const onStop = () => {
      log("stop requested; ending the current step");
      stopFlag = true;
      terminateCurrent();
    };
    process.on("SIGTERM", onStop);
    process.on("SIGINT", onStop);

    const feature = values.get("--feature");
    let start: DriverStart | undefined;
    if (values.get("--start-at") === "build") {
      const milestone = values.get("--milestone");
      if (!milestone || !feature) throw new Error("--start-at build needs --milestone and --feature");
      const resumeRunId = values.get("--resume-run");
      start = { at: "build", milestone, feature, ...(resumeRunId ? { resumeRun: resumeRunFor(cfg, resumeRunId) } : {}) };
    } else if (values.has("--resume-run")) {
      throw new Error("--resume-run needs --start-at build");
    } else {
      start = runStartFromArgs(values);
    }
    const maxRoundsText = values.get("--max-rounds");
    const maxRounds = maxRoundsText === undefined ? undefined : Number(maxRoundsText);
    if (maxRounds !== undefined && (!Number.isInteger(maxRounds) || maxRounds < 1)) throw new Error(`--max-rounds needs a whole number of at least 1, not "${maxRoundsText}"`);
    roundLogStarted = true;
    const outcome: DriverOutcome = await runLoop({
      steps,
      roundLog: makeRoundLogSink(cfg.roundLogPath, log, (id) => `${runFolderFor(cfg, id)}/`),
      alert: sendOwner,
      update: sendUpdate,
      features,
      round: values.has("--round") ? Number(values.get("--round")) : undefined,
      maxRounds,
      start,
      passedBefore: passedFeatures(cfg.roundLogPath),
      fixesSinceRecheck: readRecheckCount(cfg.stateDir),
      onFixCount: (n) => writeRecheckCount(cfg.stateDir, n),
      codeChanged: () => driverCodeFingerprint(import.meta.path) !== startPrint,
      stopRequested: () => stopFlag || existsSync(p.stopFile),
      log,
    });
    writeFileSync(join(cfg.stateDir, "outcome.json"), JSON.stringify(outcome, null, 2) + "\n");
    if (outcome.kind === "code-changed") {
      log("the driver's code changed since it started; starting a fresh copy");
      const freshArgs = freshCopyArgs(argv, { feature: outcome.feature ?? features[0], round: outcome.round, resumeFrom: outcome.resumeFrom });
      const pid = spawnDriverCopy(cfg.stateDir, p.pidFile, freshArgs);
      if (pid === undefined) throw new Error("the fresh copy of the driver could not be started");
      log(`fresh copy started: pid ${pid}`);
      return 0;
    }
    log(`loop ended: ${outcome.kind}: ${outcome.reason}`);
    rmSync(p.pidFile, { force: true });
    return 0;
  } catch (e) {
    const reason = e instanceof Error ? e.message : String(e);
    log(`driver failed: ${reason}`);
    writeFileSync(join(cfg.stateDir, "outcome.json"), JSON.stringify({ kind: "driver-error", reason }, null, 2) + "\n");
    try {
      if (roundLogStarted) endRoundLog(cfg.roundLogPath, `driver error: ${reason}`, iso());
    } catch (err) {
      log(`round log end failed: ${err instanceof Error ? err.message : String(err)}`);
    }
    try {
      const note = reason.length <= 200 ? reason : `${reason.slice(0, 197).trimEnd()}...`;
      await sendOwner(`The test loop stopped because of an unexpected problem in the driver itself. Last note: ${note}. Can you take a look?`);
    } catch (err) {
      log(`alert failed: ${err instanceof Error ? err.message : String(err)}`);
    }
    rmSync(p.pidFile, { force: true });
    return 1;
  }
}

async function check(argv: string[]): Promise<number> {
  const p = paths(argv);
  const r = await signInCheck({ claudeBin: p.cfg.claudeBin, pluginDir: p.cfg.pluginDir, repoRoot: p.cfg.repoRoot, stateDir: p.cfg.stateDir });
  console.log(r.ok ? "signed in" : r.message);
  if (r.ok) console.error("harness:implement visible"); // stderr: stdout stays exactly `signed in`
  return r.ok ? 0 : 1;
}

async function stop(argv: string[]): Promise<number> {
  const p = paths(argv);
  mkdirSync(p.cfg.stateDir, { recursive: true });
  writeFileSync(p.stopFile, `${iso()}\n`);
  const pid = readPid(p.pidFile);
  if (pid === undefined || !pidAlive(pid)) {
    rmSync(p.pidFile, { force: true });
    console.log("driver not running");
    return 0;
  }
  process.kill(pid, "SIGTERM");
  const end = Date.now() + p.stopWaitMs;
  for (; pidAlive(pid) && Date.now() < end; ) await Bun.sleep(200);
  if (pidAlive(pid)) {
    console.log(`driver still running: pid ${pid}`);
    return 1;
  }
  console.log("driver stopped");
  return 0;
}

function status(argv: string[]): number {
  const p = paths(argv);
  const pid = readPid(p.pidFile);
  if (pid === undefined || !pidAlive(pid)) {
    let last = "";
    try {
      const o = JSON.parse(readFileSync(join(p.cfg.stateDir, "outcome.json"), "utf8"));
      last = ` (last outcome: ${o.kind}: ${o.reason})`;
    } catch {
      // no outcome yet
    }
    console.log(`not running${last}`);
    return 0;
  }
  let step = "no step recorded yet";
  try {
    const s = JSON.parse(readFileSync(join(p.cfg.stateDir, "current-step.json"), "utf8")) as Record<string, unknown>;
    const { step: name, startedAt, driverPid: _d, ...rest } = s;
    const detail = Object.entries(rest).map(([k, v]) => `${k} ${v}`).join(", ");
    step = `${String(name)}${detail ? ` (${detail})` : ""} since ${String(startedAt)}`;
  } catch {
    // keep the default
  }
  console.log(`running: pid ${pid}, current step: ${step}`);
  return 0;
}

if (import.meta.main) {
  const [command, ...rest] = process.argv.slice(2);
  const handlers: Record<string, (argv: string[]) => number | Promise<number>> = { start, run, stop, status, check };
  const handler = handlers[command ?? ""];
  if (!handler) {
    console.error("usage: e2e-driver.ts <start|run|stop|status|check> [options]");
    process.exit(1);
  }
  process.exit(await handler(rest));
}
