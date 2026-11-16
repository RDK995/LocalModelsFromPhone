import { describe, it, expect, afterAll } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { layScreenKit, SCREEN_KIT_COMMIT_MESSAGE } from "./screenKitLay";
import { createFeatureBranch } from "./worktree";

const KIT = join(import.meta.dir, "..", "..", "fixtures", "greeting-kits", "typescript-screen");
const dirs: string[] = [];
afterAll(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

function git(cwd: string, ...args: string[]): string {
  const r = Bun.spawnSync(["git", "-c", "user.name=Owner", "-c", "user.email=owner@localhost", ...args], { cwd, stdout: "pipe", stderr: "pipe" });
  if (r.exitCode !== 0) throw new Error(`git ${args.join(" ")}: ${new TextDecoder().decode(r.stderr)}`);
  return new TextDecoder().decode(r.stdout);
}

function makeProject(files: Record<string, string>) {
  const d = mkdtempSync(join(tmpdir(), "screen-kit-lay-"));
  dirs.push(d);
  const folder = join(d, "proj");
  mkdirSync(folder);
  git(folder, "init", "-q", "-b", "main");
  for (const [p, c] of Object.entries(files)) {
    mkdirSync(join(folder, p, ".."), { recursive: true });
    writeFileSync(join(folder, p), c);
  }
  git(folder, "add", "-A");
  git(folder, "commit", "-q", "-m", "start");
  return folder;
}

const PROJECT_PKG = JSON.stringify(
  { name: "mine", version: "9.9.9", private: true, scripts: { test: "my-test", extra: "echo own" }, dependencies: { "own-dep": "1.0.0" } },
  null,
  2
) + "\n";
const PROJECT_TSCONFIG = JSON.stringify({ compilerOptions: { target: "ES2022", lib: ["ES2022"], strict: false, outDir: "out" } }, null, 2) + "\n";
const okInstall = async (dir: string) => {
  writeFileSync(join(dir, "bun.lock"), "fake lock\n");
  mkdirSync(join(dir, "node_modules"), { recursive: true });
  writeFileSync(join(dir, "node_modules", "x.js"), "x");
  return { ok: true as const };
};
const tip = (folder: string, branch: string) => git(folder, "rev-parse", `refs/heads/${branch}`).trim();
const show = (folder: string, branch: string, path: string) => git(folder, "show", `${branch}:${path}`);

async function setup(files: Record<string, string> = { "package.json": PROJECT_PKG, "tsconfig.json": PROJECT_TSCONFIG }) {
  const folder = makeProject(files);
  const { branch } = await createFeatureBranch(folder, "f1");
  return { folder, branch };
}

describe("layScreenKit (FR242 (2))", () => {
  it("M63zzzzzza-AC2: lays the kit as one server commit on the branch, merging package.json and tsconfig.json", async () => {
    const { folder, branch } = await setup();
    const before = tip(folder, branch);
    const r = await layScreenKit({ projectFolder: folder, branch, kitDir: KIT, install: okInstall });
    expect(r.result).toBe("set");
    if (r.result !== "set") return;
    expect(git(folder, "log", "-1", "--format=%s", branch).trim()).toBe(SCREEN_KIT_COMMIT_MESSAGE);
    expect(SCREEN_KIT_COMMIT_MESSAGE).toBe("Screen kit set up by the server");
    expect(git(folder, "rev-parse", `${branch}~1`).trim()).toBe(before);
    expect(tip(folder, branch)).toBe(r.commit);
    const changed = git(folder, "diff", "--name-only", before, branch).split("\n").filter(Boolean).sort();
    expect(changed).toEqual(r.files);
    for (const f of ["package.json", "tsconfig.json", "bun.lock", "bunfig.toml", "test/happydom.ts", "src/App.tsx"]) expect(changed).toContain(f);
    expect(changed.some((f) => f.includes("node_modules"))).toBe(false);

    const pkg = JSON.parse(show(folder, branch, "package.json"));
    expect(pkg.kenCodeKit).toBe("typescript-screen");
    expect(pkg.dependencies["left-pad"]).toBe("1.3.0");
    expect(pkg.dependencies["own-dep"]).toBe("1.0.0");
    expect(pkg.devDependencies.typescript).toBe("5.9.3");
    expect(pkg.scripts.extra).toBe("echo own");
    expect(pkg.scripts.test).toBe("my-test");
    expect(pkg.scripts.typecheck).toBe("tsc --noEmit");
    expect(pkg.version).toBe("9.9.9");
    expect(Object.keys(pkg).slice(0, 4)).toEqual(["name", "version", "private", "scripts"]);
    expect(show(folder, branch, "package.json").endsWith("}\n")).toBe(true);

    const ts = JSON.parse(show(folder, branch, "tsconfig.json"));
    expect(ts.compilerOptions.lib).toContain("DOM");
    expect(ts.compilerOptions.jsx).toBe("react-jsx");
    expect(ts.compilerOptions.strict).toBe(false);
    expect(ts.compilerOptions.outDir).toBe("out");
    expect(r.kept).toEqual([]);
  }, 60000);

  it("M63zzzzzza-AC2: creates package.json and tsconfig.json from the kit's when the project has none", async () => {
    const { folder, branch } = await setup({ "README.md": "hi\n" });
    const r = await layScreenKit({ projectFolder: folder, branch, kitDir: KIT, install: okInstall });
    expect(r.result).toBe("set");
    expect(JSON.parse(show(folder, branch, "package.json")).kenCodeKit).toBe("typescript-screen");
    expect(JSON.parse(show(folder, branch, "tsconfig.json")).compilerOptions.jsx).toBe("react-jsx");
  }, 60000);

  it("M63zzzzzza-AC2: the project folder's branch, HEAD, index and working tree are untouched", async () => {
    const { folder, branch } = await setup();
    writeFileSync(join(folder, "owner-notes.txt"), "uncommitted\n");
    const head = git(folder, "rev-parse", "HEAD").trim();
    const name = git(folder, "rev-parse", "--abbrev-ref", "HEAD").trim();
    const status = git(folder, "status", "--porcelain");
    await layScreenKit({ projectFolder: folder, branch, kitDir: KIT, install: okInstall });
    expect(git(folder, "rev-parse", "HEAD").trim()).toBe(head);
    expect(git(folder, "rev-parse", "--abbrev-ref", "HEAD").trim()).toBe(name);
    expect(git(folder, "status", "--porcelain")).toBe(status);
    expect(existsSync(join(folder, "src", "App.tsx"))).toBe(false);
    expect(git(folder, "worktree", "list").trim().split("\n").length).toBe(1);
  }, 60000);

  it("M63zzzzzza-AC3: a branch whose package.json has the marker is present: no install, no commit", async () => {
    const { folder, branch } = await setup({ "package.json": JSON.stringify({ name: "x", kenCodeKit: "typescript-screen" }) });
    const before = tip(folder, branch);
    let called = 0;
    const r = await layScreenKit({ projectFolder: folder, branch, kitDir: KIT, install: async () => { called++; return { ok: true }; } });
    expect(r).toEqual({ result: "present" });
    expect(called).toBe(0);
    expect(tip(folder, branch)).toBe(before);
  }, 60000);

  it("M63zzzzzza-AC3: a project's own different file is kept byte for byte and listed", async () => {
    const own = "export const App = () => 'mine';\n";
    const { folder, branch } = await setup({ "package.json": PROJECT_PKG, "src/App.tsx": own });
    const r = await layScreenKit({ projectFolder: folder, branch, kitDir: KIT, install: okInstall });
    expect(r.result).toBe("set");
    if (r.result !== "set") return;
    expect(r.kept).toContain("src/App.tsx");
    expect(show(folder, branch, "src/App.tsx")).toBe(own);
    expect(r.files).not.toContain("src/App.tsx");
  }, 60000);

  it("M63zzzzzza-AC3: a tsconfig with comments, or its own jsx, is kept and listed", async () => {
    const commented = '{\n  // mine\n  "compilerOptions": { "strict": true }\n}\n';
    const a = await setup({ "package.json": PROJECT_PKG, "tsconfig.json": commented });
    const ra = await layScreenKit({ projectFolder: a.folder, branch: a.branch, kitDir: KIT, install: okInstall });
    expect(ra.result === "set" && ra.kept).toContain("tsconfig.json");
    expect(show(a.folder, a.branch, "tsconfig.json")).toBe(commented);

    const b = await setup({ "package.json": PROJECT_PKG, "tsconfig.json": JSON.stringify({ compilerOptions: { jsx: "preserve", lib: ["dom"] } }) });
    const rb = await layScreenKit({ projectFolder: b.folder, branch: b.branch, kitDir: KIT, install: okInstall });
    expect(rb.result === "set" && rb.kept).toContain("tsconfig.json");
    const ts = JSON.parse(show(b.folder, b.branch, "tsconfig.json"));
    expect(ts.compilerOptions.jsx).toBe("preserve");
    expect(ts.compilerOptions.lib).toEqual(["dom"]);
  }, 60000);

  it("M63zzzzzza-AC3: a failed install returns a plain reason, commits nothing and leaves no worktree", async () => {
    const { folder, branch } = await setup();
    const before = tip(folder, branch);
    const r = await layScreenKit({ projectFolder: folder, branch, kitDir: KIT, install: async () => ({ ok: false, detail: "boom" }) });
    expect(r.result).toBe("failed");
    if (r.result !== "failed") return;
    expect(r.reason).toContain("bun install");
    expect(r.reason).toContain("boom");
    expect(tip(folder, branch)).toBe(before);
    expect(git(folder, "worktree", "list").trim().split("\n").length).toBe(1);
  }, 60000);

  it("M63zzzzzza-AC2: with the default installer (real bun install) bun.lock is in the commit", async () => {
    // the project has no made-up dependency, so the real install can resolve everything
    const { folder, branch } = await setup({ "package.json": JSON.stringify({ name: "mine", scripts: { test: "bun test" } }) + "\n" });
    const r = await layScreenKit({ projectFolder: folder, branch, kitDir: KIT });
    expect(r.result).toBe("set");
    if (r.result !== "set") return;
    expect(r.files).toContain("bun.lock");
    expect(r.files.some((f) => f.includes("node_modules"))).toBe(false);
  }, 180000);
});
