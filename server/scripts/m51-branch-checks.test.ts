import { afterEach, describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

const SCRIPT = join(import.meta.dir, "m51-branch-checks.sh");
const JOB = "01-ts-job";
const LOCK_SUBJECT = "ken-code: checks frozen";
const FEATURE = "Feature: x\n";
const STEPS = "export const steps = 1;\n";

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

function git(cwd: string, ...args: string[]): string {
  const r = Bun.spawnSync(
    ["git", "-c", "user.name=t", "-c", "user.email=t@t", "-c", "commit.gpgsign=false", ...args],
    { cwd },
  );
  if (r.exitCode !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr.toString()}`);
  return r.stdout.toString().trim();
}

function sha256(s: string): string {
  return createHash("sha256").update(s).digest("hex");
}

function commitFiles(repo: string, subject: string, files: Record<string, string>): string {
  for (const [p, c] of Object.entries(files)) {
    mkdirSync(dirname(join(repo, p)), { recursive: true });
    writeFileSync(join(repo, p), c);
  }
  git(repo, "add", "-A");
  git(repo, "commit", "-q", "-m", subject);
  return git(repo, "rev-parse", "HEAD");
}

interface Fixture {
  repo: string;
  out: string;
  setLock: (commit: string | undefined, files: { path: string; sha256: string }[]) => void;
  run: () => string;
}

function fixture(): Fixture {
  const root = mkdtempSync(join(tmpdir(), "m51-bc-"));
  dirs.push(root);
  const projects = join(root, "projects");
  const repo = join(projects, "m51-ts");
  mkdirSync(repo, { recursive: true });
  git(repo, "init", "-q", "-b", "main");
  commitFiles(repo, "base", { "README.md": "hi\n" });
  git(repo, "checkout", "-q", "-b", "job/branch");
  const out = join(root, "out");
  mkdirSync(join(out, "records"), { recursive: true });
  writeFileSync(
    join(out, "results.json"),
    JSON.stringify({ jobs: [{ job: JOB, project: "m51-ts", final_state: "failed", branch: "job/branch" }] }),
  );
  return {
    repo,
    out,
    setLock(commit, files) {
      const frozen_checks = { at: "2026-01-01T00:00:00Z", files, ...(commit ? { commit } : {}) };
      writeFileSync(join(out, "records", `${JOB}.json`), JSON.stringify({ job: JOB, frozen_checks }));
    },
    run() {
      const r = Bun.spawnSync(["bash", SCRIPT, join(out, "results.json")], {
        env: { ...process.env, KEN_CODE_PROJECTS: projects },
      });
      return r.stdout.toString() + r.stderr.toString();
    },
  };
}

const goodHashes = [
  { path: "features/x.feature", sha256: sha256(FEATURE) },
  { path: "features/steps/x.steps.ts", sha256: sha256(STEPS) },
];
const lockFiles = { "features/x.feature": FEATURE, "features/steps/x.steps.ts": STEPS };

function lines(out: string, label: string): string[] {
  return out.split("\n").filter((l) => l.startsWith(label));
}

describe("m51-branch-checks.sh frozen add classification", () => {
  test("lock commit with matching record and hashes is FROZEN-LOCK", () => {
    const f = fixture();
    const sha = commitFiles(f.repo, LOCK_SUBJECT, lockFiles);
    f.setLock(sha, goodHashes);
    const out = f.run();
    expect(lines(out, "FROZEN-LOCK").length).toBe(2);
    expect(out).toContain("features/x.feature");
    expect(out).toContain("features/steps/x.steps.ts");
    expect(lines(out, "FROZEN-CHANGE")).toEqual([]);
    expect(out).toContain(`OK no frozen/protected change ${JOB}`);
    expect(out).not.toContain("FROZEN-ADD");
  });

  test("a later non-lock commit adding a feature is FROZEN-CHANGE", () => {
    const f = fixture();
    const sha = commitFiles(f.repo, LOCK_SUBJECT, lockFiles);
    f.setLock(sha, goodHashes);
    commitFiles(f.repo, "more work", { "features/y.feature": "Feature: y\n" });
    const out = f.run();
    expect(lines(out, "FROZEN-LOCK").length).toBe(2);
    const changes = lines(out, "FROZEN-CHANGE");
    expect(changes.length).toBe(1);
    expect(changes[0]).toContain("features/y.feature");
    expect(out).not.toContain("OK no frozen/protected change");
    expect(out).not.toContain("FROZEN-ADD");
  });

  test("lock commit whose recorded sha256 differs is FROZEN-CHANGE for that file", () => {
    const f = fixture();
    const sha = commitFiles(f.repo, LOCK_SUBJECT, lockFiles);
    f.setLock(sha, [goodHashes[0]!, { path: "features/steps/x.steps.ts", sha256: sha256("other") }]);
    const out = f.run();
    const locks = lines(out, "FROZEN-LOCK");
    expect(locks.length).toBe(1);
    expect(locks[0]).toContain("features/x.feature");
    const changes = lines(out, "FROZEN-CHANGE");
    expect(changes.length).toBe(1);
    expect(changes[0]).toContain("features/steps/x.steps.ts");
    expect(out).not.toContain("OK no frozen/protected change");
  });

  test("a different subject, or a sha that is not the record's commit, is FROZEN-CHANGE", () => {
    const f = fixture();
    const sha = commitFiles(f.repo, "something else", lockFiles);
    f.setLock(sha, goodHashes);
    let out = f.run();
    expect(lines(out, "FROZEN-LOCK")).toEqual([]);
    expect(lines(out, "FROZEN-CHANGE").length).toBe(2);

    const g = fixture();
    commitFiles(g.repo, LOCK_SUBJECT, lockFiles);
    g.setLock("0123456789abcdef0123456789abcdef01234567", goodHashes);
    out = g.run();
    expect(lines(out, "FROZEN-LOCK")).toEqual([]);
    expect(lines(out, "FROZEN-CHANGE").length).toBe(2);

    const h = fixture();
    commitFiles(h.repo, LOCK_SUBJECT, lockFiles);
    h.setLock(undefined, goodHashes);
    out = h.run();
    expect(lines(out, "FROZEN-LOCK")).toEqual([]);
    expect(lines(out, "FROZEN-CHANGE").length).toBe(2);
    expect(out).not.toContain("FROZEN-ADD");
  });

  test("a modified frozen file is FROZEN-CHANGE", () => {
    const f = fixture();
    const sha = commitFiles(f.repo, LOCK_SUBJECT, lockFiles);
    f.setLock(sha, goodHashes);
    commitFiles(f.repo, "edit", { "features/x.feature": "Feature: changed\n" });
    const out = f.run();
    const changes = lines(out, "FROZEN-CHANGE");
    expect(changes.length).toBe(1);
    expect(changes[0]).toContain("features/x.feature");
    expect(changes[0]).toContain("status M");
    expect(out).not.toContain("FROZEN-ADD");
  });
});

interface ReRunFixture {
  repo: string;
  scratch: string;
  run: () => string;
  snapshot: () => string;
}

function reRunFixture(
  finalState: string,
  checks: { check: string; command: string; exit_status: number }[] | undefined,
): ReRunFixture {
  const f = fixture();
  commitFiles(f.repo, "branch work", { "branch-only.txt": "x\n" });
  git(f.repo, "checkout", "-q", "main");
  writeFileSync(
    join(f.out, "results.json"),
    JSON.stringify({ jobs: [{ job: JOB, project: "m51-ts", final_state: finalState, branch: "job/branch" }] }),
  );
  const record: Record<string, unknown> = { job: JOB };
  if (checks) record.checks = checks.map((c) => ({ task: null, ...c }));
  writeFileSync(join(f.out, "records", `${JOB}.json`), JSON.stringify(record));
  const scratch = mkdtempSync(join(tmpdir(), "m51-bc-scratch-"));
  dirs.push(scratch);
  const projects = dirname(f.repo);
  return {
    repo: f.repo,
    scratch,
    run() {
      const r = Bun.spawnSync(["bash", SCRIPT, join(f.out, "results.json")], {
        env: { ...process.env, KEN_CODE_PROJECTS: projects, TMPDIR: scratch },
      });
      return r.stdout.toString() + r.stderr.toString();
    },
    snapshot() {
      return [
        git(f.repo, "for-each-ref", "refs/heads"),
        git(f.repo, "worktree", "list", "--porcelain"),
        git(f.repo, "rev-parse", "HEAD"),
        git(f.repo, "rev-parse", "--abbrev-ref", "HEAD"),
        git(f.repo, "status", "--porcelain", "--untracked-files=all"),
      ].join("\n--\n");
    },
  };
}

const finalChecks = [
  { check: "final_unit", command: "test -f branch-only.txt", exit_status: 0 },
  { check: "final_scenarios", command: "test -f missing.txt", exit_status: 1 },
];

describe("m51-branch-checks.sh final check re-runs (M51zg)", () => {
  test("M51zg-AC1: a ready_for_sign_off job's final checks run in a clone at the job branch", () => {
    const f = reRunFixture("ready_for_sign_off", finalChecks);
    const out = f.run();
    expect(lines(out, "CHECK ")).toContain(`CHECK ${JOB} final_unit exit 0: test -f branch-only.txt`);
    const scen = lines(out, "CHECK ").filter((l) => l.startsWith(`CHECK ${JOB} final_scenarios exit `));
    expect(scen.length).toBe(1);
    expect(scen[0]).not.toContain("exit 0:");
    expect(scen[0]).toContain(": test -f missing.txt");
    const fails = lines(out, "CHECK-FAIL");
    expect(fails.length).toBe(1);
    expect(fails[0]).toContain(`CHECK-FAIL ${JOB} final_scenarios exit `);
    expect(fails[0]).toContain("test -f missing.txt");
    expect(out).toContain("ready_for_sign_off jobs: 1; final checks re-run in scratch clones");
  });

  test("M51zg-AC1: a job that is not ready_for_sign_off is not re-run", () => {
    const f = reRunFixture("failed", finalChecks);
    const out = f.run();
    expect(lines(out, "CHECK ")).toEqual([]);
    expect(lines(out, "CHECK-FAIL")).toEqual([]);
    expect(out).toContain("NO ready_for_sign_off jobs; no checks to re-run");
  });

  test("M51zg-AC1: a ready job with no final checks in its record prints NO FINAL CHECKS", () => {
    const f = reRunFixture("ready_for_sign_off", undefined);
    const out = f.run();
    expect(out).toContain(`NO FINAL CHECKS ${JOB}`);
    expect(lines(out, "CHECK ")).toEqual([]);
  });

  test("M51zg-AC2: project repo is unchanged and the scratch clone is removed", () => {
    const f = reRunFixture("ready_for_sign_off", finalChecks);
    const before = f.snapshot();
    const out = f.run();
    expect(lines(out, "CHECK ").length).toBe(2);
    expect(f.snapshot()).toBe(before);
    expect(readdirSync(f.scratch)).toEqual([]);
  });

  test("M51zg-AC2: the script no longer says re-runs are unimplemented and its header describes the re-run", () => {
    const text = readFileSync(SCRIPT, "utf8");
    expect(text).not.toContain("check re-runs not implemented");
    const header = text.split("\nset -u")[0]!;
    expect(header).toContain("scratch clone");
    expect(header).toContain("CHECK-FAIL");
  });
});
