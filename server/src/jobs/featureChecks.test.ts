import { describe, it, expect, afterAll } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { spawnSync } from "child_process";
import { createProject } from "./createProject";
import { runFeatureChecks } from "./featureChecks";
import type { FeaturePlan } from "./featureStore";
import { renderFeature, type Proposal } from "./scenarios";
import { TYPESCRIPT_COMMANDS } from "./createProject";
import { createFeatureBranch } from "./worktree";

/** M59-T1 / FR107: the feature checks run on the feature branch's latest commit in a temporary checkout; a real starter-kit project. */

const base = mkdtempSync(join(tmpdir(), "feature-checks-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);

const configFile = join(base, "projects.json");
let folder = "";
let branch = "";
const git = (...args: string[]) => {
  const r = spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...args], { cwd: folder, encoding: "utf-8" });
  return (r.stdout ?? "").trim();
};
const commit = (message: string) => {
  git("add", "-A");
  git("commit", "-m", message);
};

const given = { phrase: "the name {string}", args: ["Ann"] };
const when = { phrase: "I greet them", args: [] as string[] };
const checks: Proposal = {
  feature: "Greeting checks",
  scenarios: [
    { name: "Plain greeting", label: "new", given: [given], when: [when], then: [{ phrase: "the greeting is {string}", args: ["Hello, Ann!"] }] },
    { name: "Wrong greeting", label: "new", given: [given], when: [when], then: [{ phrase: "the greeting is {string}", args: ["HELLO, ANN!"] }] },
    { name: "Loud greeting", label: "new", given: [given], when: [when], then: [{ new_step: "the greeting is in capital letters" }] },
  ],
};
const plan: FeaturePlan = {
  too_big: false,
  title: "Loud greeting",
  jobs: [{ title: "Job 1", request: "Do it", builds_on: [] }],
  checks,
  checks_feature: renderFeature(checks),
  checks_text: "",
};
const input = (afterJob: number, over: Partial<Parameters<typeof runFeatureChecks>[0]> = {}) => ({
  folder,
  branch,
  language: "typescript" as const,
  commands: TYPESCRIPT_COMMANDS,
  plan,
  afterJob,
  ...over,
});
const status = () => git("status", "--porcelain");
function expectUntouched(before: string) {
  const files = (dir: string): string[] => (existsSync(dir) ? readdirSync(dir) : []);
  expect(files(join(folder, "features")).filter((f) => f.includes("feature-checks"))).toEqual([]);
  expect(git("ls-tree", "-r", "--name-only", branch).split("\n").filter((f) => f.includes("feature-checks"))).toEqual([]);
  expect(status()).toBe(before);
  expect(git("worktree", "list").split("\n").length).toBe(1);
}

describe("runFeatureChecks (M59-T1, FR107)", () => {
  it("setup: a ready starter-kit project with a feature branch", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
    if (spawnSync("git", ["rev-parse", "--git-dir"], { cwd: folder }).status !== 0) spawnSync("git", ["init"], { cwd: folder });
    commit("base");
    branch = (await createFeatureBranch(folder, "abc")).branch;
  }, 180000);

  it("M59-AC1: pass / fail / not yet runnable per check, on the branch tip, leaving nothing behind", async () => {
    const before = status();
    const result = await runFeatureChecks(input(1));
    expect(result.results.map((r) => [r.name, r.result])).toEqual([
      ["Plain greeting", "pass"],
      ["Wrong greeting", "fail"],
      ["Loud greeting", "not_yet_runnable"],
    ]);
    expect(result.results[0].detail).toBeUndefined();
    expect(result.results[1].detail).toContain("HELLO, ANN!");
    expect(result.results[2].detail).toBeTruthy();
    expect(result.passed).toBe(1);
    expect(result.total).toBe(3);
    expect(result.summary).toBe("1 of 3 feature checks pass");
    expect(result.after_job).toBe(1);
    expect(result.commit).toBe(git("rev-parse", branch));
    expectUntouched(before);
  }, 240000);

  it("M59-AC2: a later commit that adds the missing step makes that check pass (latest commit used)", async () => {
    // Put the new commit on the feature branch without touching the project's checkout: a throw-away worktree.
    const wt = join(base, "advance");
    git("worktree", "add", wt, branch);
    writeFileSync(join(wt, "src", "shout.ts"), 'export const shout = (name: string): string => `HELLO, ${name.toUpperCase()}!`;\n');
    writeFileSync(
      join(wt, "features", "steps", "shout.steps.ts"),
      'import assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\nimport { shout } from "../../src/shout.ts";\n\nThen("the greeting is in capital letters", () => {\n  assert.equal(shout("Ann"), "HELLO, ANN!");\n});\n'
    );
    spawnSync("git", ["add", "-A"], { cwd: wt });
    spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "add shout"], { cwd: wt });
    git("worktree", "remove", "--force", wt);
    const before = status();
    const result = await runFeatureChecks(input(2));
    expect(result.results.map((r) => r.result)).toEqual(["pass", "fail", "pass"]);
    expect(result.summary).toBe("2 of 3 feature checks pass");
    expect(result.commit).toBe(git("rev-parse", branch));
    expect(result.after_job).toBe(2);
    expectUntouched(before);
  }, 240000);

  it("a branch that does not exist gives every check as fail with a detail, and does not throw", async () => {
    const result = await runFeatureChecks(input(3, { branch: "ken-code/feature-nope" }));
    expect(result.results.map((r) => r.result)).toEqual(["fail", "fail", "fail"]);
    for (const r of result.results) expect(r.detail).toBeTruthy();
    expect(result.passed).toBe(0);
    expect(result.summary).toBe("0 of 3 feature checks pass");
    expect(result.commit).toBe("");
  }, 60000);
});
