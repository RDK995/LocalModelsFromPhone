import { afterEach, describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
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
