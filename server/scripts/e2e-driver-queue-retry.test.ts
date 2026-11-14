import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createSteps, type StepsConfig } from "./e2e-driver";
import { testServerPaths } from "./test-server";

/** M63zzzzzn-T1 / FR230 (2), (3), AC229: the queue check is always logged, a wrong jobs folder fails plainly, a still-held queue is cleared and the run retried once. */

const SERVER_DIR = resolve(import.meta.dir, "..");
let T: string;
let repo: string;
let projectsFile: string;
let jobsDir: string;
let logLines: string[];

function exe(name: string, body: string): string {
  const p = join(T, name);
  writeFileSync(p, `#!/bin/sh\n${body}\n`);
  chmodSync(p, 0o755);
  return p;
}

function fakeTestServer(): string {
  return exe(
    "test-server",
    `echo "$1" >> ${T}/calls
case "$1" in
  status) if [ -f ${T}/ts-running ]; then echo "running: pid 1, port 7799, home h"; else echo "not running: port 7799, home h"; fi ;;
  start) touch ${T}/ts-running; echo "started: pid 1, port 7799" ;;
  stop) rm -f ${T}/ts-running; echo "stopped" ;;
  move-aside) echo "$@" >> ${T}/move-args; echo "moved: folder-x (entry)" ;;
esac
exit 0`,
  );
}

/** The first N runs (N in <T>/fails) report the queue still held by project "other" in the chosen place: stdout or the report. */
function fakeRunner(where: "stdout" | "report", holder = "other"): string {
  const msg = `the test server was not cleared: job j9 of project ${holder} is interrupted`;
  return exe(
    "runner",
    `echo runner >> ${T}/calls
n=$(grep -c '^runner$' ${T}/calls)
fails=$(cat ${T}/fails 2>/dev/null || echo 0)
prev=""
out=""
for a in "$@"; do
  if [ "$prev" = "--out-dir" ]; then out="$a"; fi
  echo "$a" | grep -q '^--resume-from$' && echo resumed >> ${T}/resume-seen
  prev="$a"
done
echo "$out" >> ${T}/out-dirs
mkdir -p "$out"
echo "- The owner's real server: never busy" > "$out/report.md"
if [ "$n" -le "$fails" ]; then
  ${where === "report" ? `echo "- ${msg}" >> "$out/report.md"; echo "FAIL f: setup"` : `echo "FAIL f: ${msg}"`}
  exit 1
fi
echo "PASS f: all good"
exit 0`,
  );
}

function config(over: Partial<StepsConfig> = {}): StepsConfig {
  return {
    repoRoot: repo,
    serverDir: SERVER_DIR,
    stateDir: join(T, "state"),
    evidenceDir: join(repo, ".harness", "evidence", "e2e"),
    roundLogPath: join(repo, ".harness", "evidence", "e2e", "round-log.md"),
    featuresPath: join(repo, "features.json"),
    claudeBin: join(T, "claude"),
    runnerCmd: over.runnerCmd ?? [fakeRunner("stdout")],
    testServerCmd: [fakeTestServer()],
    realUrl: "http://127.0.0.1:7789",
    testProjectsFile: projectsFile,
    testJobsDir: jobsDir,
    log: (l) => logLines.push(l),
    ...over,
  };
}

const calls = () => readFileSync(join(T, "calls"), "utf8").trim().split("\n");
const moveArgs = () => readFileSync(join(T, "move-args"), "utf8").trim().split("\n");
const outDirs = () => readFileSync(join(T, "out-dirs"), "utf8").trim().split("\n");
const failFirst = (n: number) => writeFileSync(join(T, "fails"), String(n));
const job = (id: string, project: string, state: string) => writeFileSync(join(jobsDir, `${id}.json`), JSON.stringify({ id, project, state, waiting_for: null }));
const RETRY = ["status", "start", "runner", "stop", "status", "move-aside", "start", "status", "runner"];

beforeEach(() => {
  T = mkdtempSync(join(tmpdir(), "e2e-driver-queue-retry-"));
  repo = join(T, "repo");
  projectsFile = join(T, "projects.json");
  jobsDir = join(T, "jobs");
  logLines = [];
  mkdirSync(jobsDir, { recursive: true });
  mkdirSync(join(repo, ".harness"), { recursive: true });
  writeFileSync(join(repo, "features.json"), JSON.stringify({ features: [{ name: "f1" }] }));
  const git = (...a: string[]) => Bun.spawnSync(["git", "-c", "user.email=t@t", "-c", "user.name=t", ...a], { cwd: repo });
  git("init", "-q", "-b", "work");
  git("commit", "-q", "--allow-empty", "-m", "first");
});

