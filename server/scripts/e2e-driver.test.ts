import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createSteps, makeRoundLogSink, paths, runFolderFor, signInCheck, type StepsConfig } from "./e2e-driver";

/** M63zs-T4 / FR141: the driver command's real steps and its start / status / stop lifecycle, with tiny fake executables only. */

const SERVER_DIR = resolve(import.meta.dir, "..");
let T: string;
let repo: string;
let plugin: string;

function exe(name: string, body: string): string {
  const p = join(T, name);
  writeFileSync(p, `#!/bin/sh\n${body}\n`);
  chmodSync(p, 0o755);
  return p;
}

function git(...args: string[]): string {
  const r = Bun.spawnSync(["git", "-c", "user.email=t@t", "-c", "user.name=t", ...args], { cwd: repo });
  return r.stdout.toString().trim();
}

/** Fake runner: records its arguments, makes the run folder named by --out-dir, prints a PASS/FAIL line and exits with the given code (or sleeps). */
function fakeRunner(mode: "0" | "1" | "2" | "sleep", extraReport = ""): string {
  return exe(
    "runner",
    `echo "$@" >> ${T}/runner-args
prev=""
out=""
for a in "$@"; do
  if [ "$prev" = "--out-dir" ]; then out="$a"; fi
  prev="$a"
done
${
  mode === "sleep"
    ? `echo $$ >> ${T}/sleep-pids\nexec sleep 30`
    : `mkdir -p "$out"
echo "- The owner's real server: ${extraReport || "never busy"}" > "$out/report.md"
if [ "${mode}" = "0" ]; then echo "PASS f: all good"; fi
if [ "${mode}" = "1" ]; then echo "FAIL f: it broke"; fi
exit ${mode}`
}`,
  );
}

function fakeTestServer(): string {
  return exe(
    "test-server",
    `echo "$@" >> ${T}/ts-calls
case "$1" in
  status) if [ -f ${T}/ts-running ]; then echo "running: pid 1, port 7799, home h"; else echo "not running: port 7799, home h"; fi ;;
  start) touch ${T}/ts-running; echo "started: pid 1, port 7799" ;;
  stop) rm -f ${T}/ts-running; echo "stopped" ;;
  move-aside) echo "moved: folder-x (entry)" ;;
esac
exit 0`,
  );
}

/** Fake claude: records its pid, then runs the given shell body. */
function fakeClaude(body: string): string {
  return exe("claude", `echo $$ >> ${T}/claude-pids\n${body}`);
}

function config(over: Partial<StepsConfig> = {}): StepsConfig {
  return {
    repoRoot: repo,
    serverDir: SERVER_DIR,
    stateDir: join(T, "state"),
    evidenceDir: join(repo, ".harness", "evidence", "e2e"),
    roundLogPath: join(repo, ".harness", "evidence", "e2e", "round-log.md"),
    featuresPath: join(repo, "features.json"),
    claudeBin: over.claudeBin ?? fakeClaude("exit 0"),
    runnerCmd: over.runnerCmd ?? [fakeRunner("0")],
    testServerCmd: over.testServerCmd ?? [fakeTestServer()],
    realUrl: "http://127.0.0.1:7789",
    pluginDir: plugin,
    ...over,
  };
}

function runFolder(id: string): string {
  const p = join(repo, ".harness", "evidence", "e2e", id);
  mkdirSync(p, { recursive: true });
  return p;
}

function setStatus(id: string, status: string): void {
  writeFileSync(join(repo, ".harness", "state.json"), JSON.stringify({ milestones: { [id]: { id, status } } }));
}

beforeEach(() => {
  T = mkdtempSync(join(tmpdir(), "e2e-driver-test-"));
  repo = join(T, "repo");
  plugin = join(T, "plugin");
  mkdirSync(join(plugin, "skills", "implement"), { recursive: true });
  writeFileSync(join(plugin, "skills", "implement", "SKILL.md"), "# implement\n");
  mkdirSync(join(repo, ".harness"), { recursive: true });
  writeFileSync(join(repo, "features.json"), JSON.stringify({ features: [{ name: "f1" }, { name: "f2" }] }));
  git("init", "-q", "-b", "work");
  git("commit", "-q", "--allow-empty", "-m", "first");
});

afterEach(() => {
  for (const f of ["sleep-pids", "claude-pids"]) {
    if (!existsSync(join(T, f))) continue;
    for (const pid of readFileSync(join(T, f), "utf8").split("\n").filter(Boolean)) {
      try {
        process.kill(Number(pid), "SIGKILL");
      } catch {
        // already gone
      }
    }
  }
  const pidFile = join(T, "state", "driver.pid");
  if (existsSync(pidFile)) {
    try {
      process.kill(Number(readFileSync(pidFile, "utf8").trim()), "SIGKILL");
    } catch {
      // already gone
    }
  }
  rmSync(T, { recursive: true, force: true });
});

describe("run step", () => {
  it("maps runner exit 0 to a finished pass, with the new run folder as run id and the commit before the run", async () => {
    const { steps } = createSteps(config());
    const head = git("rev-parse", "HEAD");
    const r = await steps.run("f1");
    expect(r.finished).toBe(true);
    expect(r.result).toBe("pass");
    expect(r.codeCommit).toBe(head);
    expect(r.runId).toBeTruthy();
    expect(existsSync(join(repo, ".harness", "evidence", "e2e", r.runId!, "report.md"))).toBe(true);
    expect(r.runnerReason).toContain("PASS");
    expect(r.realServerBusy).toBe(false);
  });

  it("starts the test server when it is not running, and uses token files only", async () => {
    const { steps } = createSteps(config());
    await steps.run("f1");
    const calls = readFileSync(join(T, "ts-calls"), "utf8").trim().split("\n");
    expect(calls).toEqual(["status", "start"]);
    const args = readFileSync(join(T, "runner-args"), "utf8");
    expect(args).toContain("--token-file");
    expect(args).not.toContain("--token ");
    expect(args).toContain("--name f1");
    expect(args).toContain("--real-url http://127.0.0.1:7789");
    expect(args).toContain("--real-token-file");
  });

  it("maps runner exit 1 to a finished fail and reads real-server busy from the report", async () => {
    const { steps } = createSteps(config({ runnerCmd: [fakeRunner("1", "became busy during the run (job running, at 12:00)")] }));
    const r = await steps.run("f1");
    expect(r.finished).toBe(true);
    expect(r.result).toBe("fail");
    expect(r.realServerBusy).toBe(true);
  });

  it("maps any other runner exit to not finished", async () => {
    const { steps } = createSteps(config({ runnerCmd: [fakeRunner("2")] }));
    const r = await steps.run("f1");
    expect(r.finished).toBe(false);
    expect(r.reason).toContain("2");
  });

  it("maps the runner time limit to not finished", async () => {
    const { steps } = createSteps(config({ runnerCmd: [fakeRunner("sleep")], runnerLimitMs: 300 }));
    const r = await steps.run("f1");
    expect(r.finished).toBe(false);
    expect(r.reason).toContain("time limit");
  });

  it("with no real url, sends no real-server argument and no command line holds 7789", async () => {
    const { steps } = createSteps(config({ realUrl: undefined }));
    await steps.run("f1");
    await steps.diagnose("nope").catch(() => undefined);
    expect(readFileSync(join(T, "runner-args"), "utf8")).not.toContain("--real");
    expect(readFileSync(join(T, "state", "commands.log"), "utf8")).not.toContain("7789");
  });
});

