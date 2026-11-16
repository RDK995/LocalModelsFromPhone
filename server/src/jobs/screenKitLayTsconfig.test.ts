import { describe, it, expect, afterAll } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { layScreenKit } from "./screenKitLay";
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
  const d = mkdtempSync(join(tmpdir(), "screen-kit-tsconfig-"));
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

const PROJECT_PKG = JSON.stringify({ name: "mine", version: "9.9.9", private: true, scripts: { test: "my-test" } }, null, 2) + "\n";
const okInstall = async (dir: string) => {
  writeFileSync(join(dir, "bun.lock"), "fake lock\n");
  mkdirSync(join(dir, "node_modules"), { recursive: true });
  writeFileSync(join(dir, "node_modules", "x.js"), "x");
  return { ok: true as const };
};
const show = (folder: string, branch: string, path: string) => git(folder, "show", `${branch}:${path}`);

async function setupWithTsconfig(tsconfig: string) {
  const folder = makeProject({ "package.json": PROJECT_PKG, "tsconfig.json": tsconfig });
  const { branch } = await createFeatureBranch(folder, "f1");
  return { folder, branch };
}

const formatted = (value: unknown) => JSON.stringify(value, null, 2) + "\n";

describe("layScreenKit tsconfig merge outcome (FR242 (2), M63zzzzzza cycle 1 F1)", () => {
  it("M63zzzzzza-AC2: own jsx preserve + lib without DOM → DOM added, own jsx kept, reported as a partial merge rather than kept", async () => {
    const a = await setupWithTsconfig(formatted({ compilerOptions: { jsx: "preserve", lib: ["ES2022"] } }));
    const r = await layScreenKit({ projectFolder: a.folder, branch: a.branch, kitDir: KIT, install: okInstall });
    if (r.result !== "set") throw new Error(`expected set, got ${JSON.stringify(r)}`);
    const ts = JSON.parse(show(a.folder, a.branch, "tsconfig.json"));
    expect(ts.compilerOptions.lib).toEqual(["ES2022", "DOM"]);
    expect(ts.compilerOptions.jsx).toBe("preserve");
    expect(r.kept).not.toContain("tsconfig.json");
    expect(r.partial).toEqual([{ path: "tsconfig.json", note: 'DOM added to lib; your own jsx setting "preserve" was kept' }]);
  }, 60000);

  it("M63zzzzzza-AC3: own jsx preserve with DOM already in lib → truly kept, byte for byte, not reported as partial", async () => {
    const text = formatted({ compilerOptions: { jsx: "preserve", lib: ["DOM"] } });
    const b = await setupWithTsconfig(text);
    const r = await layScreenKit({ projectFolder: b.folder, branch: b.branch, kitDir: KIT, install: okInstall });
    if (r.result !== "set") throw new Error(`expected set, got ${JSON.stringify(r)}`);
    expect(r.kept).toContain("tsconfig.json");
    expect(r.partial).toEqual([]);
    expect(show(b.folder, b.branch, "tsconfig.json")).toBe(text);
  }, 60000);

  it("M63zzzzzza-AC2: no own jsx and lib without DOM → full merge, neither kept nor partial", async () => {
    const c = await setupWithTsconfig(formatted({ compilerOptions: { lib: ["ES2022"] } }));
    const r = await layScreenKit({ projectFolder: c.folder, branch: c.branch, kitDir: KIT, install: okInstall });
    if (r.result !== "set") throw new Error(`expected set, got ${JSON.stringify(r)}`);
    expect(r.kept).not.toContain("tsconfig.json");
    expect(r.partial).toEqual([]);
    const ts = JSON.parse(show(c.folder, c.branch, "tsconfig.json"));
    expect(ts.compilerOptions.lib).toEqual(["ES2022", "DOM"]);
    expect(ts.compilerOptions.jsx).toBe("react-jsx");
  }, 60000);
});
