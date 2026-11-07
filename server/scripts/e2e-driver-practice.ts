/**
 * Practice run of the loop driver (M63zs-T5; evidence for M63zs-AC1, AC2, AC3, AC5). It starts the driver through its own documented
 * `start` command (and, in one scenario, its `stop` command) in five planted scenarios, with FAKE steps only: a fake `claude`, a fake
 * runner and a fake test-server control from scripts/fixtures/e2e-driver-practice/. No model, no live run, no real or test server,
 * no contact with 127.0.0.1:7789, and alerts go only to each scenario's alerts file (--alert-to-file), never to the phone.
 *
 * Usage (from server/):
 *   bun run scripts/e2e-driver-practice.ts [--out-dir <folder>]
 * Default output folder: <repo root>/.harness/evidence/e2e/practice/. Each scenario gets its own sub-folder holding the driver's state
 * dir (outcome.json, commands.log, driver.log, steps/), round-log.md, alerts.txt and its small fake repo (repo/), and the folder gets
 * summary.md and results.json. Exit 0 only when all five scenarios match their expected outcome.
 *
 * Scenarios: full, update-not-sent, no-fix, failed-twice, stop-command (see SCENARIOS). "full" and "update-not-sent" also prove the
 * problem/fix phone updates (M63zv, FR142): sent in order before the end alert and noted "sent" in the round log, or noted "not sent"
 * when the driver is started with its practice-only --practice-fail-updates option.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const SERVER_DIR = resolve(import.meta.dir, "..");
const REPO_ROOT = resolve(SERVER_DIR, "..");
const FIXTURES = join(import.meta.dir, "fixtures", "e2e-driver-practice");
const JUDGEMENT = ["diagnose", "plan-fix", "build", "review"];
const DELAY_MS = 500;

interface Scenario {
  name: string;
  description: string;
  features: string[];
  scenario: Record<string, unknown>;
  expectedKind: string;
  expectedSteps: string[];
  expectedJudgementSteps: number;
  alertContains: string;
  /** Call the driver's `stop` command while a diagnose session is running. */
  stopWhileDiagnosing?: boolean;
  /** Start the driver with the practice-only --practice-fail-updates option, so every problem/fix update fails to send. */
  failUpdates?: boolean;
}

const SCENARIOS: Scenario[] = [
  {
    name: "full",
    description: "pass, fail, diagnose, plan the fix, build (REVIEW), review (DONE), restart with move-aside, then three passes in a row",
    features: ["practice-a", "practice-b", "practice-c"],
    scenario: { delayMs: DELAY_MS, milestone: "P1", runs: ["pass", "fail", "pass", "pass", "pass"] },
    expectedKind: "end-condition",
    expectedSteps: ["run:pass", "run:fail", "diagnose", "plan-fix", "build", "review", "restart", "run:pass", "run:pass", "run:pass", "end"],
    expectedJudgementSteps: 4,
    alertContains: "all three tests passed",
  },
  {
    name: "update-not-sent",
    description: "same as full, but the problem and fix updates fail to send (practice-only driver option); the loop carries on and ends the same way",
    features: ["practice-a", "practice-b", "practice-c"],
    scenario: { delayMs: DELAY_MS, milestone: "P1", runs: ["pass", "fail", "pass", "pass", "pass"] },
    expectedKind: "end-condition",
    expectedSteps: ["run:pass", "run:fail", "diagnose", "plan-fix", "build", "review", "restart", "run:pass", "run:pass", "run:pass", "end"],
    expectedJudgementSteps: 4,
    alertContains: "all three tests passed",
    failUpdates: true,
  },
  {
    name: "no-fix",
    description: "first run fails; the diagnosis proposes no fix, so the driver stops",
    features: ["practice-a", "practice-b", "practice-c"],
    scenario: { delayMs: DELAY_MS, runs: ["fail"], diagnose: { fixProposed: false } },
    expectedKind: "no-fix",
    expectedSteps: ["run:fail", "diagnose", "end"],
    expectedJudgementSteps: 1,
    alertContains: "could not find a fix",
  },
  {
    name: "failed-twice",
    description: "first run fails; the diagnose session crashes twice, so the driver stops",
    features: ["practice-a", "practice-b", "practice-c"],
    scenario: { delayMs: DELAY_MS, runs: ["fail"], diagnose: { crashTimes: 2 } },
    expectedKind: "failed-twice",
    expectedSteps: ["run:fail", "diagnose", "diagnose", "end"],
    expectedJudgementSteps: 2,
    alertContains: "failed to finish twice",
  },
  {
    name: "stop-command",
    description: "first run fails; while the diagnose session runs long, the driver's stop command is called",
    features: ["practice-a", "practice-b", "practice-c"],
    scenario: { delayMs: DELAY_MS, runs: ["fail"], diagnose: { sleepMs: 120_000 } },
    expectedKind: "stop-requested",
    expectedSteps: ["run:fail", "diagnose", "end"],
    expectedJudgementSteps: 1,
    alertContains: "stopped the loop as you asked",
    stopWhileDiagnosing: true,
  },
];