describe("judgement steps", () => {
  const diagOk = (f: string) =>
    `echo "# d" > ${f}/diagnosis.md; echo '{"fix_proposed":true,"fix_kind":"code","real_server_busy":false}' > ${f}/diagnosis.json`;

  it("diagnose finished: reads diagnosis.json", async () => {
    const f = runFolder("run-a");
    const { steps } = createSteps(config({ claudeBin: fakeClaude(diagOk(f)) }));
    const r = await steps.diagnose("run-a");
    expect(r.finished).toBe(true);
    expect(r.fixProposed).toBe(true);
    expect(r.realServerBusy).toBe(false);
    expect(r.diagnosisPath).toBe(".harness/evidence/e2e/run-a/diagnosis.md");
  });

  it("diagnose returns the trimmed phone_update as update", async () => {
    const f = runFolder("run-a");
    const bin = fakeClaude(`echo "# d" > ${f}/diagnosis.md; echo '{"fix_proposed":true,"fix_kind":"code","real_server_busy":false,"phone_update":"  It stopped early.  "}' > ${f}/diagnosis.json`);
    const r = await createSteps(config({ claudeBin: bin })).steps.diagnose("run-a");
    expect(r).toMatchObject({ finished: true, update: "It stopped early." });
  });

  it("diagnose without a usable phone_update still finishes, with update undefined", async () => {
    for (const pu of ["", "7", ""]) {
      const f = runFolder("run-a");
      const body = pu === "7" ? `"phone_update":7` : `"phone_update":"   "`;
      const bin = fakeClaude(`echo "# d" > ${f}/diagnosis.md; echo '{"fix_proposed":true,"fix_kind":"code","real_server_busy":false,${body}}' > ${f}/diagnosis.json`);
      const r = await createSteps(config({ claudeBin: bin })).steps.diagnose("run-a");
      expect(r.finished).toBe(true);
      expect(r.update).toBeUndefined();
    }
    const f = runFolder("run-a");
    const r = await createSteps(config({ claudeBin: fakeClaude(diagOk(f)) })).steps.diagnose("run-a");
    expect(r.finished).toBe(true);
    expect(r.update).toBeUndefined();
  });

  it("planFix returns the phone_update as update; without one it still finishes", async () => {
    const f = runFolder("run-a");
    const withUp = fakeClaude(`echo '{"milestone":"M99","phone_update":" A change will be made. "}' > ${f}/fix-plan.json`);
    const r = await createSteps(config({ claudeBin: withUp })).steps.planFix("run-a", 1);
    expect(r).toMatchObject({ finished: true, milestone: "M99", update: "A change will be made." });
    const without = fakeClaude(`echo '{"milestone":"M99"}' > ${f}/fix-plan.json`);
    const r2 = await createSteps(config({ claudeBin: without })).steps.planFix("run-a", 1);
    expect(r2).toMatchObject({ finished: true, milestone: "M99" });
    expect(r2.update).toBeUndefined();
  });

  it("diagnose with a crashing session is not finished", async () => {
    runFolder("run-a");
    const { steps } = createSteps(config({ claudeBin: fakeClaude("exit 1") }));
    const r = await steps.diagnose("run-a");
    expect(r.finished).toBe(false);
    expect(r.reason).toContain("exit");
  });

  it("diagnose with the outputs missing is not finished: no result", async () => {
    runFolder("run-a");
    const { steps } = createSteps(config({ claudeBin: fakeClaude("exit 0") }));
    const r = await steps.diagnose("run-a");
    expect(r.finished).toBe(false);
    expect(r.reason).toContain("no result");
  });

  it("a session past its (short) time limit is killed and not finished", async () => {
    runFolder("run-a");
    const { steps } = createSteps(config({ claudeBin: fakeClaude(`echo $$ >> ${T}/sleep-pids\nexec sleep 30`), sessionLimitMs: 300 }));
    const r = await steps.diagnose("run-a");
    expect(r.finished).toBe(false);
    expect(r.reason).toContain("time limit");
    const pid = Number(readFileSync(join(T, "sleep-pids"), "utf8").trim().split("\n")[0]);
    expect(() => process.kill(pid, 0)).toThrow();
  });

  it("planFix reads the milestone from fix-plan.json", async () => {
    const f = runFolder("run-a");
    const { steps } = createSteps(config({ claudeBin: fakeClaude(`echo '{"milestone":"M99"}' > ${f}/fix-plan.json`) }));
    const r = await steps.planFix("run-a", 1);
    expect(r).toMatchObject({ finished: true, milestone: "M99" });
  });

  it("planFix with milestone null and a stop reason finishes with that stop reason (the core ends the loop on it)", async () => {
    const f = runFolder("run-a");
    const { steps } = createSteps(config({ claudeBin: fakeClaude(`echo '{"milestone":null,"stop":"would change a test"}' > ${f}/fix-plan.json`) }));
    const r = await steps.planFix("run-a", 1);
    expect(r).toMatchObject({ finished: true, stop: "would change a test" });
    expect(readFileSync(join(T, "claude-pids"), "utf8").trim().split("\n")).toHaveLength(1);
  });

  it("planFix rejects an empty or whitespace-only stop as not valid, with no stop field", async () => {
    for (const stop of ["", "   "]) {
      const f = runFolder("run-a");
      const { steps } = createSteps(config({ claudeBin: fakeClaude(`echo '{"milestone":null,"stop":"${stop}"}' > ${f}/fix-plan.json`) }));
      const r = await steps.planFix("run-a", 1);
      expect(r).toMatchObject({ finished: false, reason: "no result: fix-plan.json is not valid" });
      expect(r.stop).toBeUndefined();
    }
  });

  it("build and review report the milestone status from state.json", async () => {
    setStatus("M99", "REVIEW");
    const { steps } = createSteps(config());
    expect(await steps.build("M99")).toMatchObject({ finished: true, status: "REVIEW" });
    setStatus("M99", "DONE");
    expect(await steps.review("M99")).toMatchObject({ finished: true, status: "DONE" });
  });

  it("build with a crashing session is not finished; an unknown milestone is not finished", async () => {
    setStatus("M99", "TODO");
    expect((await createSteps(config({ claudeBin: fakeClaude("exit 3") })).steps.build("M99")).finished).toBe(false);
    expect((await createSteps(config()).steps.build("M404")).finished).toBe(false);
  });

  it("commands.log lists one fresh pid per judgement step, never the same twice", async () => {
    const f = runFolder("run-a");
    setStatus("M99", "REVIEW");
    const claude = fakeClaude(`${diagOk(f)}; echo '{"milestone":"M99"}' > ${f}/fix-plan.json`);
    const { steps } = createSteps(config({ claudeBin: claude }));
    await steps.diagnose("run-a");
    await steps.planFix("run-a", 1);
    await steps.build("M99");
    await steps.review("M99");
    const lines = readFileSync(join(T, "state", "commands.log"), "utf8").split("\n").filter((l) => l.includes(claude));
    expect(lines).toHaveLength(4);
    const pids = lines.map((l) => l.split("\t")[1]);
    expect(new Set(pids).size).toBe(4);
    expect(readFileSync(join(T, "claude-pids"), "utf8").trim().split("\n")).toHaveLength(4);
  });

  const signedOut = `echo '{"type":"result","is_error":true,"result":"Not logged in · Please run /login"}'\nexit 1`;

  it("diagnose, planFix, build and review each return a signed-out hardStop when the session is not signed in (FR142 (3))", async () => {
    runFolder("run-a");
    setStatus("M99", "REVIEW");
    const { steps } = createSteps(config({ claudeBin: fakeClaude(signedOut) }));
    for (const r of [await steps.diagnose("run-a"), await steps.planFix("run-a", 1), await steps.build("M99"), await steps.review("M99")]) {
      expect(r.finished).toBe(false);
      expect(r.hardStop).toEqual({ kind: "signed-out" });
      expect(r.reason).toContain("not signed in");
    }
    expect(readFileSync(join(T, "claude-pids"), "utf8").trim().split("\n")).toHaveLength(4);
  });

  it("a usage-limit session gives an out-of-usage hardStop with the reset time (FR142 (3))", async () => {
    runFolder("run-a");
    const { steps } = createSteps(config({ claudeBin: fakeClaude(`echo "You've hit your limit · resets 5pm (Europe/London)"\nexit 1`) }));
    expect((await steps.planFix("run-a", 1)).hardStop).toEqual({ kind: "out-of-usage", resetAt: "5pm (Europe/London)" });
  });

  it("a successful session (exit 0, is_error false) that quotes the phrases is no hard stop (FR142 (3) guard)", async () => {
    const f = runFolder("run-a");
    const quote = `echo '{"type":"result","is_error":false,"result":"Handled Not logged in and usage limit reached answers."}'`;
    const ok = await createSteps(config({ claudeBin: fakeClaude(`${quote}; ${diagOk(f)}`) })).steps.diagnose("run-a");
    expect(ok.finished).toBe(true);
    expect(ok.hardStop).toBeUndefined();
    const noOutputs = await createSteps(config({ claudeBin: fakeClaude(`${quote}\nexit 0`) })).steps.review("M99");
    expect(noOutputs.finished).toBe(false);
    expect(noOutputs.hardStop).toBeUndefined();
  });
});

