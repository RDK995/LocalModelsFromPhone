import { describe, it, expect, afterAll } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { layScreenKit } from "./screenKitLay";
import { createFeatureBranch } from "./worktree";

// The real kit, not the fixture: this test proves the kit itself carries the Testing Library cleanup preload.
const KIT = join(import.meta.dir, "..", "..", "..", "kits", "typescript-screen");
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
  const d = mkdtempSync(join(tmpdir(), "screen-kit-rtl-"));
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
const show = (folder: string, branch: string, path: string) => git(folder, "show", `${branch}:${path}`);

async function setup(files: Record<string, string> = { "package.json": PROJECT_PKG, "tsconfig.json": PROJECT_TSCONFIG }) {
  const folder = makeProject(files);
  const { branch } = await createFeatureBranch(folder, "f1");
  return { folder, branch };
}

const RTL_CLEANUP = `import { afterEach } from "bun:test";
import { cleanup } from "@testing-library/react";

afterEach(() => {
  cleanup();
});
`;

describe("layScreenKit RTL cleanup preload (FR250 (2) and (4))", () => {
  it("M63zzzzzzm-AC3: laying the real kit on a fresh project lays test/rtl-cleanup.ts and the preload in bunfig.toml", async () => {
    const { folder, branch } = await setup();
    const before = git(folder, "rev-parse", `refs/heads/${branch}`).trim();
    const r = await layScreenKit({ projectFolder: folder, branch, kitDir: KIT, install: okInstall });
    expect(r.result).toBe("set");
    if (r.result !== "set") return;
    expect(git(folder, "rev-parse", `${branch}~1`).trim()).toBe(before);

    const changed = git(folder, "diff", "--name-only", before, branch).split("\n").filter(Boolean);
    expect(changed).toContain("test/rtl-cleanup.ts");
    expect(changed).toContain("bunfig.toml");

    expect(show(folder, branch, "test/rtl-cleanup.ts")).toBe(RTL_CLEANUP);
    expect(show(folder, branch, "bunfig.toml")).toContain(`preload = ["./test/happydom.ts", "./test/rtl-cleanup.ts"]`);
  }, 60000);
});
