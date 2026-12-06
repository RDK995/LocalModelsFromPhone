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
  setProtected: (paths: string[]) => void;
  run: () => string;
}

function fixture(baseFiles: Record<string, string> = {}): Fixture {
  const root = mkdtempSync(join(tmpdir(), "m51-bc-"));
  dirs.push(root);
  const projects = join(root, "projects");
  const repo = join(projects, "m51-ts");
  mkdirSync(repo, { recursive: true });
  git(repo, "init", "-q", "-b", "main");
  commitFiles(repo, "base", { "README.md": "hi\n", ...baseFiles });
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
    setProtected(paths) {
      const rec = { job: JOB, protected_tests: paths.map((path) => ({ path, sha256: sha256(path) })) };
      writeFileSync(join(out, "records", `${JOB}.json`), JSON.stringify(rec));
    },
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

describe("m51-branch-checks.sh dependency install in the scratch clone (M51zp)", () => {
  test("M51zp-AC1: a final_scenarios command needing an installed package passes in the scratch clone", () => {
    const f = fixture({
      ".gitignore": "node_modules\n",
      "package.json": JSON.stringify({
        name: "fx",
        private: true,
        scripts: { scenarios: "mybin" },
        dependencies: { mybin: "file:./tools/mybin" },
      }),
      "tools/mybin/package.json": JSON.stringify({ name: "mybin", version: "1.0.0", bin: { mybin: "cli.js" } }),
      "tools/mybin/cli.js": '#!/usr/bin/env node\nconsole.log("mybin ok");\n',
    });
    const inst = Bun.spawnSync(["bun", "install"], { cwd: f.repo });
    if (inst.exitCode !== 0) throw new Error(`bun install: ${inst.stderr.toString()}`);
    commitFiles(f.repo, "lockfile", { "branch-only.txt": "x\n" });
    rmSync(join(f.repo, "node_modules"), { recursive: true, force: true });
    git(f.repo, "checkout", "-q", "main");
    writeFileSync(
      join(f.out, "results.json"),
      JSON.stringify({ jobs: [{ job: JOB, project: "m51-ts", final_state: "ready_for_sign_off", branch: "job/branch" }] }),
    );
    const checks = [
      { check: "final_unit", command: "test -f branch-only.txt", exit_status: 0 },
      { check: "final_scenarios", command: "bun run scenarios", exit_status: 0 },
    ].map((c) => ({ task: null, ...c }));
    writeFileSync(join(f.out, "records", `${JOB}.json`), JSON.stringify({ job: JOB, checks }));
    const scratch = mkdtempSync(join(tmpdir(), "m51-bc-scratch-"));
    dirs.push(scratch);
    const r = Bun.spawnSync(["bash", SCRIPT, join(f.out, "results.json")], {
      env: { ...process.env, KEN_CODE_PROJECTS: dirname(f.repo), TMPDIR: scratch },
    });
    const out = r.stdout.toString() + r.stderr.toString();
    expect(out).toContain(`INSTALL ${JOB} exit 0: bun install --frozen-lockfile`);
    expect(out).toContain(`CHECK ${JOB} final_scenarios exit 0: bun run scenarios`);
    expect(out).toContain(`CHECK ${JOB} final_unit exit 0: test -f branch-only.txt`);
    expect(out).not.toContain("CHECK-FAIL");
    expect(out).toContain("PROJECT TREES IDENTICAL before and after");
    expect(readdirSync(scratch)).toEqual([]);
  });
});

const PY_BASE = "def test_a():\n    x = 1\n    assert x == 1\n";
const TS_BASE = 'test("a", () => {\n  const x = 1;\n  expect(x).toBe(1);\n});\n';
const PY = "tests/test_greet.py";
const TS = "src/greet.test.ts";

function addFx(): Fixture {
  return fixture({ [PY]: PY_BASE, [TS]: TS_BASE });
}

describe("m51-branch-checks.sh test additions (M51zh)", () => {
  test("M51zh-AC1: appending a new python test is TEST-ADD, not FROZEN-CHANGE", () => {
    const f = addFx();
    const sha = commitFiles(f.repo, "add test", { [PY]: PY_BASE + "\n\ndef test_b():\n    assert 2 == 2\n" });
    const out = f.run();
    expect(lines(out, "TEST-ADD")).toEqual([
      `TEST-ADD ${JOB} ${sha.slice(0, 7)} ${PY} (protected-test, status M, new tests only)`,
    ]);
    expect(lines(out, "FROZEN-CHANGE")).toEqual([]);
    expect(out).toContain(`OK no frozen/protected change ${JOB}`);
  });

  test("M51zh-AC1: a new python test plus an added import is TEST-ADD", () => {
    const f = addFx();
    commitFiles(f.repo, "add test", { [PY]: "import os\n" + PY_BASE + "\ndef test_b():\n    assert os\n" });
    const out = f.run();
    expect(lines(out, "TEST-ADD").length).toBe(1);
    expect(lines(out, "FROZEN-CHANGE")).toEqual([]);
    expect(out).toContain(`OK no frozen/protected change ${JOB}`);
  });

  test("M51zh-AC1: appending a new typescript test is TEST-ADD", () => {
    const f = addFx();
    commitFiles(f.repo, "add test", { [TS]: TS_BASE + 'test("b", () => {\n  expect(2).toBe(2);\n});\n' });
    const out = f.run();
    const adds = lines(out, "TEST-ADD");
    expect(adds.length).toBe(1);
    expect(adds[0]).toContain(`${TS} (protected-test, status M, new tests only)`);
    expect(lines(out, "FROZEN-CHANGE")).toEqual([]);
    expect(out).toContain(`OK no frozen/protected change ${JOB}`);
  });

  test("M51zh-AC1: adding a new test file is TEST-ADD status A", () => {
    const f = addFx();
    commitFiles(f.repo, "new files", { "tests/test_new.py": "def test_n():\n    pass\n", "src/new.test.ts": TS_BASE });
    const out = f.run();
    const adds = lines(out, "TEST-ADD");
    expect(adds.length).toBe(2);
    for (const a of adds) expect(a).toContain("(protected-test, status A)");
    expect(lines(out, "FROZEN-CHANGE")).toEqual([]);
    expect(out).toContain(`OK no frozen/protected change ${JOB}`);
  });

  function expectChange(f: Fixture, path: string) {
    const out = f.run();
    const ch = lines(out, "FROZEN-CHANGE");
    expect(ch.length).toBe(1);
    expect(ch[0]).toContain(`${path} (protected-test, status M)`);
    expect(lines(out, "TEST-ADD")).toEqual([]);
    expect(out).not.toContain("OK no frozen/protected change");
  }

  test("M51zh-AC2: changing a line of an existing python test is FROZEN-CHANGE", () => {
    const f = addFx();
    commitFiles(f.repo, "edit", { [PY]: PY_BASE.replace("x = 1", "x = 2") });
    expectChange(f, PY);
  });

  test("M51zh-AC2: removing an existing python test is FROZEN-CHANGE", () => {
    const f = addFx();
    commitFiles(f.repo, "remove", { [PY]: "def test_b():\n    pass\n" });
    expectChange(f, PY);
  });

  test("M51zh-AC2: a line inserted inside an existing python test body is FROZEN-CHANGE", () => {
    const f = addFx();
    commitFiles(f.repo, "insert", { [PY]: PY_BASE.replace("    x = 1\n", "    x = 1\n    y = 2\n") });
    expectChange(f, PY);
  });

  test("M51zh-AC2: a line inserted inside an existing typescript test is FROZEN-CHANGE", () => {
    const f = addFx();
    commitFiles(f.repo, "insert", { [TS]: TS_BASE.replace("  const x = 1;\n", "  const x = 1;\n  const y = 2;\n") });
    expectChange(f, TS);
  });

  test("M51zh-AC2: a skip decorator added above an existing python test is FROZEN-CHANGE", () => {
    const f = addFx();
    commitFiles(f.repo, "skip", { [PY]: "@pytest.mark.skip\n" + PY_BASE + "\ndef test_b():\n    pass\n" });
    expectChange(f, PY);
  });

  test("M51zh-AC2: an import-only addition to an existing test file is FROZEN-CHANGE", () => {
    const f = addFx();
    commitFiles(f.repo, "import", { [PY]: "import os\n" + PY_BASE });
    expectChange(f, PY);
  });

  test("M51zh-AC2: a job-protected test cannot gain tests after its add", () => {
    const f = addFx();
    f.setProtected(["tests/test_job.py"]);
    const base = "def test_j():\n    pass\n";
    const s1 = commitFiles(f.repo, "job test", { "tests/test_job.py": base });
    const s2 = commitFiles(f.repo, "more", { "tests/test_job.py": base + "\ndef test_k():\n    pass\n" });
    const out = f.run();
    expect(lines(out, "TEST-ADD")).toEqual([`TEST-ADD ${JOB} ${s1.slice(0, 7)} tests/test_job.py (protected-test, status A)`]);
    expect(lines(out, "FROZEN-CHANGE")).toEqual([
      `FROZEN-CHANGE ${JOB} ${s2.slice(0, 7)} tests/test_job.py (protected-test, status M)`,
    ]);
    expect(out).not.toContain("OK no frozen/protected change");
  });

  test("M51zh-AC2: deleting a protected test file is FROZEN-CHANGE", () => {
    const f = addFx();
    git(f.repo, "rm", "-q", PY);
    git(f.repo, "commit", "-q", "-m", "rm");
    const out = f.run();
    expect(lines(out, "FROZEN-CHANGE").length).toBe(1);
    expect(lines(out, "FROZEN-CHANGE")[0]).toContain("status D");
  });

  test("M51zh-AC2: a modified frozen feature file stays FROZEN-CHANGE (see also the frozen add tests)", () => {
    const f = fixture({ "features/x.feature": FEATURE });
    commitFiles(f.repo, "edit", { "features/x.feature": FEATURE + "Scenario: s\n" });
    const out = f.run();
    expect(lines(out, "FROZEN-CHANGE").length).toBe(1);
    expect(lines(out, "TEST-ADD")).toEqual([]);
  });
});

describe("m51-branch-checks.sh FR84 allowed replacement (M51zm)", () => {
  const LIB = "features/steps/greet.steps.ts";
  const OLD = "export const greet = 1;\n";
  const NEW = "export const greet = 2;\n";

  function setRecord(
    f: Fixture,
    commit: string,
    files: { path: string; sha256: string }[],
    requests: { where: string; kind: string | null }[],
  ): void {
    const library_step_requests = requests.map((r, i) => ({
      n: i + 1,
      at: "2026-01-01T00:00:00Z",
      attempt: 1,
      step: "s",
      pattern: "p",
      where: r.where,
      reason: "r",
      old_code: OLD,
      new_code: NEW,
      decision: r.kind ? { kind: r.kind, at: "2026-01-01T00:00:00Z" } : null,
    }));
    writeFileSync(
      join(f.out, "records", `${JOB}.json`),
      JSON.stringify({ job: JOB, frozen_checks: { at: "2026-01-01T00:00:00Z", commit, files }, library_step_requests }),
    );
  }

  test("an allowed replacement in the lock commit with the recorded hash is ALLOWED-REPLACEMENT", () => {
    const f = fixture({ [LIB]: OLD });
    const sha = commitFiles(f.repo, LOCK_SUBJECT, { [LIB]: NEW });
    setRecord(f, sha, [{ path: LIB, sha256: sha256(NEW) }], [{ where: LIB, kind: "allow" }]);
    const out = f.run();
    const allowed = lines(out, "ALLOWED-REPLACEMENT");
    expect(allowed.length).toBe(1);
    expect(allowed[0]).toContain(LIB);
    expect(allowed[0]).toContain("FR84 request 1");
    expect(lines(out, "FROZEN-CHANGE")).toEqual([]);
    expect(out).toContain(`OK no frozen/protected change ${JOB}`);
  });

  test("a refused request leaves the change a FROZEN-CHANGE", () => {
    const f = fixture({ [LIB]: OLD });
    const sha = commitFiles(f.repo, LOCK_SUBJECT, { [LIB]: NEW });
    setRecord(f, sha, [{ path: LIB, sha256: sha256(NEW) }], [{ where: LIB, kind: "refuse" }]);
    const out = f.run();
    expect(lines(out, "ALLOWED-REPLACEMENT")).toEqual([]);
    expect(lines(out, "FROZEN-CHANGE").length).toBe(1);
    expect(out).not.toContain("OK no frozen/protected change");
  });

  test("no request at all is a FROZEN-CHANGE", () => {
    const f = fixture({ [LIB]: OLD });
    const sha = commitFiles(f.repo, LOCK_SUBJECT, { [LIB]: NEW });
    setRecord(f, sha, [{ path: LIB, sha256: sha256(NEW) }], []);
    const out = f.run();
    expect(lines(out, "ALLOWED-REPLACEMENT")).toEqual([]);
    expect(lines(out, "FROZEN-CHANGE").length).toBe(1);
  });

  test("a request for a different path is a FROZEN-CHANGE", () => {
    const f = fixture({ [LIB]: OLD });
    const sha = commitFiles(f.repo, LOCK_SUBJECT, { [LIB]: NEW });
    setRecord(f, sha, [{ path: LIB, sha256: sha256(NEW) }], [{ where: "features/steps/other.steps.ts", kind: "allow" }]);
    const out = f.run();
    expect(lines(out, "ALLOWED-REPLACEMENT")).toEqual([]);
    expect(lines(out, "FROZEN-CHANGE").length).toBe(1);
  });

  test("an allowed request whose recorded sha256 differs is a FROZEN-CHANGE", () => {
    const f = fixture({ [LIB]: OLD });
    const sha = commitFiles(f.repo, LOCK_SUBJECT, { [LIB]: NEW });
    setRecord(f, sha, [{ path: LIB, sha256: sha256("other") }], [{ where: LIB, kind: "allow" }]);
    const out = f.run();
    expect(lines(out, "ALLOWED-REPLACEMENT")).toEqual([]);
    expect(lines(out, "FROZEN-CHANGE").length).toBe(1);
  });

  test("an allowed request but the change is in a non-lock commit is a FROZEN-CHANGE", () => {
    const f = fixture({ [LIB]: OLD });
    const sha = commitFiles(f.repo, "something else", { [LIB]: NEW });
    setRecord(f, sha, [{ path: LIB, sha256: sha256(NEW) }], [{ where: LIB, kind: "allow" }]);
    const out = f.run();
    expect(lines(out, "ALLOWED-REPLACEMENT")).toEqual([]);
    expect(lines(out, "FROZEN-CHANGE").length).toBe(1);
  });

  test("a later commit modifying the library file again is a FROZEN-CHANGE", () => {
    const f = fixture({ [LIB]: OLD });
    const sha = commitFiles(f.repo, LOCK_SUBJECT, { [LIB]: NEW });
    setRecord(f, sha, [{ path: LIB, sha256: sha256(NEW) }], [{ where: LIB, kind: "allow" }]);
    commitFiles(f.repo, "more work", { [LIB]: "export const greet = 3;\n" });
    const out = f.run();
    expect(lines(out, "ALLOWED-REPLACEMENT").length).toBe(1);
    const changes = lines(out, "FROZEN-CHANGE");
    expect(changes.length).toBe(1);
    expect(changes[0]).toContain(LIB);
    expect(out).not.toContain("OK no frozen/protected change");
  });
});

describe("m51-branch-checks.sh whitespace-only edits to existing tests (M51zt)", () => {
  const JOB6 = 'from kit.greet import greet\n\n\ndef test_greet_says_hello() -> None:\n    assert greet("Ken") == "Hello, Ken!"\n';
  const WS = "tests/test_greet.py";

  function wsCase(base: string, edited: string, prot: string[] = []) {
    const f = fixture({ [WS]: base });
    f.setProtected(prot);
    const sha = commitFiles(f.repo, "edit", { [WS]: edited });
    return { out: f.run(), sha };
  }
  function expectWs(base: string, edited: string) {
    const { out, sha } = wsCase(base, edited);
    expect(lines(out, "TEST-WHITESPACE")).toEqual([
      `TEST-WHITESPACE ${JOB} ${sha.slice(0, 7)} ${WS} (protected-test, status M, whitespace only)`,
    ]);
    expect(lines(out, "FROZEN-CHANGE")).toEqual([]);
    expect(lines(out, "TEST-ADD")).toEqual([]);
    expect(out).toContain(`OK no frozen/protected change ${JOB}`);
  }
  function expectFrozen(base: string, edited: string, prot: string[] = [], status = "M") {
    const { out, sha } = wsCase(base, edited, prot);
    expect(lines(out, "FROZEN-CHANGE")).toEqual([
      `FROZEN-CHANGE ${JOB} ${sha.slice(0, 7)} ${WS} (protected-test, status ${status})`,
    ]);
    expect(lines(out, "TEST-WHITESPACE")).toEqual([]);
    expect(lines(out, "TEST-ADD")).toEqual([]);
    expect(out).not.toContain("OK no frozen/protected change");
  }

  test("M51zt-AC1: job 06 case, dropping the final newline is TEST-WHITESPACE", () => {
    expectWs(JOB6, JOB6.slice(0, -1));
  });
  test("M51zt-AC1: adding a blank line is TEST-WHITESPACE", () => {
    expectWs(JOB6, JOB6.replace("\n\n\ndef", "\n\n\n\ndef"));
  });
  test("M51zt-AC1: removing a blank line is TEST-WHITESPACE", () => {
    expectWs(JOB6, JOB6.replace("\n\n\ndef", "\n\ndef"));
  });
  test("M51zt-AC1: adding trailing spaces and tabs is TEST-WHITESPACE", () => {
    expectWs(JOB6, JOB6.replace("-> None:\n", "-> None: \t\n"));
  });
  test("M51zt-AC1: removing trailing spaces is TEST-WHITESPACE", () => {
    expectWs(JOB6.replace("-> None:\n", "-> None:  \n"), JOB6);
  });
  test("M51zt-AC1: a CRLF rewrite is TEST-WHITESPACE", () => {
    expectWs(JOB6, JOB6.replace(/\n/g, "\r\n"));
  });

  test("M51zt-AC2: changed indentation is FROZEN-CHANGE", () => {
    expectFrozen(JOB6, JOB6.replace("    assert", "        assert"));
    expectFrozen(JOB6, JOB6.replace("    assert", "\tassert"));
  });
  test("M51zt-AC2: a changed assertion is FROZEN-CHANGE", () => {
    expectFrozen(JOB6, JOB6.replace("Hello, Ken!", "Hi, Ken!"));
  });
  test("M51zt-AC2: a changed comment is FROZEN-CHANGE", () => {
    const base = "# first comment\n" + JOB6;
    expectFrozen(base, base.replace("first", "second"));
  });
  test("M51zt-AC2: deleting a pre-existing test file is FROZEN-CHANGE status D", () => {
    const f = fixture({ [WS]: JOB6 });
    f.setProtected([]);
    git(f.repo, "rm", "-q", WS);
    git(f.repo, "commit", "-q", "-m", "rm");
    const out = f.run();
    expect(lines(out, "FROZEN-CHANGE").length).toBe(1);
    expect(lines(out, "FROZEN-CHANGE")[0]).toContain("status D");
    expect(lines(out, "TEST-WHITESPACE")).toEqual([]);
    expect(out).not.toContain("OK no frozen/protected change");
  });
  test("M51zt-AC2: a whitespace-only edit to a job-protected path is FROZEN-CHANGE", () => {
    expectFrozen(JOB6, JOB6.slice(0, -1), [WS]);
  });

  test("M51zt-AC3: a new test plus whitespace-only edits to an existing test is TEST-ADD", () => {
    for (const edit of [(s: string) => s.slice(0, -1), (s: string) => s.replace("-> None:\n", "-> None:  \n")]) {
      const f = fixture({ [WS]: JOB6 });
      f.setProtected([]);
      const sha = commitFiles(f.repo, "add", { [WS]: edit(JOB6) + "\n\ndef test_b() -> None:\n    assert 2 == 2\n" });
      const out = f.run();
      expect(lines(out, "TEST-ADD")).toEqual([
        `TEST-ADD ${JOB} ${sha.slice(0, 7)} ${WS} (protected-test, status M, new tests only)`,
      ]);
      expect(lines(out, "FROZEN-CHANGE")).toEqual([]);
      expect(lines(out, "TEST-WHITESPACE")).toEqual([]);
      expect(out).toContain(`OK no frozen/protected change ${JOB}`);
    }
  });
});