describe("harness plugin folder in the steps (FR145, M63zy-AC1, AC2)", () => {
  it("every judgement step passes --plugin-dir (the configured folder) to claude", async () => {
    const f = runFolder("run-a");
    const diagOk = `echo "# d" > ${f}/diagnosis.md; echo '{"fix_proposed":true,"fix_kind":"code","real_server_busy":false}' > ${f}/diagnosis.json`;
    const claude = fakeClaude(`echo "$@" >> ${T}/claude-args\n${diagOk}; echo '{"milestone":"M99"}' > ${f}/fix-plan.json`);
    setStatus("M99", "DONE");
    const { steps } = createSteps(config({ claudeBin: claude }));
    await steps.diagnose("run-a");
    await steps.planFix("run-a", 1);
    await steps.build("M99");
    await steps.review("M99");
    const text = readFileSync(join(T, "claude-args"), "utf8");
    expect(text.match(new RegExp(`--plugin-dir ${plugin}`, "g"))).toHaveLength(4);
    expect(readFileSync(join(T, "claude-pids"), "utf8").trim().split("\n")).toHaveLength(4);
  });

  it("a build or review whose folder lacks the skill file returns a harness-missing hard stop and spawns nothing", async () => {
    setStatus("M99", "DONE");
    const { steps } = createSteps(config({ pluginDir: join(T, "gone") }));
    for (const r of [await steps.build("M99"), await steps.review("M99")]) {
      expect(r.finished).toBe(false);
      expect(r.hardStop?.kind).toBe("harness-missing");
      expect(r.reason?.length).toBeGreaterThan(0);
    }
    expect(existsSync(join(T, "claude-pids"))).toBe(false);
  });

  it("a folder that goes missing between steps stops the next build before any session", async () => {
    setStatus("M99", "DONE");
    const { steps } = createSteps(config());
    expect((await steps.build("M99")).finished).toBe(true);
    rmSync(plugin, { recursive: true, force: true });
    const r = await steps.build("M99");
    expect(r.hardStop?.kind).toBe("harness-missing");
    expect(readFileSync(join(T, "claude-pids"), "utf8").trim().split("\n")).toHaveLength(1);
  });
});

describe("restart and branch check", () => {
  it("restart: stop, status, move-aside, start, status; records the moved line", async () => {
    const { steps } = createSteps(config());
    const r = await steps.restart("f1", true);
    expect(r.finished).toBe(true);
    expect(r.movedLine).toBe("moved: folder-x (entry)");
    expect(readFileSync(join(T, "ts-calls"), "utf8").trim().split("\n")).toEqual([
      "stop",
      "status",
      "move-aside --project f1",
      "start",
      "status",
    ]);
  });

  it("restart without move-aside skips move-aside", async () => {
    const { steps } = createSteps(config());
    await steps.restart("f1", false);
    expect(readFileSync(join(T, "ts-calls"), "utf8")).not.toContain("move-aside");
  });

  it("branchCheck is ok on a work branch and refused on main", async () => {
    const { steps } = createSteps(config());
    expect((await steps.branchCheck()).ok).toBe(true);
    git("checkout", "-q", "-b", "main");
    expect((await steps.branchCheck()).ok).toBe(false);
  });
});

describe("round log sink", () => {
  it("adds runs, sets fields, notes steps and ends the log once", async () => {
    const path = join(T, "rl.md");
    const sink = makeRoundLogSink(path, () => undefined);
    await sink.addRun({ round: 0, feature: "f1", runId: "r1", codeCommit: "abc", result: "fail", runnerReason: "it broke" });
    await sink.set("r1", { diagnosis: "d.md", milestone: "M99" });
    await sink.step("r1", "diagnose", 1, "finished");
    await sink.step(null, "run", 1, "finished");
    await sink.end("stop requested");
    const text = readFileSync(path, "utf8");
    expect(text).toContain("- Run id: r1");
    expect(text).toContain("- Diagnosis: d.md");
    expect(text).toContain("- Fix milestone: M99");
    expect(text).toContain("diagnose attempt 1: finished");
    expect(text.match(/Loop ended/g)).toHaveLength(1);
    expect(text).toContain("stop requested");
  });
});

describe("round log sink run folder (O2)", () => {
  it("writes the Run folder line from the configured evidence folder", async () => {
    const path = join(T, "rl.md");
    const cfg = config({ evidenceDir: join(repo, "custom-ev") });
    const sink = makeRoundLogSink(path, () => undefined, (id) => runFolderFor(cfg, id));
    await sink.addRun({ round: 0, feature: "f1", runId: "r1", codeCommit: "abc", result: "fail", runnerReason: "x" });
    const text = readFileSync(path, "utf8");
    expect(text).toContain("custom-ev/r1");
    expect(text).not.toContain(".harness/evidence/e2e/r1");
  });
});

