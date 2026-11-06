import { afterEach, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { moveAside } from "./test-server";

const SCRIPT = join(import.meta.dir, "test-server.ts");
const homes: string[] = [];
afterEach(() => {
  for (const h of homes.splice(0)) rmSync(h, { recursive: true, force: true });
});

const NOW = new Date("2026-11-06T19:20:38.600Z");

function listing(dir: string): string[] {
  const out: string[] = [];
  const walk = (d: string) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name);
      out.push(p.slice(dir.length));
      if (e.isDirectory()) walk(p);
    }
  };
  walk(dir);
  return out.sort();
}

function makeHome(): string {
  const home = mkdtempSync(join(tmpdir(), "move-aside-"));
  homes.push(home);
  for (const d of ["jobs", "features", "worktrees", "projects"]) mkdirSync(join(home, d));
  const entries = ["alpha", "beta"].map((name) => ({ name, folder: join(home, "projects", name), language: "ts", commands: {} }));
  writeFileSync(
    join(home, "projects.json"),
    JSON.stringify({ projects_root: join(home, "projects"), projects: entries, extra: { kept: true } }, null, 2) + "\n",
  );
  for (const name of ["alpha", "beta"]) {
    mkdirSync(join(home, "projects", name));
    writeFileSync(join(home, "projects", name, "README.md"), `readme ${name}`);
    writeFileSync(join(home, "features", `f-${name}.json`), JSON.stringify({ id: `f-${name}`, project: name }));
    writeFileSync(join(home, "jobs", `j-${name}.json`), JSON.stringify({ id: `j-${name}`, project: name }));
    mkdirSync(join(home, "worktrees", `j-${name}`));
    writeFileSync(join(home, "worktrees", `j-${name}`, "file.txt"), `wt ${name}`);
  }
  return home;
}

function writeStepLibrary(home: string, project: string, body: string): void {
  mkdirSync(join(home, "jobs", "step-library"), { recursive: true });
  writeFileSync(join(home, "jobs", "step-library", `${project}.json`), body);
}

