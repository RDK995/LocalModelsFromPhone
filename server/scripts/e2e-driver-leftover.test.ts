import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createSteps, paths, type StepsConfig } from "./e2e-driver";
import { defaultTestHome, testServerPaths } from "./test-server";

/** M63zzw-T1 / FR168, AC167: the run step moves a leftover test project aside before the runner starts, only when projects.json lists it. */

const SERVER_DIR = resolve(import.meta.dir, "..");
let T: string;
let repo: string;
let projectsFile: string;

function exe(name: string, body: string): string {
  const p = join(T, name);
  writeFileSync(p, `#!/bin/sh\n${body}\n`);
  chmodSync(p, 0o755);
  return p;
}

/** Fake test server: records each call in ts-calls; a file named fail-<command> makes that command exit 1. */
function fakeTestServer(): string {
  return exe(
    "test-server",
    `echo "$1" >> ${T}/calls
if [ -f ${T}/fail-$1 ]; then echo "boom" >&2; exit 1; fi
case "$1" in
  status) if [ -f ${T}/ts-running ]; then echo "running: pid 1, port 7799, home h"; else echo "not running: port 7799, home h"; fi ;;
  start) touch ${T}/ts-running; echo "started: pid 1, port 7799" ;;
  stop) rm -f ${T}/ts-running; echo "stopped" ;;
  move-aside) echo "$@" >> ${T}/move-args; echo "moved: folder-x (entry)" ;;
esac
exit 0`,
  );
}

/** Fake runner: records "runner" in the same calls file and makes its run folder. */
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
    ...over,
  };
}

const calls = () => readFileSync(join(T, "calls"), "utf8").trim().split("\n");
const list = (...names: string[]) => writeFileSync(projectsFile, JSON.stringify({ projects_root: "/x", projects: names.map((name) => ({ name, folder: `/x/${name}` })) }));

beforeEach(() => {
  T = mkdtempSync(join(tmpdir(), "e2e-driver-leftover-"));
  repo = join(T, "repo");
  projectsFile = join(T, "projects.json");
  mkdirSync(join(repo, ".harness"), { recursive: true });
  writeFileSync(join(repo, "features.json"), JSON.stringify({ features: [{ name: "f1" }] }));
  const git = (...a: string[]) => Bun.spawnSync(["git", "-c", "user.email=t@t", "-c", "user.name=t", ...a], { cwd: repo });
  git("init", "-q", "-b", "work");
  git("commit", "-q", "--allow-empty", "-m", "first");
});

afterEach(() => {
  rmSync(T, { recursive: true, force: true });
});

describe("run step with a leftover project listed", () => {
  it("calls stop, status, move-aside --project, start, status, then the runner", async () => {
    list("f1");
    const r = await createSteps(config()).steps.run("f1");
    expect(r.finished).toBe(true);
    expect(calls()).toEqual(["stop", "status", "move-aside", "start", "status", "runner"]);
    expect(readFileSync(join(T, "move-args"), "utf8").trim()).toBe("move-aside --project f1");
  });

  it("moves it aside before every runner start when called twice", async () => {
    list("f1");
    const { steps } = createSteps(config());
    await steps.run("f1");
    await steps.run("f1");
    const c = calls();
    expect(c.filter((x) => x === "move-aside").length).toBe(2);
    expect(c.filter((x) => x === "runner").length).toBe(2);
    expect(c.indexOf("move-aside")).toBeLessThan(c.indexOf("runner"));
    expect(c.lastIndexOf("move-aside")).toBeLessThan(c.lastIndexOf("runner"));
    expect(c.lastIndexOf("move-aside")).toBeGreaterThan(c.indexOf("runner"));
  });

  for (const failing of ["stop", "move-aside", "start"]) {
    it(`a failing ${failing} ends the step not finished and the runner is not started`, async () => {
      list("f1");
      writeFileSync(join(T, `fail-${failing}`), "");
      const r = await createSteps(config()).steps.run("f1");
      expect(r.finished).toBe(false);
      expect(r.reason).toContain(failing);
      expect(calls()).not.toContain("runner");
    });
  }
});

describe("run step with no leftover listed", () => {
  const expectToday = async (over: Partial<StepsConfig>) => {
    const r = await createSteps(config(over)).steps.run("f1");
    expect(r.finished).toBe(true);
    expect(calls()).toEqual(["status", "start", "runner"]);
  };

  it("no testProjectsFile field", () => expectToday({ testProjectsFile: undefined }));
  it("missing file", () => expectToday({ testProjectsFile: join(T, "nope.json") }));
  it("invalid JSON file", () => {
    writeFileSync(projectsFile, "{not json");
    return expectToday({});
  });
  it("file listing another name", () => {
    list("other");
    return expectToday({});
  });
});

describe("command line", () => {
  it("defaults testProjectsFile to the test home's projects.json", () => {
    expect(paths([]).cfg.testProjectsFile).toBe(testServerPaths(defaultTestHome()).projectsFile);
  });
  it("--test-projects-file overrides it", () => {
    expect(paths(["--test-projects-file", "/tmp/x/p.json"]).cfg.testProjectsFile).toBe("/tmp/x/p.json");
  });
});