export interface ScenarioResult {
  name: string;
  ok: boolean;
  startShell: { pid: number; exitedWhileDriverAlive: boolean; shellAliveAfterExit: boolean; driverAliveAtShellExit: boolean };
  driverPid: number;
  caffeinateSeen: boolean;
  caffeinateLine: string;
  stepOrder: string[];
  judgementSteps: number;
  judgementPids: number;
  /** The stop alerts (one per scenario). */
  alerts: string[];
  /** The information-only problem/fix phone updates (FR142), which go to the same alerts file but are not stop alerts. */
  updates: string[];
  /** Every line of alerts.txt in the order it was written, tagged "problem", "fix" or "alert" (an update's kind follows its order among the updates). */
  alertOrder: string[];
  /** The round log's "- Phone update (problem|fix): ..." lines on the failed run's entry. */
  updateNotes: string[];
  outcomeKind: string;
  has7789: boolean;
  stopOutput?: string;
  problems: string[];
}

const alive = (pid: number): boolean => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

/**
 * True when an alerts-file line is an information-only problem/fix update rather than a stop alert (FR142 (4)-(5)): its text is
 * either one of the practice fixture's phone_update texts (they all start "Practice: ") or the driver core's fallback update wording.
 * Stop alerts never start that way (the core's "A test failed" stop alerts go on with " on the" or ",", never ":").
 */
export function isUpdateLine(line: string): boolean {
  const text = line.slice(line.indexOf("\t") + 1);
  return (
    text.startsWith("Practice: ") ||
    /^A test failed: .* The cause is written up in the round log\.$/.test(text) ||
    /^A fix for .* has been planned and is being built now\. The same test runs again once it is done\.$/.test(text)
  );
}

const read = (file: string): string => (existsSync(file) ? readFileSync(file, "utf8") : "");