describe("run: stops and errors reach the owner", () => {
  async function runDriver(...args: string[]) {
    const p = Bun.spawn([process.execPath, "run", "scripts/e2e-driver.ts", "run", ...args], { cwd: SERVER_DIR, stdout: "pipe", stderr: "pipe" });
    const code = await p.exited;
    return { code, out: (await new Response(p.stdout).text()).trim() };
  }
  const baseOpts = (alertFile: string, claude: string, runner: string) => [
    "--repo-root", repo,
    "--state-dir", join(T, "state"),
    "--round-log", join(repo, "rl.md"),
    "--features", join(repo, "features.json"),
    "--evidence-dir", join(repo, "ev"),
    "--claude-bin", claude,
    "--runner-cmd", runner,
    "--test-server-cmd", fakeTestServer(),
    "--alert-to-file", alertFile,
    "--no-real-url",
    "--plugin-dir", plugin,
  ];

  it("a plan-fix stop reaches outcome fix-needs-test-change, not failed-twice (F2a)", async () => {
    const alertFile = join(T, "alerts.txt");
    const ev = join(repo, "ev");
    const claude = fakeClaude(
      `for d in ${ev}/*/; do echo "# d" > "$d/diagnosis.md"; echo '{"fix_proposed":true,"fix_kind":"code","real_server_busy":false}' > "$d/diagnosis.json"; echo '{"milestone":null,"stop":"it would change what a test checks"}' > "$d/fix-plan.json"; done`,
    );
    const r = await runDriver(...baseOpts(alertFile, claude, fakeRunner("1")));
    expect(r.code).toBe(0);
    const outcome = JSON.parse(readFileSync(join(T, "state", "outcome.json"), "utf8"));
    expect(outcome.kind).toBe("fix-needs-test-change");
    expect(outcome.reason).toContain("it would change what a test checks");
    expect(readFileSync(alertFile, "utf8")).toContain("it would change what a test checks");
    expect(readFileSync(join(T, "claude-pids"), "utf8").trim().split("\n")).toHaveLength(2); // diagnose once, plan-fix once
  }, 60000);

  it("an empty plan-fix stop starts no build and does not end as fix-needs-test-change (N1)", async () => {
    const alertFile = join(T, "alerts.txt");
    const ev = join(repo, "ev");
    const claude = fakeClaude(
      `for d in ${ev}/*/; do echo "# d" > "$d/diagnosis.md"; echo '{"fix_proposed":true,"fix_kind":"code","real_server_busy":false}' > "$d/diagnosis.json"; echo '{"milestone":null,"stop":""}' > "$d/fix-plan.json"; done`,
    );
    const r = await runDriver(...baseOpts(alertFile, claude, fakeRunner("1")));
    expect(r.code).toBe(0);
    const outcome = JSON.parse(readFileSync(join(T, "state", "outcome.json"), "utf8"));
    expect(outcome.kind).toBe("failed-twice");
    // diagnose once, plan-fix twice, and no build session
    expect(readFileSync(join(T, "claude-pids"), "utf8").trim().split("\n")).toHaveLength(3);
  }, 60000);

  it("a signed-out session ends the run after one session call with outcome signed-out (FR142 (3))", async () => {
    const alertFile = join(T, "alerts.txt");
    const claude = fakeClaude(`echo '{"type":"result","is_error":true,"result":"Not logged in · Please run /login"}'\nexit 1`);
    const r = await runDriver(...baseOpts(alertFile, claude, fakeRunner("1")));
    expect(r.code).toBe(0);
    const outcome = JSON.parse(readFileSync(join(T, "state", "outcome.json"), "utf8"));
    expect(outcome.kind).toBe("signed-out");
    expect(outcome.reason).toContain("diagnose"); // the step that hit the stop
    expect(readFileSync(join(repo, "rl.md"), "utf8")).toContain("diagnose");
    expect(readFileSync(alertFile, "utf8")).toContain("sign in to Claude again");
    expect(readFileSync(join(T, "claude-pids"), "utf8").trim().split("\n")).toHaveLength(1);
  }, 60000);

  it("a usage-limit session ends the run after one session call with outcome out-of-usage and does not wait (FR142 (3))", async () => {
    const alertFile = join(T, "alerts.txt");
    const claude = fakeClaude(`echo "You've hit your limit · resets 5pm (Europe/London)"\nexit 1`);
    const r = await runDriver(...baseOpts(alertFile, claude, fakeRunner("1")));
    expect(r.code).toBe(0); // the driver process has exited by itself
    const outcome = JSON.parse(readFileSync(join(T, "state", "outcome.json"), "utf8"));
    expect(outcome.kind).toBe("out-of-usage");
    const alert = readFileSync(alertFile, "utf8");
    expect(alert).toContain("out of usage");
    expect(alert).toContain("5pm");
    expect(readFileSync(join(T, "claude-pids"), "utf8").trim().split("\n")).toHaveLength(1);
  }, 60000);

  it("an unexpected error sends one alert, ends the round log when it can, and writes outcome driver-error (F4)", async () => {
    const alertFile = join(T, "alerts.txt");
    writeFileSync(join(repo, "features.json"), "this is not json");
    const rlPath = join(repo, "rl.md");
    const rlBefore = existsSync(rlPath) ? readFileSync(rlPath, "utf8") : undefined;
    const r = await runDriver(...baseOpts(alertFile, fakeClaude("exit 0"), fakeRunner("0")));
    expect(r.code).toBe(1);
    const outcome = JSON.parse(readFileSync(join(T, "state", "outcome.json"), "utf8"));
    expect(outcome.kind).toBe("driver-error");
    const lines = readFileSync(alertFile, "utf8").split("\n").filter(Boolean);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain("unexpected problem in the driver itself");
    expect(lines[0]).toContain("Can you take a look?");
    // a driver error before the loop starts must not touch the round log (O-a)
    expect(existsSync(rlPath) ? readFileSync(rlPath, "utf8") : undefined).toBe(rlBefore);
  }, 60000);
});

