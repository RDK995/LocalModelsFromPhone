import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createSteps, type StepsConfig } from "./e2e-driver";

/** M63zzzzzo-T2 / FR231 (2), AC230: a run asked to resume that fell back to fresh gets the one not-cleared retry, without --resume-from. */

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

/** The first N runs (N in <T>/fails) print a not-cleared fail for `holder`; with fresh=true every run also prints a "fresh run:" line. Each call's args are recorded. */
function fakeRunner(opts: { fresh: boolean; holder?: string }): string {
  const msg = `the test server was not cleared: job j9 of project ${opts.holder ?? "other"} is interrupted`;
  return exe(
    "runner",
    `echo runner >> ${T}/calls
n=$(grep -c '^runner$' ${T}/calls)
fails=$(cat ${T}/fails 2>/dev/null || echo 0)
echo "$*" >> ${T}/runner-args
prev=""
out=""
for a in "$@"; do
  if [ "$prev" = "--out-dir" ]; then out="$a"; fi
  prev="$a"
done
echo "$out" >> ${T}/out-dirs
mkdir -p "$out"
echo "- The owner's real server: never busy" > "$out/report.md"
${opts.fresh ? `echo "fresh run: no usable checkpoint"` : ""}
if [ "$n" -le "$fails" ]; then
  echo "FAIL f: ${msg}"
  exit 1
fi
echo "PASS f: all good"
exit 0`,
  );
}

function config(runnerCmd: string[]): StepsConfig {
  return {
    repoRoot: repo,
    serverDir: SERVER_DIR,
    stateDir: join(T, "state"),
    evidenceDir: join(repo, ".harness", "evidence", "e2e"),
    roundLogPath: join(repo, ".harness", "evidence", "e2e", "round-log.md"),
    featuresPath: join(repo, "features.json"),
    claudeBin: join(T, "claude"),
    runnerCmd,
    testServerCmd: [fakeTestServer()],
    realUrl: "http://127.0.0.1:7789",
    testProjectsFile: projectsFile,
    testJobsDir: jobsDir,
    log: (l) => logLines.push(l),
  };
}

const lines = (f: string) => readFileSync(join(T, f), "utf8").trim().split("\n");
const calls = () => lines("calls");
const failFirst = (n: number) => writeFileSync(join(T, "fails"), String(n));

beforeEach(() => {
  T = mkdtempSync(join(tmpdir(), "e2e-driver-resume-fallback-"));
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

describe("a resume that fell back to a fresh run", () => {
  it("(1) a not-cleared fail for another project: moved aside, one more runner call without --resume-from", async () => {
    failFirst(1);
    const r = await createSteps(config([fakeRunner({ fresh: true })])).steps.run("f1", { resumeFrom: "some-run" });
    expect(r.finished).toBe(true);
    if (!r.finished) throw new Error("unreachable");
    expect(r.result).toBe("pass");
    expect(calls()).toEqual(["runner", "stop", "status", "move-aside", "start", "status", "runner"]);
    expect(lines("move-args")).toEqual(["move-aside --project other"]);
    const args = lines("runner-args");
    expect(args.length).toBe(2);
    expect(args[0]).toContain("--resume-from");
    expect(args[1]).not.toContain("--resume-from");
    expect(args[1]).toContain("--queue-check");
    expect(r.runId).toBe(lines("out-dirs")[1].split("/").pop()!);
  });

  it("(2) a second not-cleared fail is returned as the fail, runner called exactly twice", async () => {
    failFirst(5);
    const r = await createSteps(config([fakeRunner({ fresh: true })])).steps.run("f1", { resumeFrom: "some-run" });
    expect(r.finished).toBe(true);
    if (!r.finished) throw new Error("unreachable");
    expect(r.result).toBe("fail");
    expect(calls().filter((c) => c === "runner").length).toBe(2);
    expect(r.runId).toBe(lines("out-dirs")[1].split("/").pop()!);
  });

  it("(3) a really resumed run (no 'fresh run:' line) is not retried", async () => {
    failFirst(1);
    const r = await createSteps(config([fakeRunner({ fresh: false })])).steps.run("f1", { resumeFrom: "some-run" });
    expect(r.finished).toBe(true);
    if (!r.finished) throw new Error("unreachable");
    expect(r.result).toBe("fail");
    expect(calls()).toEqual(["runner"]);
  });

  it("(4) the feature's own project is not retried", async () => {
    failFirst(1);
    const r = await createSteps(config([fakeRunner({ fresh: true, holder: "f1" })])).steps.run("f1", { resumeFrom: "some-run" });
    expect(r.finished).toBe(true);
    if (!r.finished) throw new Error("unreachable");
    expect(r.result).toBe("fail");
    expect(calls()).toEqual(["runner"]);
  });
});