/** The "- Phone update (problem|fix): ..." lines of the round-log entry that holds the failed run (`- Result: fail`). */
export function failedRunUpdateNotes(roundLog: string): string[] {
  const entries = roundLog.split(/^(?=## Run \d+$)/m);
  const failed = entries.find((e) => /^- Result: fail/m.test(e)) ?? "";
  return failed.split("\n").filter((l) => /^- Phone update \((problem|fix)\): /.test(l));
}

/** The shell's own start command, as documented in the driver's header; the options point everything at the scenario folder. */
function driverOptions(dir: string, failUpdates = false): string[] {
  const repo = join(dir, "repo");
  return [
    "--repo-root", repo,
    "--state-dir", dir,
    "--round-log", join(dir, "round-log.md"),
    "--evidence-dir", join(repo, "runs"),
    "--features", join(repo, "features.json"),
    "--claude-bin", join(FIXTURES, "claude"),
    "--runner-cmd", `${join(FIXTURES, "runner")} --scenario ${join(repo, "scenario.json")}`,
    "--test-server-cmd", `${join(FIXTURES, "test-server")} --dir ${join(dir, "test-server")}`,
    "--alert-to-file", join(dir, "alerts.txt"),
    "--no-real-url",
    "--session-limit-ms", "60000",
    "--runner-limit-ms", "60000",
    "--stop-wait-ms", "30000",
    ...(failUpdates ? ["--practice-fail-updates"] : []),
  ];
}

function prepare(dir: string, s: Scenario): void {
  rmSync(dir, { recursive: true, force: true });
  const repo = join(dir, "repo");
  mkdirSync(join(repo, ".harness"), { recursive: true });
  writeFileSync(join(repo, "features.json"), JSON.stringify({ features: s.features.map((name) => ({ name })) }, null, 2) + "\n");
  writeFileSync(join(repo, ".harness", "state.json"), JSON.stringify({ milestones: [] }) + "\n");
  writeFileSync(join(repo, "scenario.json"), JSON.stringify(s.scenario, null, 2) + "\n");
  // The driver checks the branch before every step; the practice repo is on its own branch with one empty commit.
  const git = (...args: string[]) => spawnSync("git", ["-c", "user.name=practice", "-c", "user.email=practice@example.invalid", ...args], { cwd: repo });
  git("init", "-q", "-b", "practice");
  git("commit", "-q", "--allow-empty", "-m", "practice start");
}

function psLines(): string[] {
  return spawnSync("ps", ["-axo", "pid=,command="], { encoding: "utf8" }).stdout.split("\n");
}

async function waitFor(test: () => boolean, ms: number, step = 100): Promise<boolean> {
  const end = Date.now() + ms;
  for (; Date.now() < end; await Bun.sleep(step)) if (test()) return true;
  return test();
}

function parseRoundLog(text: string): string[] {
  const order: string[] = [];
  let ended = "";
  for (const line of text.split("\n")) {
    const result = /^- Result: (pass|fail)/.exec(line);
    const step = /^- Step: (\S+) attempt \d+/.exec(line);
    const end = /^- Loop ended \(last entry only\): (.+)$/.exec(line);
    if (result) order.push(`run:${result[1]}`);
    else if (step) order.push(step[1]);
    else if (end && end[1].trim() !== "-") ended = end[1];
  }
  if (ended) order.push("end");
  return order;
}

async function runScenario(outDir: string, s: Scenario): Promise<ScenarioResult> {
  const dir = join(outDir, s.name);
  prepare(dir, s);
  const problems: string[] = [];
  const options = driverOptions(dir, s.failUpdates);
  const quote = (a: string) => `'${a.replace(/'/g, "'\\''")}'`;
  const shellCommand = (verb: string) => `bun run scripts/e2e-driver.ts ${verb} ${options.map(quote).join(" ")}; exit 0`;

  const shell = Bun.spawn(["sh", "-c", shellCommand("start")], { cwd: SERVER_DIR, stdin: "ignore", stdout: "pipe", stderr: "pipe" });
  const shellPid = shell.pid;
  const startOut = (await new Response(shell.stdout).text()) + (await new Response(shell.stderr).text());
  await shell.exited;
  const driverPid = Number(/driver started: pid (\d+)/.exec(startOut)?.[1] ?? 0);
  const shellAliveAfterExit = alive(shellPid);
  const driverAliveAtShellExit = driverPid > 0 && alive(driverPid);
  if (!driverPid) problems.push(`start printed no driver pid: ${startOut.trim()}`);

  let caffeinateLine = "";
  let stopOutput: string | undefined;
  try {
    const sawCaffeinate = () => {
      caffeinateLine = psLines().find((l) => new RegExp(`caffeinate -i -s -w ${driverPid}\\s*$`).test(l.trim()))?.trim() ?? "";
      return caffeinateLine !== "";
    };
    await waitFor(() => sawCaffeinate() || !alive(driverPid), 15_000, 50);

    if (s.stopWhileDiagnosing) {
      const diagnosing = () => /step diagnose/.test(read(join(dir, "repo", "practice-claude.log"))) && /"step":"diagnose"/.test(read(join(dir, "current-step.json")));
      if (!(await waitFor(diagnosing, 60_000))) problems.push("the diagnose step never started, so stop was not called");
      else {
        const stop = Bun.spawn(["sh", "-c", shellCommand("stop")], { cwd: SERVER_DIR, stdin: "ignore", stdout: "pipe", stderr: "pipe" });
        stopOutput = ((await new Response(stop.stdout).text()) + (await new Response(stop.stderr).text())).trim();
        await stop.exited;
      }
    }

    const finished = await waitFor(() => existsSync(join(dir, "outcome.json")) && !alive(driverPid), 120_000, 200);
    if (!finished) problems.push("the driver did not finish within 120 s");
  } finally {
    if (driverPid > 0 && alive(driverPid)) {
      for (const target of [-driverPid, driverPid]) {
        try {
          process.kill(target, "SIGKILL");
        } catch {
          // already gone
        }
      }
    }
    rmSync(join(dir, "repo", ".git"), { recursive: true, force: true });
  }

  const outcome = existsSync(join(dir, "outcome.json")) ? JSON.parse(read(join(dir, "outcome.json"))) : {};
  const stepOrder = parseRoundLog(read(join(dir, "round-log.md")));
  const commands = read(join(dir, "commands.log")).split("\n").filter(Boolean).map((l) => l.split("\t"));
  const judgementPids = new Set(commands.filter((c) => JUDGEMENT.includes(c[2])).map((c) => c[1])).size;
  const judgementSteps = stepOrder.filter((x) => JUDGEMENT.includes(x)).length;
  const alertLines = read(join(dir, "alerts.txt")).split("\n").filter(Boolean);
  const alerts = alertLines.filter((l) => !isUpdateLine(l));
  const updates = alertLines.filter(isUpdateLine);
  const updateNotes = failedRunUpdateNotes(read(join(dir, "round-log.md")));
  const kinds = ["problem", "fix"];
  let seenUpdates = 0;
  const alertOrder = alertLines.map((l) => (isUpdateLine(l) ? (kinds[seenUpdates++] ?? "update") : "alert"));
  const has7789 = read(join(dir, "commands.log")).includes("7789") || read(join(dir, "driver.log")).includes("7789");
  const result: ScenarioResult = {
    name: s.name,
    ok: false,
    startShell: {
      pid: shellPid,
      exitedWhileDriverAlive: !shellAliveAfterExit && driverAliveAtShellExit,
      shellAliveAfterExit,
      driverAliveAtShellExit,
    },
    driverPid,
    caffeinateSeen: caffeinateLine !== "",
    caffeinateLine,
    stepOrder,
    judgementSteps,
    judgementPids,
    alerts,
    updates,
    alertOrder,
    updateNotes,
    outcomeKind: String(outcome.kind ?? "none"),
    has7789,
    stopOutput,
    problems,
  };

  if (!result.startShell.exitedWhileDriverAlive) problems.push("the starting shell had not exited while the driver was alive");
  if (!result.caffeinateSeen) problems.push(`no "caffeinate -i -s -w ${driverPid}" process was seen`);
  if (result.outcomeKind !== s.expectedKind) problems.push(`outcome ${result.outcomeKind}, expected ${s.expectedKind}`);
  if (stepOrder.join(" > ") !== s.expectedSteps.join(" > ")) problems.push(`step order ${stepOrder.join(" > ")}, expected ${s.expectedSteps.join(" > ")}`);
  if (judgementSteps !== s.expectedJudgementSteps) problems.push(`${judgementSteps} judgement steps, expected ${s.expectedJudgementSteps}`);
  if (judgementPids !== judgementSteps) problems.push(`${judgementPids} distinct judgement pids for ${judgementSteps} judgement steps`);
  if (alerts.length !== 1) problems.push(`${alerts.length} alert lines, expected 1`);
  else if (!alerts[0].includes(s.alertContains)) problems.push(`alert does not contain "${s.alertContains}"`);
  if (s.name === "full") {
    const fixtureProblem = /Practice: the test stopped at a step that did not finish\./;
    const fixtureFix = /Practice: a small change will be made so that step finishes\./;
    if (alertOrder.join(" > ") !== "problem > fix > alert") problems.push(`alert order ${alertOrder.join(" > ")}, expected problem > fix > alert`);
    if (!fixtureProblem.test(updates[0] ?? "")) problems.push("the first update does not contain the diagnosis's phone_update text");
    if (!fixtureFix.test(updates[1] ?? "")) problems.push("the second update does not contain the plan's phone_update text");
    if (updates.some((u) => u.slice(u.indexOf("\t") + 1).includes("?"))) problems.push("an update contains a question mark");
    const sent = (kind: string) => updateNotes.filter((l) => l.startsWith(`- Phone update (${kind}): sent: `)).length;
    if (updateNotes.length !== 2 || sent("problem") !== 1 || sent("fix") !== 1) {
      problems.push(`round log has ${updateNotes.length} update notes (${updateNotes.join(" | ")}), expected one "sent" note each for problem and fix`);
    }
  }
  if (s.failUpdates) {
    const unsent = (kind: string) => updateNotes.filter((l) => l.startsWith(`- Phone update (${kind}): not sent: `)).length;
    if (updateNotes.length !== 2 || unsent("problem") !== 1 || unsent("fix") !== 1) {
      problems.push(`round log has ${updateNotes.length} update notes (${updateNotes.join(" | ")}), expected one "not sent" note each for problem and fix`);
    }
    if (updates.length !== 0) problems.push(`${updates.length} update lines reached alerts.txt, expected none`);
  }
  if (has7789) problems.push("a command line or the driver log contains 7789");
  if (s.stopWhileDiagnosing && !/driver stopped/.test(stopOutput ?? "")) problems.push(`stop printed: ${stopOutput ?? "nothing"}`);
  if (existsSync(join(dir, "driver.pid"))) problems.push("driver.pid was left behind");
  result.ok = problems.length === 0;
  return result;
}

function summary(results: ScenarioResult[], at: string): string {
  const lines = [
    "# Driver practice run (M63zs-T5)",
    "",
    `Run at ${at}. Fake steps only (fake claude, runner and test-server control); alerts went to each scenario's alerts.txt, nothing was sent to a phone; the real server and the test server were not contacted.`,
    "Evidence for M63zs-AC1 (background start, shell gone), AC2 (stop and the ordered steps), AC3 (keep-awake), AC5 (a fresh process per judgement step).",
    "",
    `Overall: ${results.every((r) => r.ok) ? "PASS, all five scenarios matched" : "FAIL"}`,
    "",
  ];
  for (const r of results) {
    const s = SCENARIOS.find((x) => x.name === r.name)!;
    lines.push(
      `## ${r.name}: ${r.ok ? "PASS" : "FAIL"}`,
      "",
      s.description,
      "",
      `- Starting shell pid ${r.startShell.pid}: exited at once, driver pid ${r.driverPid} still alive at that moment (kill -0): ${r.startShell.exitedWhileDriverAlive ? "yes" : "NO"} (shell alive after exit: ${r.startShell.shellAliveAfterExit}, driver alive: ${r.startShell.driverAliveAtShellExit}).`,
      `- Keep-awake process seen in ps while the driver ran: ${r.caffeinateSeen ? `yes, \`${r.caffeinateLine}\`` : "NO"}.`,
      `- Order of steps (round log): ${r.stepOrder.join(" > ")}.`,
      `- Judgement steps: ${r.judgementSteps}; distinct judgement-step pids in commands.log: ${r.judgementPids} (${r.judgementSteps === r.judgementPids ? "equal, one fresh process each" : "NOT equal"}).`,
      `- Alert lines (${r.alerts.length}):`,
      ...r.alerts.map((a) => `  - ${a}`),
      `- Problem/fix update lines, not stop alerts (${r.updates.length}):`,
      ...r.updates.map((u) => `  - ${u}`),
      `- Round-log phone update notes on the failed run (${r.updateNotes.length}):`,
      ...r.updateNotes.map((n) => `  - ${n}`),
      `- Order of lines in alerts.txt: ${r.alertOrder.join(" > ") || "none"}.`,
      `- outcome.json kind: ${r.outcomeKind} (expected ${s.expectedKind}).`,
      `- A command line in commands.log or driver.log contains 7789: ${r.has7789 ? "YES" : "no"}.`,
    );
    if (r.stopOutput !== undefined) lines.push(`- The driver's stop command printed: ${r.stopOutput}`);
    if (r.problems.length) lines.push("- Problems:", ...r.problems.map((p) => `  - ${p}`));
    lines.push("");
  }
  return lines.join("\n");
}

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

if (import.meta.main) {
  const outDir = resolve(arg("--out-dir") ?? join(REPO_ROOT, ".harness", "evidence", "e2e", "practice"));
  mkdirSync(outDir, { recursive: true });
  const results: ScenarioResult[] = [];
  for (const s of SCENARIOS) {
    const r = await runScenario(outDir, s);
    results.push(r);
    console.log(`${r.ok ? "PASS" : "FAIL"} ${r.name}${r.problems.length ? `: ${r.problems.join("; ")}` : ""}`);
  }
  writeFileSync(join(outDir, "results.json"), JSON.stringify({ scenarios: results }, null, 2) + "\n");
  writeFileSync(join(outDir, "summary.md"), summary(results, new Date().toISOString()));
  console.log(`summary: ${join(outDir, "summary.md")}`);
  process.exit(results.every((r) => r.ok) ? 0 : 1);
}