describe("start, status, stop", () => {
  async function driver(...args: string[]) {
    const p = Bun.spawn([process.execPath, "run", "scripts/e2e-driver.ts", ...args], { cwd: SERVER_DIR, stdout: "pipe", stderr: "pipe" });
    const code = await p.exited;
    return { code, out: (await new Response(p.stdout).text()).trim() };
  }
  const waitFor = async (check: () => boolean, ms = 15000) => {
    const end = Date.now() + ms;
    for (; !check() && Date.now() < end; ) await Bun.sleep(100);
    expect(check()).toBe(true);
  };

  it("start -> status running -> second start refused -> stop -> not running, outcome stop-requested, log ended, alert sent", async () => {
    const stateDir = join(T, "state");
    const alertFile = join(T, "alerts.txt");
    const opts = [
      "--repo-root", repo,
      "--state-dir", stateDir,
      "--round-log", join(repo, "rl.md"),
      "--features", join(repo, "features.json"),
      "--evidence-dir", join(repo, "ev"),
      "--claude-bin", fakeClaude(`echo '{"type":"result","is_error":false,"result":"ok"}'`),
      "--runner-cmd", fakeRunner("sleep"),
      "--test-server-cmd", fakeTestServer(),
      "--alert-to-file", alertFile,
      "--no-real-url",
      "--plugin-dir", plugin,
    ];
    const started = await driver("start", ...opts);
    expect(started.code).toBe(0);
    expect(started.out).toMatch(/^driver started: pid \d+$/);
    const pid = Number(started.out.split(" ").pop());
    expect(Number(readFileSync(join(stateDir, "driver.pid"), "utf8").trim())).toBe(pid);

    await waitFor(() => existsSync(join(stateDir, "current-step.json")) && existsSync(join(T, "sleep-pids")));
    const status = await driver("status", ...opts);
    expect(status.code).toBe(0);
    expect(status.out).toContain("running");
    expect(status.out).toContain(`pid ${pid}`);
    expect(status.out).toContain("run");

    const again = await driver("start", ...opts);
    expect(again.code).toBe(1);

    const stopped = await driver("stop", ...opts);
    expect(stopped.code).toBe(0);
    expect(stopped.out).toContain("driver stopped");
    expect(() => process.kill(pid, 0)).toThrow();
    expect(existsSync(join(stateDir, "driver.pid"))).toBe(false);

    const outcome = JSON.parse(readFileSync(join(stateDir, "outcome.json"), "utf8"));
    expect(outcome.kind).toBe("stop-requested");
    expect(readFileSync(join(repo, "rl.md"), "utf8")).toContain("Loop ended");
    expect(readFileSync(alertFile, "utf8")).toContain("I stopped the loop as you asked");
    expect(readdirSync(stateDir)).toContain("driver.log");
    expect(readFileSync(join(stateDir, "driver.log"), "utf8")).toMatch(/caffeinate pid \d+/);
    const caffeinateLines = readFileSync(join(stateDir, "commands.log"), "utf8").split("\n").filter((l) => l.split("\t")[2] === "caffeinate");
    expect(caffeinateLines).toHaveLength(1);
    expect(caffeinateLines[0].split("\t")[3]).toBe(`caffeinate -i -s -w ${pid}`);

    const after = await driver("status", ...opts);
    expect(after.code).toBe(0);
    expect(after.out).toContain("not running");
  }, 60000);

  describe("sign-in check before the loop (FR142 (2))", () => {
    const signedOut = `echo '{"type":"result","is_error":true,"result":"Not logged in · Please run /login"}'\nexit 1`;
    const signedIn = () => `echo "$@" > ${T}/claude-args\necho '{"type":"result","is_error":false,"result":"ok"}'\nexit 0`;
    const optsFor = (claude: string, alertFile: string) => [
      "--repo-root", repo,
      "--state-dir", join(T, "state"),
      "--round-log", join(repo, "rl.md"),
      "--features", join(repo, "features.json"),
      "--evidence-dir", join(repo, "ev"),
      "--claude-bin", claude,
      "--runner-cmd", fakeRunner("sleep"),
      "--test-server-cmd", fakeTestServer(),
      "--alert-to-file", alertFile,
      "--no-real-url",
      "--plugin-dir", plugin,
    ];

    it("start with a signed-out check stops: message, alert, no pid, no step, one call, exit 1", async () => {
      const alertFile = join(T, "alerts.txt");
      const r = await driver("start", ...optsFor(fakeClaude(signedOut), alertFile));
      expect(r.code).toBe(1);
      expect(r.out).toContain("sign in to Claude again");
      expect(readFileSync(alertFile, "utf8")).toContain("sign in to Claude again");
      expect(existsSync(join(T, "state", "driver.pid"))).toBe(false);
      expect(existsSync(join(T, "state", "driver.log"))).toBe(false);
      expect(readdirSync(join(T, "state", "steps")).filter((f) => f !== "check.log")).toEqual([]);
      expect(readFileSync(join(T, "claude-pids"), "utf8").trim().split("\n")).toHaveLength(1);
    }, 60000);

    it("start with a signed-in check goes on; the first call was the one-turn check prompt", async () => {
      const stateDir = join(T, "state");
      const opts = optsFor(fakeClaude(signedIn()), join(T, "alerts.txt"));
      const r = await driver("start", ...opts);
      expect(r.code).toBe(0);
      expect(r.out).toMatch(/^driver started: pid \d+$/);
      const args = readFileSync(join(T, "claude-args"), "utf8");
      expect(args).toContain("--max-turns 1");
      expect(args).toContain("ok");
      await waitFor(() => existsSync(join(stateDir, "current-step.json")) && existsSync(join(T, "sleep-pids")));
      await driver("stop", ...opts);
      expect(existsSync(join(stateDir, "driver.pid"))).toBe(false);
    }, 60000);

    it("check prints the message and exits 1 when signed out, and prints signed in and exits 0 when ok; no alert", async () => {
      const alertFile = join(T, "alerts.txt");
      const bad = await driver("check", ...optsFor(fakeClaude(signedOut), alertFile));
      expect(bad.code).toBe(1);
      expect(bad.out).toContain("sign in to Claude again");
      const good = await driver("check", ...optsFor(fakeClaude(signedIn()), alertFile));
      expect(good.code).toBe(0);
      expect(good.out).toBe("signed in");
      expect(existsSync(alertFile)).toBe(false);
    }, 60000);

    const usageLimit = `echo '{"type":"result","is_error":true,"result":"Claude AI usage limit reached|1767225600"}'\nexit 1`;

    it("check with a usage-limit answer prints the out-of-usage message and exits 1 (FR142 (3))", async () => {
      const r = await driver("check", ...optsFor(fakeClaude(usageLimit), join(T, "alerts.txt")));
      expect(r.code).toBe(1);
      expect(r.out).toContain("out of usage");
    }, 60000);

    it("signInCheck with a usage-limit answer returns out-of-usage with the reset time from the unix stamp", async () => {
      const r = await signInCheck({ claudeBin: fakeClaude(usageLimit), repoRoot: repo, stateDir: join(T, "state"), pluginDir: plugin });
      if (r.ok) throw new Error("expected a failed check");
      expect(r.kind).toBe("out-of-usage");
      expect(r.message).toContain("out of usage");
      expect(r.resetAt).toBe(new Date(1767225600 * 1000).toISOString());
    }, 60000);

    it("signInCheck with a fake that prints nothing and exits 3 returns failed with a message", async () => {
      const r = await signInCheck({ claudeBin: fakeClaude("exit 3"), repoRoot: repo, stateDir: join(T, "state"), pluginDir: plugin });
      if (r.ok) throw new Error("expected a failed check");
      expect(r.kind).toBe("failed");
      expect(r.message.length).toBeGreaterThan(0);
      expect(r.message).toContain("status 3");
    }, 60000);

    it("signInCheck with a claude path that does not exist returns failed and does not throw", async () => {
      const r = await signInCheck({ claudeBin: join(T, "no-such-claude"), repoRoot: repo, stateDir: join(T, "state"), pluginDir: plugin });
      if (r.ok) throw new Error("expected a failed check");
      expect(r.kind).toBe("failed");
      expect(r.message).toContain("could not start");
    }, 60000);

    it("signInCheck past a short timeout returns failed and kills the sleeping session", async () => {
      const r = await signInCheck({
        claudeBin: fakeClaude(`echo $$ >> ${T}/sleep-pids\nexec sleep 5`),
        repoRoot: repo,
        stateDir: join(T, "state"),
        pluginDir: plugin,
        timeoutMs: 500,
      });
      if (r.ok) throw new Error("expected a failed check");
      expect(r.kind).toBe("failed");
      expect(r.message).toContain("too long");
      const pid = Number(readFileSync(join(T, "sleep-pids"), "utf8").trim().split("\n")[0]);
      expect(() => process.kill(pid, 0)).toThrow();
    }, 60000);

    describe("harness plugin folder (FR145, M63zy-AC1, AC2)", () => {
      const skillOk = `echo '{"type":"result","is_error":false,"result":"ok"}'\nexit 0`;
      const skillMissingAnswer = `echo '{"type":"result","is_error":false,"result":"missing"}'\nexit 0`;
      const noSkillDir = () => join(T, "empty-plugin");
      const claudePids = () => (existsSync(join(T, "claude-pids")) ? readFileSync(join(T, "claude-pids"), "utf8").trim().split("\n").filter(Boolean) : []);

      it("start passes --plugin-dir to the check session (the given folder)", async () => {
        const alertFile = join(T, "alerts.txt");
        const claude = fakeClaude(`echo "$@" > ${T}/claude-args\n${skillOk}`);
        const opts = optsFor(claude, alertFile);
        const r = await driver("start", ...opts);
        expect(r.code).toBe(0);
        expect(readFileSync(join(T, "claude-args"), "utf8")).toContain(`--plugin-dir ${plugin}`);
        await waitFor(() => existsSync(join(T, "state", "current-step.json")) && existsSync(join(T, "sleep-pids")));
        await driver("stop", ...opts);
      }, 60000);

      it("start with a folder lacking the skill file runs no session, sends one alert, writes harness-missing outcome, no pid, exit 1", async () => {
        const alertFile = join(T, "alerts.txt");
        const opts = [...optsFor(fakeClaude(skillOk), alertFile), "--plugin-dir", noSkillDir()];
        const r = await driver("start", ...opts);
        expect(r.code).toBe(1);
        expect(claudePids()).toHaveLength(0);
        const alerts = readFileSync(alertFile, "utf8");
        expect(alerts).toContain("could not find the harness");
        expect(alerts.match(/could not find the harness/g)).toHaveLength(1);
        expect(JSON.parse(readFileSync(join(T, "state", "outcome.json"), "utf8")).kind).toBe("harness-missing");
        expect(existsSync(join(T, "state", "driver.pid"))).toBe(false);
        expect(existsSync(join(T, "state", "driver.log"))).toBe(false);
        expect(existsSync(join(T, "state", "steps"))).toBe(false);
      }, 60000);

      it("start whose check session answers missing ends the same way after exactly one session", async () => {
        const alertFile = join(T, "alerts.txt");
        const r = await driver("start", ...optsFor(fakeClaude(skillMissingAnswer), alertFile));
        expect(r.code).toBe(1);
        expect(claudePids()).toHaveLength(1);
        expect(readFileSync(alertFile, "utf8").match(/could not find the harness/g)).toHaveLength(1);
        expect(JSON.parse(readFileSync(join(T, "state", "outcome.json"), "utf8")).kind).toBe("harness-missing");
        expect(existsSync(join(T, "state", "driver.pid"))).toBe(false);
        expect(readdirSync(join(T, "state", "steps")).filter((f) => f !== "check.log")).toEqual([]);
      }, 60000);

      it("check says harness:implement is visible on success and exits 1 with the message when missing; no alert", async () => {
        const alertFile = join(T, "alerts.txt");
        const bad = await driver("check", ...optsFor(fakeClaude(skillMissingAnswer), alertFile));
        expect(bad.code).toBe(1);
        expect(bad.out).toContain("could not find the harness");
        const p = Bun.spawn([process.execPath, "run", "scripts/e2e-driver.ts", "check", ...optsFor(fakeClaude(skillOk), alertFile)], { cwd: SERVER_DIR, stdout: "pipe", stderr: "pipe" });
        expect(await p.exited).toBe(0);
        expect((await new Response(p.stderr).text())).toContain("harness:implement visible");
        expect(existsSync(alertFile)).toBe(false);
      }, 60000);

      it("signInCheck: missing skill file returns harness-missing without a session; precedence of signed-out is kept; answer ok passes", async () => {
        const state = join(T, "state");
        const none = await signInCheck({ claudeBin: fakeClaude(skillOk), repoRoot: repo, stateDir: state, pluginDir: noSkillDir() });
        if (none.ok) throw new Error("expected a failed check");
        expect(none.kind).toBe("harness-missing");
        expect(claudePids()).toHaveLength(0);
        const out = await signInCheck({ claudeBin: fakeClaude(`echo '{"type":"result","is_error":true,"result":"Not logged in · Please run /login"}'\nexit 1`), repoRoot: repo, stateDir: state, pluginDir: plugin });
        if (out.ok) throw new Error("expected a failed check");
        expect(out.kind).toBe("signed-out");
        const mixed = await signInCheck({ claudeBin: fakeClaude(`echo '{"type":"result","is_error":false,"result":" OK "}'`), repoRoot: repo, stateDir: state, pluginDir: plugin });
        expect(mixed.ok).toBe(true);
      }, 60000);
    });

    it("the check's commands.log line has --max-turns 1 and no environment values or prompt text", async () => {
      const claude = fakeClaude(`echo "$USER" > ${T}/claude-user\necho '{"type":"result","is_error":false,"result":"ok"}'\nexit 0`);
      const r = await driver("check", ...optsFor(claude, join(T, "alerts.txt")));
      expect(r.code).toBe(0);
      expect(readFileSync(join(T, "claude-user"), "utf8").trim()).not.toBe("");
      const lines = readFileSync(join(T, "state", "commands.log"), "utf8").split("\n").filter((l) => l.split("\t")[2] === "check");
      expect(lines).toHaveLength(1);
      expect(lines[0]).toContain("--max-turns 1");
      expect(lines[0]).not.toContain("USER=");
      expect(lines[0]).not.toContain("HOME=");
      expect(lines[0]).not.toContain("PATH=");
      expect(lines[0]).not.toContain("Reply with the single word ok");
    }, 60000);
  });
});