describe("move-aside", () => {
  test("M63zp-AC3: moves one project's leftovers to a dated folder and leaves the other project alone", () => {
    const home = makeHome();
    const r = moveAside({ home, project: "alpha", now: NOW });
    expect(r.status).toBe("moved");
    if (r.status !== "moved") return;
    const dated = join(home, "moved-aside", "2026-11-06T19-20-38-600Z-alpha");
    expect(r.folder).toBe(dated);
    expect(r.moved).toEqual({ projectEntry: true, projectFolder: true, features: ["f-alpha"], jobs: ["j-alpha"], worktrees: ["j-alpha"], stepLibrary: false });
    expect(JSON.parse(readFileSync(join(dated, "projects.json-entry.json"), "utf8")).name).toBe("alpha");
    expect(readFileSync(join(dated, "projects", "alpha", "README.md"), "utf8")).toBe("readme alpha");
    expect(readFileSync(join(dated, "features", "f-alpha.json"), "utf8")).toContain("f-alpha");
    expect(readFileSync(join(dated, "jobs", "j-alpha.json"), "utf8")).toContain("j-alpha");
    expect(readFileSync(join(dated, "worktrees", "j-alpha", "file.txt"), "utf8")).toBe("wt alpha");
    // gone from the home
    expect(listing(join(home, "projects"))).toEqual(["/beta", "/beta/README.md"]);
    expect(listing(join(home, "features"))).toEqual(["/f-beta.json"]);
    expect(listing(join(home, "jobs"))).toEqual(["/j-beta.json"]);
    expect(listing(join(home, "worktrees"))).toEqual(["/j-beta", "/j-beta/file.txt"]);
    // the other project is untouched
    const file = readFileSync(join(home, "projects.json"), "utf8");
    expect(file.endsWith("\n")).toBe(true);
    const parsed = JSON.parse(file);
    expect(parsed.projects_root).toBe(join(home, "projects"));
    expect(parsed.projects.map((p: { name: string }) => p.name)).toEqual(["beta"]);
    expect(readFileSync(join(home, "worktrees", "j-beta", "file.txt"), "utf8")).toBe("wt beta");
  });

  test("M63zp-AC3: keeps the other entry and every other top-level field exactly, in order, and the other project's files byte for byte", () => {
    const home = makeHome();
    const original = JSON.parse(readFileSync(join(home, "projects.json"), "utf8"));
    const otherFiles = ["features/f-beta.json", "jobs/j-beta.json", "worktrees/j-beta/file.txt", "projects/beta/README.md"];
    const bytesBefore = otherFiles.map((f) => readFileSync(join(home, f)));
    const r = moveAside({ home, project: "alpha", now: NOW });
    expect(r.status).toBe("moved");
    const expected = { projects_root: original.projects_root, projects: [original.projects[1]], extra: original.extra };
    expect(readFileSync(join(home, "projects.json"), "utf8")).toBe(JSON.stringify(expected, null, 2) + "\n");
    expect(Object.keys(JSON.parse(readFileSync(join(home, "projects.json"), "utf8")))).toEqual(["projects_root", "projects", "extra"]);
    const dated = join(home, "moved-aside", "2026-11-06T19-20-38-600Z-alpha");
    expect(JSON.parse(readFileSync(join(dated, "projects.json-entry.json"), "utf8"))).toEqual(original.projects[0]);
    otherFiles.forEach((f, i) => expect(readFileSync(join(home, f)).equals(bytesBefore[i])).toBe(true));
  });

  test("M63zp-AC3: refuses and changes nothing when the home fails the isolation guard", () => {
    const home = makeHome();
    const before = readFileSync(join(home, "projects.json"));
    const listBefore = listing(home);
    const r = moveAside({ home, realHome: home, project: "alpha", now: NOW });
    expect(r.status).toBe("refused");
    if (r.status === "refused") expect(r.reason).toContain("real folder");
    expect(readFileSync(join(home, "projects.json")).equals(before)).toBe(true);
    expect(listing(home)).toEqual(listBefore);
  });

  test("M63zp-AC3: treats a pid it may not signal (EPERM, e.g. pid 1) as live and refuses", () => {
    const home = makeHome();
    writeFileSync(join(home, "server.pid"), "1\n");
    const listBefore = listing(home);
    expect(moveAside({ home, project: "alpha", now: NOW }).status).toBe("refused");
    expect(listing(home)).toEqual(listBefore);
  });

  test("M63zp-AC3: leaves an entry folder outside the home where it is and says so", () => {
    const home = makeHome();
    const outside = mkdtempSync(join(tmpdir(), "move-aside-outside-"));
    homes.push(outside);
    writeFileSync(join(outside, "keep.txt"), "outside");
    const file = JSON.parse(readFileSync(join(home, "projects.json"), "utf8"));
    file.projects[0].folder = outside;
    writeFileSync(join(home, "projects.json"), JSON.stringify(file, null, 2) + "\n");
    rmSync(join(home, "projects", "alpha"), { recursive: true });
    const r = moveAside({ home, project: "alpha", now: NOW });
    expect(r.status).toBe("moved");
    if (r.status !== "moved") return;
    expect(r.moved.projectEntry).toBe(true);
    expect(r.moved.projectFolder).toBe(false);
    expect(r.note).toContain(outside);
    expect(readFileSync(join(outside, "keep.txt"), "utf8")).toBe("outside");
    expect(listing(r.folder)).not.toContain("/projects");

    // the command line says so too
    const home2 = makeHome();
    const file2 = JSON.parse(readFileSync(join(home2, "projects.json"), "utf8"));
    file2.projects[0].folder = outside;
    writeFileSync(join(home2, "projects.json"), JSON.stringify(file2, null, 2) + "\n");
    const cli = Bun.spawnSync(["bun", "run", SCRIPT, "move-aside", "--project", "alpha", "--home", home2], { stdout: "pipe", stderr: "pipe" });
    expect(cli.exitCode).toBe(0);
    expect(cli.stdout.toString()).toMatch(/^moved: .*\(entry, folder, 1 features, 1 jobs, 1 worktrees\); entry folder .* left where it is\n$/);
    expect(cli.stdout.toString()).toContain(outside);
    expect(readFileSync(join(outside, "keep.txt"), "utf8")).toBe("outside");
  });

  test("M63zp-AC3: leaves an unparseable feature file in place", () => {
    const home = makeHome();
    writeFileSync(join(home, "features", "broken.json"), "{ nope");
    const r = moveAside({ home, project: "alpha", now: NOW });
    expect(r.status).toBe("moved");
    expect(listing(join(home, "features"))).toEqual(["/broken.json", "/f-beta.json"]);
    expect(readFileSync(join(home, "features", "broken.json"), "utf8")).toBe("{ nope");
  });

  test("M63zp-AC3: refuses and changes nothing while server.pid names a live process", () => {
    const home = makeHome();
    writeFileSync(join(home, "server.pid"), `${process.pid}\n`);
    const before = readFileSync(join(home, "projects.json"));
    const listBefore = listing(home);
    const r = moveAside({ home, project: "alpha", now: NOW });
    expect(r.status).toBe("refused");
    expect(readFileSync(join(home, "projects.json")).equals(before)).toBe(true);
    expect(listing(home)).toEqual(listBefore);
  });

  test("M63zp-AC3: nothing_to_move for an unknown project", () => {
    const home = makeHome();
    const listBefore = listing(home);
    const r = moveAside({ home, project: "gamma", now: NOW });
    expect(r.status).toBe("nothing_to_move");
    expect(listing(home)).toEqual(listBefore);
  });

  test("M63zp-AC3: refuses a bad project name", () => {
    const home = makeHome();
    const listBefore = listing(home);
    for (const project of ["../x", "", "a/b", "a\\b", ".."]) {
      expect(moveAside({ home, project, now: NOW }).status).toBe("refused");
    }
    expect(listing(home)).toEqual(listBefore);
  });

  test("M63zp-AC3: refuses when the dated folder already exists", () => {
    const home = makeHome();
    mkdirSync(join(home, "moved-aside", "2026-11-06T19-20-38-600Z-alpha"), { recursive: true });
    expect(moveAside({ home, project: "alpha", now: NOW }).status).toBe("refused");
    expect(listing(join(home, "features"))).toContain("/f-alpha.json");
  });

  test("M63zp-AC3: leaves an unparseable job file in place", () => {
    const home = makeHome();
    writeFileSync(join(home, "jobs", "broken.json"), "{ nope");
    const r = moveAside({ home, project: "alpha", now: NOW });
    expect(r.status).toBe("moved");
    expect(listing(join(home, "jobs"))).toEqual(["/broken.json", "/j-beta.json"]);
  });

  test("M63zp-AC3: the command line prints moved: and exits 0, then refused: and exits 1 while the pid is live", () => {
    const home = makeHome();
    const run = () => Bun.spawnSync(["bun", "run", SCRIPT, "move-aside", "--project", "alpha", "--home", home], { stdout: "pipe", stderr: "pipe" });
    writeFileSync(join(home, "server.pid"), `${process.pid}\n`);
    const refused = run();
    expect(refused.exitCode).toBe(1);
    expect(refused.stdout.toString()).toMatch(/^refused: /);
    rmSync(join(home, "server.pid"));
    const moved = run();
    expect(moved.exitCode).toBe(0);
    expect(moved.stdout.toString()).toMatch(/^moved: .*\(entry, folder, 1 features, 1 jobs, 1 worktrees\)\n$/);
  });

  test("M63zp-AC3: moves the project's step library with its contents intact and leaves the other project's byte-identical", () => {
    const home = makeHome();
    writeStepLibrary(home, "alpha", '[{"id":"s-alpha"}]\n');
    writeStepLibrary(home, "beta", '[{"id":"s-beta"}]\n');
    const betaBefore = readFileSync(join(home, "jobs", "step-library", "beta.json"));
    const r = moveAside({ home, project: "alpha", now: NOW });
    expect(r.status).toBe("moved");
    if (r.status !== "moved") return;
    expect(r.moved.stepLibrary).toBe(true);
    expect(r.moved.jobs).toEqual(["j-alpha"]);
    const dated = join(home, "moved-aside", "2026-11-06T19-20-38-600Z-alpha");
    expect(readFileSync(join(dated, "step-library", "alpha.json"), "utf8")).toBe('[{"id":"s-alpha"}]\n');
    expect(listing(join(home, "jobs", "step-library"))).toEqual(["/beta.json"]);
    expect(readFileSync(join(home, "jobs", "step-library", "beta.json")).equals(betaBefore)).toBe(true);
  });

  test("M63zp-AC3: stepLibrary is false when the project has no step library", () => {
    const home = makeHome();
    writeStepLibrary(home, "beta", '[{"id":"s-beta"}]\n');
    const r = moveAside({ home, project: "alpha", now: NOW });
    expect(r.status).toBe("moved");
    if (r.status !== "moved") return;
    expect(r.moved.stepLibrary).toBe(false);
    expect(readFileSync(join(home, "jobs", "step-library", "beta.json"), "utf8")).toBe('[{"id":"s-beta"}]\n');
  });

  test("M63zp-AC3: a project whose only leftover is its step library is moved, not nothing_to_move", () => {
    const home = makeHome();
    writeStepLibrary(home, "gamma", '[{"id":"s-gamma"}]\n');
    const r = moveAside({ home, project: "gamma", now: NOW });
    expect(r.status).toBe("moved");
    if (r.status !== "moved") return;
    expect(r.moved).toEqual({ projectEntry: false, projectFolder: false, features: [], jobs: [], worktrees: [], stepLibrary: true });
    expect(readFileSync(join(r.folder, "step-library", "gamma.json"), "utf8")).toBe('[{"id":"s-gamma"}]\n');
    expect(existsSync(join(home, "jobs", "step-library", "gamma.json"))).toBe(false);
  });

  test("M63zp-AC3: leaves the step library unchanged when a live pid makes move-aside refuse", () => {
    const home = makeHome();
    writeStepLibrary(home, "alpha", '[{"id":"s-alpha"}]\n');
    writeFileSync(join(home, "server.pid"), `${process.pid}\n`);
    const listBefore = listing(home);
    const bytesBefore = readFileSync(join(home, "jobs", "step-library", "alpha.json"));
    expect(moveAside({ home, project: "alpha", now: NOW }).status).toBe("refused");
    expect(readFileSync(join(home, "jobs", "step-library", "alpha.json")).equals(bytesBefore)).toBe(true);
    expect(listing(home)).toEqual(listBefore);
  });

  test("M63zp-AC3: the command line says step library when one was moved", () => {
    const home = makeHome();
    writeStepLibrary(home, "alpha", '[{"id":"s-alpha"}]\n');
    const cli = Bun.spawnSync(["bun", "run", SCRIPT, "move-aside", "--project", "alpha", "--home", home], { stdout: "pipe", stderr: "pipe" });
    expect(cli.exitCode).toBe(0);
    expect(cli.stdout.toString()).toMatch(/^moved: .*\(entry, folder, 1 features, 1 jobs, 1 worktrees, step library\)\n$/);
  });
});