afterEach(() => {
  rmSync(T, { recursive: true, force: true });
});

describe("the queue check is always logged", () => {
  it("(a) no holders: one 'none' line", async () => {
    const r = await createSteps(config()).steps.run("f1");
    expect(r.finished).toBe(true);
    expect(logLines.filter((l) => l.startsWith("queue holders in"))).toEqual([`queue holders in ${jobsDir}: none`]);
  });

  it("(b) holders: one line listing each, comma-space separated", async () => {
    job("j1", "alpha", "interrupted");
    job("j2", "beta", "stopped");
    await createSteps(config()).steps.run("f1");
    expect(logLines.filter((l) => l.startsWith("queue holders in"))).toEqual([`queue holders in ${jobsDir}: alpha (job j1, interrupted), beta (job j2, stopped)`]);
    expect(logLines).toContain("moved aside leftover queue holder: alpha (job j1, interrupted)");
  });

  it("(c) a resumed run logs no queue check", async () => {
    await createSteps(config()).steps.run("f1", { resumeFrom: "some-run" });
    expect(logLines.filter((l) => l.startsWith("queue holders in"))).toEqual([]);
  });
});

describe("the jobs folder must be the test server's", () => {
  it("(d) a different folder fails plainly before any restart or runner call", async () => {
    const home = join(T, "home");
    const r = await createSteps(config({ testHome: home })).steps.run("f1");
    expect(r.finished).toBe(false);
    if (r.finished) throw new Error("unreachable");
    expect(r.reason).toBe(`the driver's test jobs folder ${jobsDir} is not the test server's jobs folder ${testServerPaths(home).jobs}`);
    expect(r.codeCommit).toMatch(/^[0-9a-f]{40}$/);
    expect(() => calls()).toThrow();
  });

  it("(e) the matching folder runs as usual", async () => {
    const home = join(T, "home");
    const r = await createSteps(config({ testHome: home, testJobsDir: testServerPaths(home).jobs })).steps.run("f1");
    expect(r.finished).toBe(true);
  });
});

describe("a queue holder the runner still reports", () => {
  it("(f) stdout report: moved aside and the run repeated once; the second result is returned", async () => {
    failFirst(1);
    const r = await createSteps(config()).steps.run("f1");
    expect(r.finished).toBe(true);
    if (!r.finished) throw new Error("unreachable");
    expect(r.result).toBe("pass");
    expect(calls()).toEqual(RETRY);
    expect(moveArgs()).toEqual(["move-aside --project other"]);
    expect(logLines).toContain("queue still held by other (job j9) after clean-up; moving it aside and running once more");
    const dirs = outDirs();
    expect(dirs.length).toBe(2);
    expect(dirs[0]).not.toBe(dirs[1]);
    expect(r.runId).toBe(dirs[1].split("/").pop()!);
  });

  it("(g) the report file alone is enough to retry", async () => {
    failFirst(1);
    const r = await createSteps(config({ runnerCmd: [fakeRunner("report")] })).steps.run("f1");
    expect(r.finished).toBe(true);
    expect(calls()).toEqual(RETRY);
  });

  it("(h) a second not-cleared fail is returned as the fail, no third runner call", async () => {
    failFirst(5);
    const r = await createSteps(config()).steps.run("f1");
    expect(r.finished).toBe(true);
    if (!r.finished) throw new Error("unreachable");
    expect(r.result).toBe("fail");
    expect(calls().filter((c) => c === "runner").length).toBe(2);
  });

  it("(i) the feature's own project is not retried", async () => {
    failFirst(1);
    const r = await createSteps(config({ runnerCmd: [fakeRunner("stdout", "f1")] })).steps.run("f1");
    expect(r.finished).toBe(true);
    if (!r.finished) throw new Error("unreachable");
    expect(r.result).toBe("fail");
    expect(calls()).toEqual(["status", "start", "runner"]);
  });

  it("(j) a resumed run is not retried", async () => {
    failFirst(1);
    const r = await createSteps(config()).steps.run("f1", { resumeFrom: "some-run" });
    expect(r.finished).toBe(true);
    if (!r.finished) throw new Error("unreachable");
    expect(r.result).toBe("fail");
    expect(calls()).toEqual(["runner"]);
  });
});