describe("M63zzd-AC2: diagnose step checks fix_kind (FR150)", () => {
  const diag = (json: string) => {
    const f = runFolder("run-a");
    return fakeClaude(`echo "# d" > ${f}/diagnosis.md; echo '${json}' > ${f}/diagnosis.json`);
  };
  const invalid = [
    ["fix_kind missing", '{"fix_proposed":true,"real_server_busy":false}'],
    ["fix_kind other", '{"fix_proposed":true,"fix_kind":"other","real_server_busy":false}'],
    ["none with fix_proposed true", '{"fix_proposed":true,"fix_kind":"none","real_server_busy":false}'],
    ["code with fix_proposed false", '{"fix_proposed":false,"fix_kind":"code","real_server_busy":false}'],
    ["prompt without why_not_code", '{"fix_proposed":true,"fix_kind":"prompt","real_server_busy":false}'],
    ["prompt with blank why_not_code", '{"fix_proposed":true,"fix_kind":"prompt","why_not_code":"   ","real_server_busy":false}'],
  ];
  for (const [name, json] of invalid) {
    it(`M63zzd-AC2: ${name} does not finish`, async () => {
      const r = await createSteps(config({ claudeBin: diag(json) })).steps.diagnose("run-a");
      expect(r).toMatchObject({ finished: false, reason: "no result: diagnosis.json is not valid" });
    });
  }
  const valid = [
    ["code", '{"fix_proposed":true,"fix_kind":"code","real_server_busy":false}'],
    ["both", '{"fix_proposed":true,"fix_kind":"both","real_server_busy":false}'],
    ["prompt", '{"fix_proposed":true,"fix_kind":"prompt","why_not_code":"model wording","real_server_busy":false}'],
    ["none", '{"fix_proposed":false,"fix_kind":"none","real_server_busy":false}'],
  ];
  for (const [kind, json] of valid) {
    it(`M63zzd-AC2: a valid ${kind} diagnosis finishes with fixKind`, async () => {
      const r = await createSteps(config({ claudeBin: diag(json) })).steps.diagnose("run-a");
      expect(r).toMatchObject({ finished: true, fixKind: kind });
    });
  }
});

