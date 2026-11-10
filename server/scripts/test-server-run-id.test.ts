import { afterEach, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { resolveCheckpoint } from "./e2e-checkpoint";
import { moveAside } from "./test-server";

const SCRIPT = join(import.meta.dir, "test-server.ts");
const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

const NOW = new Date("2026-11-06T19:20:38.600Z");
const DATED = "2026-11-06T19-20-38-600Z-alpha";

function makeHome(): string {
  const home = mkdtempSync(join(tmpdir(), "run-id-home-"));
  dirs.push(home);
  for (const d of ["jobs", "features", "worktrees", "projects"]) mkdirSync(join(home, d));
  const entries = ["alpha", "beta"].map((name) => ({ name, folder: join(home, "projects", name), language: "ts", commands: {} }));
  writeFileSync(join(home, "projects.json"), JSON.stringify({ projects_root: join(home, "projects"), projects: entries }, null, 2) + "\n");
  for (const name of ["alpha", "beta"]) {
    mkdirSync(join(home, "projects", name));
    writeFileSync(join(home, "features", `f-${name}.json`), JSON.stringify({ id: `f-${name}`, project: name }));
    writeFileSync(join(home, "jobs", `j-${name}.json`), JSON.stringify({ id: `j-${name}`, project: name }));
  }
  return home;
}

function makeEvidence(featureId: string | undefined): string {
  const evidence = mkdtempSync(join(tmpdir(), "run-id-evidence-"));
  dirs.push(evidence);
  mkdirSync(join(evidence, "run-7"));
  if (featureId !== undefined) writeFileSync(join(evidence, "run-7", "feature.json"), JSON.stringify({ id: featureId, title: "t" }));
  return evidence;
}

/** A snapshot folder under <home>/moved-aside/<name>/, with optional run.json and feature files. */
function makeSnapshot(home: string, name: string, opts: { runId?: string; features?: string[] } = {}): string {
  const folder = join(home, "moved-aside", name);
  mkdirSync(join(folder, "features"), { recursive: true });
  if (opts.runId !== undefined) {
    writeFileSync(
      join(folder, "run.json"),
      JSON.stringify({ run_id: opts.runId, feature_ids: [], job_ids: [], moved_at: NOW.toISOString() }, null, 2) + "\n",
    );
  }
  for (const id of opts.features ?? []) writeFileSync(join(folder, "features", `${id}.json`), JSON.stringify({ id }));
  return folder;
}

describe("move-aside run.json", () => {
  test("FR198: with runId, writes run.json naming the moved feature and job ids, moved_at from now, and reports its path", () => {
    const home = makeHome();
    const r = moveAside({ home, project: "alpha", now: NOW, runId: "run-1" });
    expect(r.status).toBe("moved");
    if (r.status !== "moved") return;
    const runJson = join(home, "moved-aside", DATED, "run.json");
    expect(r.runJson).toBe(runJson);
    const text = readFileSync(runJson, "utf8");
    expect(text).toBe(
      JSON.stringify({ run_id: "run-1", feature_ids: ["f-alpha"], job_ids: ["j-alpha"], moved_at: NOW.toISOString() }, null, 2) + "\n",
    );
  });

  test("FR198: without runId, no run.json is written and the result has no runJson field", () => {
    const home = makeHome();
    const r = moveAside({ home, project: "alpha", now: NOW });
    expect(r.status).toBe("moved");
    if (r.status !== "moved") return;
    expect(r).not.toHaveProperty("runJson");
    expect(existsSync(join(home, "moved-aside", DATED, "run.json"))).toBe(false);
    expect(r.moved).toEqual({ projectEntry: true, projectFolder: true, features: ["f-alpha"], jobs: ["j-alpha"], worktrees: [], stepLibrary: false });
  });

  test("FR198: a runId containing a slash, a backslash or .. is refused and changes nothing", () => {
    const home = makeHome();
    const before = readFileSync(join(home, "projects.json"));
    for (const runId of ["../x", "a/b", "a\\b", "..", "x..y"]) {
      const r = moveAside({ home, project: "alpha", now: NOW, runId });
      expect(r.status).toBe("refused");
    }
    expect(readFileSync(join(home, "projects.json")).equals(before)).toBe(true);
    expect(existsSync(join(home, "moved-aside"))).toBe(false);
    expect(existsSync(join(home, "features", "f-alpha.json"))).toBe(true);
  });

  test("FR198: the command line takes --run-id, prints the run.json suffix, and writes run.json", () => {
    const home = makeHome();
    const cli = Bun.spawnSync(["bun", "run", SCRIPT, "move-aside", "--project", "alpha", "--run-id", "run-cli", "--home", home], {
      stdout: "pipe",
      stderr: "pipe",
    });
    expect(cli.exitCode).toBe(0);
    expect(cli.stdout.toString()).toMatch(/^moved: .*\(entry, folder, 1 features, 1 jobs, 0 worktrees\); run\.json run-cli\n$/);
    const runJson = JSON.parse(readFileSync(join(home, "moved-aside", readdirMoved(home), "run.json"), "utf8"));
    expect(runJson.run_id).toBe("run-cli");
  });
});

function readdirMoved(home: string): string {
  const names = readdirSync(join(home, "moved-aside"));
  expect(names.length).toBe(1);
  return names[0];
}

describe("resolveCheckpoint", () => {
  test("FR198: finds the one snapshot whose run.json names the run, by run_json", () => {
    const home = makeHome();
    const evidence = makeEvidence(undefined);
    const other = makeSnapshot(home, "2026-11-01T00-00-00-000Z-alpha", { runId: "run-other" });
    const wanted = makeSnapshot(home, "2026-11-02T00-00-00-000Z-alpha", { runId: "run-7", features: ["f-alpha"] });
    const r = resolveCheckpoint({ runId: "run-7", home, evidenceRoot: evidence });
    expect(r.status).toBe("found");
    if (r.status !== "found") return;
    expect(r.folder).toBe(wanted);
    expect(r.by).toBe("run_json");
    expect(r.runJson).toEqual({ run_id: "run-7", feature_ids: [], job_ids: [], moved_at: NOW.toISOString() });
    expect(r.folder).not.toBe(other);
  });

  test("FR198: two snapshots with the same run_id give none, naming the count as ambiguous", () => {
    const home = makeHome();
    makeSnapshot(home, "2026-11-01T00-00-00-000Z-alpha", { runId: "run-7" });
    makeSnapshot(home, "2026-11-02T00-00-00-000Z-alpha", { runId: "run-7" });
    const r = resolveCheckpoint({ runId: "run-7", home, evidenceRoot: makeEvidence("f-alpha") });
    expect(r.status).toBe("none");
    if (r.status === "none") {
      expect(r.reason).toContain("2");
      expect(r.reason).toContain("ambiguous");
    }
  });

  test("FR198: no run.json, exactly one snapshot holding the evidence feature id, is found by feature_id", () => {
    const home = makeHome();
    const folder = makeSnapshot(home, "2026-11-03T00-00-00-000Z-alpha", { features: ["f-alpha", "f-beta"] });
    makeSnapshot(home, "2026-11-04T00-00-00-000Z-alpha", { features: ["f-beta"] });
    const r = resolveCheckpoint({ runId: "run-7", home, evidenceRoot: makeEvidence("f-alpha") });
    expect(r).toEqual({ status: "found", folder, by: "feature_id" });
  });

  test("FR198: no run.json and two snapshots holding the feature id gives none", () => {
    const home = makeHome();
    makeSnapshot(home, "2026-11-03T00-00-00-000Z-alpha", { features: ["f-alpha"] });
    makeSnapshot(home, "2026-11-04T00-00-00-000Z-alpha", { features: ["f-alpha"] });
    const r = resolveCheckpoint({ runId: "run-7", home, evidenceRoot: makeEvidence("f-alpha") });
    expect(r.status).toBe("none");
  });

  test("FR198: no run.json match and no feature match gives none", () => {
    const home = makeHome();
    makeSnapshot(home, "2026-11-03T00-00-00-000Z-alpha", { features: ["f-beta"] });
    const r = resolveCheckpoint({ runId: "run-7", home, evidenceRoot: makeEvidence("f-alpha") });
    expect(r.status).toBe("none");
    if (r.status === "none") expect(r.reason.length).toBeGreaterThan(0);
  });

  test("FR198: missing evidence feature.json gives none", () => {
    const home = makeHome();
    makeSnapshot(home, "2026-11-03T00-00-00-000Z-alpha", { features: ["f-alpha"] });
    const r = resolveCheckpoint({ runId: "run-7", home, evidenceRoot: makeEvidence(undefined) });
    expect(r.status).toBe("none");
  });

  test("FR198: a snapshot whose folder-name timestamp fits the run but has no matching run.json or feature is not chosen", () => {
    const home = makeHome();
    // Folder name stamped at the moment the evidence was made; its files say nothing about run-7 or f-alpha.
    makeSnapshot(home, "2026-11-10T10-31-13-818Z-alpha", { features: ["f-beta"] });
    makeSnapshot(home, "2026-11-10T10-31-13-900Z-alpha", { runId: "run-other", features: ["f-alpha"] });
    const r = resolveCheckpoint({ runId: "run-7", home, evidenceRoot: makeEvidence("f-alpha") });
    expect(r.status).toBe("none");
  });

  test("FR198: a snapshot with a different run's run.json is not eligible for the feature_id match", () => {
    const home = makeHome();
    const decoy = makeSnapshot(home, "2026-11-10T10-31-13-818Z-alpha", { runId: "run-other", features: ["f-alpha"] });
    const real = makeSnapshot(home, "2026-11-01T00-00-00-000Z-alpha", { features: ["f-alpha"] });
    const r = resolveCheckpoint({ runId: "run-7", home, evidenceRoot: makeEvidence("f-alpha") });
    expect(r).toEqual({ status: "found", folder: real, by: "feature_id" });
    expect(r.status === "found" && r.folder).not.toBe(decoy);
  });

  test("FR198: a home with no moved-aside folder gives none", () => {
    const home = makeHome();
    const r = resolveCheckpoint({ runId: "run-7", home, evidenceRoot: makeEvidence("f-alpha") });
    expect(r.status).toBe("none");
  });
});
