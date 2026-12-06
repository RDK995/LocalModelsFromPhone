import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createSteps, paths, type StepsConfig } from "./e2e-driver";
import { holdsQueue } from "./e2e-runner";
import { defaultTestHome, testServerPaths } from "./test-server";

/** M63zzzzzm-T1 / FR229, AC228: before a fresh run the driver moves aside other projects whose jobs hold the test server's queue. */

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

function fakeRunner(): string {
  return exe(
    "runner",
    `echo runner >> ${T}/calls
prev=""
out=""
for a in "$@"; do
  if [ "$prev" = "--out-dir" ]; then out="$a"; fi
  prev="$a"
done
mkdir -p "$out"
echo "- The owner's real server: never busy" > "$out/report.md"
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
    runnerCmd: [fakeRunner()],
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
const list = (...names: string[]) => writeFileSync(projectsFile, JSON.stringify({ projects_root: "/x", projects: names.map((name) => ({ name, folder: `/x/${name}` })) }));
const job = (id: string, project: string, state: string, waiting_for: string | null = null) =>
  writeFileSync(join(jobsDir, `${id}.json`), JSON.stringify({ id, project, state, waiting_for }));
const TODAY = ["status", "start", "runner"];
const MOVED = ["stop", "status", "move-aside", "start", "status", "runner"];

beforeEach(() => {
  T = mkdtempSync(join(tmpdir(), "e2e-driver-queue-holders-"));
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

describe("run step with another project's job holding the queue", () => {
  it("(a) an interrupted job of another project is moved aside", async () => {
    job("j1", "other", "interrupted");
    const r = await createSteps(config()).steps.run("f1");
    expect(r.finished).toBe(true);
    expect(calls()).toEqual(MOVED);
    expect(moveArgs()).toEqual(["move-aside --project other"]);
    expect(logLines).toContain("moved aside leftover queue holder: other (job j1, interrupted)");
  });

  it("(b) a stopped job of another project is moved aside", async () => {
    job("j2", "other", "stopped");
    const r = await createSteps(config()).steps.run("f1");
    expect(r.finished).toBe(true);
    expect(calls()).toEqual(MOVED);
    expect(logLines).toContain("moved aside leftover queue holder: other (job j2, stopped)");
  });

  it("(c) a job waiting for a package answer of another project is moved aside", async () => {
    job("j3", "other", "waiting_for_you", "package");
    const r = await createSteps(config()).steps.run("f1");
    expect(r.finished).toBe(true);
    expect(calls()).toEqual(MOVED);
    expect(moveArgs()).toEqual(["move-aside --project other"]);
  });

  it("(d) the feature's own listed project and another project's holder go in one stop / start", async () => {
    list("f1");
    job("j1", "other", "interrupted");
    const r = await createSteps(config()).steps.run("f1");
    expect(r.finished).toBe(true);
    expect(calls()).toEqual(["stop", "status", "move-aside", "move-aside", "start", "status", "runner"]);
    expect(moveArgs()).toEqual(["move-aside --project f1", "move-aside --project other"]);
  });
});

describe("run step leaves these alone", () => {
  const expectToday = async (over: Partial<StepsConfig> = {}) => {
    const r = await createSteps(config(over)).steps.run("f1");
    expect(r.finished).toBe(true);
    expect(calls()).toEqual(TODAY);
  };

  it("(e) a done job and a queued job of another project are no holders", async () => {
    job("j1", "other", "done");
    job("j2", "other", "queued");
    await expectToday();
  });

  it("(f) an interrupted job of the feature's own project only is no holder", async () => {
    job("j1", "f1", "interrupted");
    await expectToday();
  });

  it("(g) an unreadable or invalid job file is skipped", async () => {
    writeFileSync(join(jobsDir, "bad.json"), "{not json");
    await expectToday();
  });

  it("(h) a resumed run does no holder clean-up", async () => {
    job("j1", "other", "interrupted");
    const r = await createSteps(config()).steps.run("f1", { resumeFrom: "some-run" });
    expect(r.finished).toBe(true);
    expect(calls()).toEqual(["runner"]);
  });

  it("(i) no testJobsDir: an interrupted job on disk is not looked at", async () => {
    job("j1", "other", "interrupted");
    await expectToday({ testJobsDir: undefined });
  });
});

describe("command line and export", () => {
  it("(j) testJobsDir defaults to the test home's jobs folder and --test-jobs-dir overrides it", () => {
    expect(paths([]).cfg.testJobsDir).toBe(testServerPaths(defaultTestHome()).jobs);
    expect(paths(["--test-jobs-dir", "/tmp/x/jobs"]).cfg.testJobsDir).toBe("/tmp/x/jobs");
  });

  it("(k) holdsQueue is exported from e2e-runner", () => {
    expect(holdsQueue({ state: "interrupted" })).toBe(true);
    expect(holdsQueue({ state: "done" })).toBe(false);
  });
});