describe("M63zzd-AC3: a diagnosis without fix_kind is retried then fails twice (FR150)", () => {
  it("M63zzd-AC3: retries diagnose, ends failed-twice and starts no plan-fix session", async () => {
    const alertFile = join(T, "alerts.txt");
    const ev = join(repo, "ev");
    const claude = fakeClaude(
      `echo "$@" >> ${T}/claude-prompts\nfor d in ${ev}/*/; do echo "# d" > "$d/diagnosis.md"; echo '{"fix_proposed":true,"real_server_busy":false}' > "$d/diagnosis.json"; done`,
    );
    const p = Bun.spawn(
      [
        process.execPath, "run", "scripts/e2e-driver.ts", "run",
        "--repo-root", repo,
        "--state-dir", join(T, "state"),
        "--round-log", join(repo, "rl.md"),
        "--features", join(repo, "features.json"),
        "--evidence-dir", ev,
        "--claude-bin", claude,
        "--runner-cmd", fakeRunner("1"),
        "--test-server-cmd", fakeTestServer(),
        "--alert-to-file", alertFile,
        "--no-real-url",
        "--plugin-dir", plugin,
      ],
      { cwd: SERVER_DIR, stdout: "pipe", stderr: "pipe" },
    );
    expect(await p.exited).toBe(0);
    const outcome = JSON.parse(readFileSync(join(T, "state", "outcome.json"), "utf8"));
    expect(outcome.kind).toBe("failed-twice");
    expect(readFileSync(join(T, "claude-pids"), "utf8").trim().split("\n")).toHaveLength(2); // diagnose twice, nothing else
    expect(readFileSync(join(T, "claude-prompts"), "utf8")).not.toContain("write and plan the fix");
  }, 60000);
});

describe("M63zzg-AC4: the run table is refreshed by the run and diagnose steps (FR153)", () => {
  const table = () => join(repo, ".harness", "evidence", "e2e", "run-table.md");
  const diag = (f: string) =>
    `echo "# d" > ${f}/diagnosis.md; echo '{"fix_proposed":true,"fix_kind":"code","real_server_busy":false}' > ${f}/diagnosis.json`;

  it("M63zzg-AC4: run-table.md is written after a run step and refreshed after a diagnose step", async () => {
    const { steps } = createSteps(config());
    const r = await steps.run("f1");
    expect(r.finished).toBe(true);
    expect(existsSync(table())).toBe(true);
    writeFileSync(table(), "stale\n");
    const f = join(repo, ".harness", "evidence", "e2e", String(r.runId));
    const d = await createSteps(config({ claudeBin: fakeClaude(diag(f)) })).steps.diagnose(String(r.runId));
    expect(d.finished).toBe(true);
    expect(readFileSync(table(), "utf8")).not.toBe("stale\n");
  });

  it("M63zzg-AC4: the table is refreshed even when the run step does not finish", async () => {
    const { steps } = createSteps(config({ runnerCmd: [fakeRunner("2")] }));
    const r = await steps.run("f1");
    expect(r.finished).toBe(false);
    expect(existsSync(table())).toBe(true);
  });

  it("M63zzg-AC4: an unwritable table path gives one log line and the same step results", async () => {
    const lines: string[] = [];
    const bad = join(T, "no-such-dir", "deeper", "run-table.md");
    writeFileSync(join(T, "no-such-dir"), "a file, not a folder");
    const plain = await createSteps(config()).steps.run("f1");
    const { steps } = createSteps(config({ runTablePath: bad, log: (l) => lines.push(l) }));
    const r = await steps.run("f1");
    expect(r.finished).toBe(plain.finished);
    expect(r.result).toBe(plain.result);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toStartWith("run table not written: ");
    const f = join(repo, ".harness", "evidence", "e2e", String(r.runId));
    const d = await createSteps(config({ claudeBin: fakeClaude(diag(f)), runTablePath: bad, log: (l) => lines.push(l) })).steps.diagnose(String(r.runId));
    expect(d.finished).toBe(true);
    expect(d.fixProposed).toBe(true);
    expect(lines).toHaveLength(2);
  });
});

/** M63zzzi-T4 / FR179 (3), (4), AC178 (d): each run's new plan / split replies are added to the plan-replay fixtures. */
describe("M63zzzi-T4: plan replies added after each run (FR179 (3), (4))", () => {
  const JOB_ID = "abcdef12-0000-4000-8000-000000000000";
  const FILES = ["package.json", "src/a.ts"];
  const planUser = `The owner's request:\nr\n\nThe approved scenarios (the feature file):\nF\n\nEvery approved scenario, with its label:\n- "adds one" (new)\nEach one must be listed.\n\nThe files in the project:\n${FILES.join("\n")}\n\nYour previous plan was rejected for these reasons; plan again and fix every one:\n- x`;
  const job = {
    id: JOB_ID,
    task_rule: "red_green",
    approved_scenarios: { proposal: { scenarios: [{ name: "adds one", label: "new", given: "g", when: "w", then: "t" }] } },
    events: [],
    model_calls: [
      {
        at: "2026-01-01T00:00:01.000Z",
        step: "plan",
        outcome: "ok",
        reply: "reply",
        request: { messages: [{ role: "system", content: "You do things." }, { role: "user", content: planUser }], format: {} },
      },
    ],
  };

  /** Fake runner that also leaves a run folder with one job file holding a plan call; `extra` is shell run after that. */
  function fakeRunnerWithJob(extra = ""): string {
    writeFileSync(join(T, "job.json"), JSON.stringify(job));
    return exe(
      "runner-job",
      `echo "$@" >> ${T}/runner-args
prev=""
out=""
for a in "$@"; do
  if [ "$prev" = "--out-dir" ]; then out="$a"; fi
  prev="$a"
done
mkdir -p "$out/jobs"
cp ${T}/job.json "$out/jobs/${JOB_ID}.json"
${extra}
echo "PASS f: all good"
exit 0`,
    );
  }

  it("M63zzzi-T4: a run adds its plan reply to the fixture folder and never writes accepted.json", async () => {
    const { steps } = createSteps(config({ runnerCmd: [fakeRunnerWithJob()], planRepliesDir: join(T, "fx") }));
    const r = await steps.run("f1");
    expect(r.finished).toBe(true);
    expect(readdirSync(join(T, "fx", "replies"))).toEqual([`${r.runId}__abcdef12__plan-1.json`]);
    expect(existsSync(join(T, "fx", "accepted.json"))).toBe(false);
  });

  it("M63zzzi-T4: an existing fixture file is left untouched (idempotent by id)", async () => {
    const keep = `mkdir -p ${T}/fx/replies; echo KEEP > ${T}/fx/replies/$(basename "$out")__abcdef12__plan-1.json`;
    const { steps } = createSteps(config({ runnerCmd: [fakeRunnerWithJob(keep)], planRepliesDir: join(T, "fx") }));
    const r = await steps.run("f1");
    expect(r.finished).toBe(true);
    expect(readdirSync(join(T, "fx", "replies"))).toEqual([`${r.runId}__abcdef12__plan-1.json`]);
    expect(readFileSync(join(T, "fx", "replies", `${r.runId}__abcdef12__plan-1.json`), "utf8")).toBe("KEEP\n");
  });

  it("M63zzzi-T4: a failing add gives one log line and the same step result", async () => {
    writeFileSync(join(T, "blocker"), "a file, not a folder");
    const lines: string[] = [];
    const plain = await createSteps(config({ runnerCmd: [fakeRunnerWithJob()] })).steps.run("f1");
    const { steps } = createSteps(config({ runnerCmd: [fakeRunnerWithJob()], planRepliesDir: join(T, "blocker", "fx"), log: (l) => lines.push(l) }));
    const r = await steps.run("f1");
    expect(r.finished).toBe(plain.finished);
    expect(r.result).toBe(plain.result);
    expect(typeof r.runId).toBe("string");
    expect(lines).toHaveLength(1);
    expect(lines[0]).toStartWith("plan replies not added: ");
  });

  it("M63zzzi-T4: with no planRepliesDir nothing is written", async () => {
    const r = await createSteps(config({ runnerCmd: [fakeRunnerWithJob()] })).steps.run("f1");
    expect(r.finished).toBe(true);
    expect(existsSync(join(repo, ".harness", "evidence", "e2e", String(r.runId), "jobs"))).toBe(true);
    expect(readdirSync(T, { recursive: true }).some((n) => String(n).includes("replies"))).toBe(false);
  });

  it("M63zzzi-T4: paths() defaults the plan replies folder to server/fixtures/plan-replies", () => {
    expect(paths([]).cfg.planRepliesDir).toEndWith("server/fixtures/plan-replies");
  });
});

describe("M63zzzp-T4: red tests added after each run (FR186 (5), AC185 (e))", () => {
  const JOB_ID = "abcdef12-0000-4000-8000-000000000000";
  const RED_PROMPT = [
    "This is the red stage. Goal: Task 1 goal.",
    "Unit tests: bun test src/a.test.ts",
    "Scenarios: s1",
    "Write or extend only the task's test file src/a.test.ts. You may not change any other file in this stage. The test must fail.",
    'Edit form: src/a.test.ts: send the whole file as {"action":"edit","path","content"}',
    "",
    "The test file:",
    "--- src/a.test.ts",
    "(new file, does not exist yet)",
    "",
    "The task's files (read-only now, you change them in the green stage):",
    "--- src/a.ts",
    "(new file, does not exist yet)",
  ].join("\n");
  const job = {
    id: JOB_ID,
    task_rule: "red_green",
    plan: {
      at: "2026-01-01T00:00:00.000Z",
      tasks: [{ goal: "Task 1 goal.", files: ["src/a.ts"], scenarios: ["s1"], unit_test_command: "bun test src/a.test.ts", test_file: "src/a.test.ts" }],
    },
    earlier_plans: [],
    task_splits: [],
    task_stages: [{ at: "2026-01-01T00:00:02.000Z", task: 0, attempt: 1, stage: "red", result: "passed", detail: "ok" }],
    events: [{ at: "2026-01-01T00:00:03.000Z", kind: "red_passed", detail: "task 1: src/a.test.ts fails as expected" }],
    model_calls: [
      {
        at: "2026-01-01T00:00:02.000Z",
        step: "worker",
        outcome: "ok",
        reply: JSON.stringify({ action: "finish", summary: "done" }),
        request: { messages: [{ role: "system", content: "You change code in a project, one action per turn." }, { role: "user", content: RED_PROMPT }] },
      },
    ],
  };

  /** Fake runner that also leaves a run folder with one job file holding one red finish; `extra` is shell run after that. */
  function fakeRunnerWithRedJob(extra = ""): string {
    writeFileSync(join(T, "red-job.json"), JSON.stringify(job));
    return exe(
      "runner-red",
      `echo "$@" >> ${T}/runner-args
prev=""
out=""
for a in "$@"; do
  if [ "$prev" = "--out-dir" ]; then out="$a"; fi
  prev="$a"
done
mkdir -p "$out/jobs"
cp ${T}/red-job.json "$out/jobs/${JOB_ID}.json"
${extra}
echo "PASS f: all good"
exit 0`,
    );
  }

  it("M63zzzp-T4: a run writes its red test to <redTestsDir>/tests/<id>.json and never writes labels.json or known-wrong.json", async () => {
    const { steps } = createSteps(config({ runnerCmd: [fakeRunnerWithRedJob()], redTestsDir: join(T, "red") }));
    const r = await steps.run("f1");
    expect(r.finished).toBe(true);
    expect(readdirSync(join(T, "red", "tests"))).toEqual([`${r.runId}__abcdef12__t0-a1.json`]);
    expect(existsSync(join(T, "red", "labels.json"))).toBe(false);
    expect(existsSync(join(T, "red", "known-wrong.json"))).toBe(false);
  });

  it("M63zzzp-T4: an existing red test file is left untouched (idempotent by id)", async () => {
    const keep = `mkdir -p ${T}/red/tests; echo KEEP > ${T}/red/tests/$(basename "$out")__abcdef12__t0-a1.json`;
    const { steps } = createSteps(config({ runnerCmd: [fakeRunnerWithRedJob(keep)], redTestsDir: join(T, "red") }));
    const r = await steps.run("f1");
    expect(r.finished).toBe(true);
    expect(readdirSync(join(T, "red", "tests"))).toEqual([`${r.runId}__abcdef12__t0-a1.json`]);
    expect(readFileSync(join(T, "red", "tests", `${r.runId}__abcdef12__t0-a1.json`), "utf8")).toBe("KEEP\n");
  });

  it("M63zzzp-T4: a failing add gives one red-tests log line and the same step result", async () => {
    writeFileSync(join(T, "blocker"), "a file, not a folder");
    const lines: string[] = [];
    const plain = await createSteps(config({ runnerCmd: [fakeRunnerWithRedJob()] })).steps.run("f1");
    const { steps } = createSteps(config({ runnerCmd: [fakeRunnerWithRedJob()], redTestsDir: join(T, "blocker", "red"), log: (l) => lines.push(l) }));
    const r = await steps.run("f1");
    expect(r.finished).toBe(plain.finished);
    expect(r.result).toBe(plain.result);
    expect(typeof r.runId).toBe("string");
    expect(lines.filter((l) => l.startsWith("red tests not added: "))).toHaveLength(1);
    expect(lines).toHaveLength(1);
  });

  it("M63zzzp-T4: with no redTestsDir nothing is written", async () => {
    const r = await createSteps(config({ runnerCmd: [fakeRunnerWithRedJob()] })).steps.run("f1");
    expect(r.finished).toBe(true);
    expect(existsSync(join(repo, ".harness", "evidence", "e2e", String(r.runId), "jobs"))).toBe(true);
    expect(readdirSync(T, { recursive: true }).some((n) => /(^|\/)(tests|labels\.json|known-wrong\.json)$/.test(String(n)))).toBe(false);
  });

  it("M63zzzp-T4: paths() defaults the red tests folder to server/fixtures/red-tests and reads --red-tests-dir", () => {
    expect(paths([]).cfg.redTestsDir).toEndWith("server/fixtures/red-tests");
    expect(paths(["--red-tests-dir", "/tmp/rt"]).cfg.redTestsDir).toBe("/tmp/rt");
  });
});
