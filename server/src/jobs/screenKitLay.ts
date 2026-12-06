/**
 * Screen kit lay-on (FR242 (2), component C16). Puts the React screen kit layer (kits/typescript-screen/) onto a
 * feature branch as one server commit, on a temporary worktree of the branch, so the project folder's own
 * checkout, index and working tree are never touched (FR104). The project's own files win: package.json and
 * tsconfig.json are merged, any other differing file is kept as it is and reported.
 */

import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { dirname, join, relative } from "path";
import { kitsDir } from "./createProject";
import { git } from "./taskGuards";

export type ScreenKitResult =
  | { result: "present" }
  | { result: "set"; commit: string; files: string[]; kept: string[]; partial: { path: string; note: string }[] }
  | { result: "failed"; reason: string; kept: string[] };

export const SCREEN_KIT_COMMIT_MESSAGE = "Screen kit set up by the server";
export const SCREEN_KIT_MARKER = "typescript-screen";
const INSTALL_TIMEOUT_MS = 600_000;
const IDENTITY = ["-c", "user.name=Ken Code", "-c", "user.email=ken-code@localhost"];

type Install = (dir: string) => Promise<{ ok: true } | { ok: false; detail: string }>;
type Obj = Record<string, unknown>;
const isObject = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);

const defaultInstall: Install = async (dir) => {
  try {
    const proc = Bun.spawn(["bun", "install"], { cwd: dir, stdout: "pipe", stderr: "pipe", stdin: "ignore", timeout: INSTALL_TIMEOUT_MS });
    const [out, err, code] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text(), proc.exited]);
    if (code === 0) return { ok: true };
    return { ok: false, detail: `exit ${code}: ${(err || out).trim().split("\n").slice(-5).join(" ")}` };
  } catch (error) {
    return { ok: false, detail: error instanceof Error ? error.message : String(error) };
  }
};

function listFiles(root: string, dir = root): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === ".git") continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...listFiles(root, full));
    else out.push(relative(root, full).split("\\").join("/"));
  }
  return out.sort();
}

const writeJson = (path: string, value: unknown) => writeFileSync(path, JSON.stringify(value, null, 2) + "\n");

function readMarker(dir: string): unknown {
  try {
    return (JSON.parse(readFileSync(join(dir, "package.json"), "utf-8")) as Obj).kenCodeKit;
  } catch {
    return undefined;
  }
}

/** FR242 (3): true when the tree's package.json carries the screen kit marker, i.e. the kit really is set up there. Never throws. */
export function hasScreenKit(dir: string): boolean {
  return readMarker(dir) === SCREEN_KIT_MARKER;
}

/**
 * FR242 (3): the names of the kit's packages: every key of "dependencies" and "devDependencies" in the kit's package.json, plus
 * "happy-dom" (installed under @happy-dom/global-registrator). Never throws: when the kit's file cannot be read the set is just the
 * names every screen kit has (the fixed list below), so the answer never depends on a readable file.
 */
const KIT_BASE_PACKAGES = ["react", "react-dom", "@testing-library/react", "happy-dom", "@happy-dom/global-registrator"];
export function screenKitPackages(): ReadonlySet<string> {
  const names = new Set<string>(KIT_BASE_PACKAGES);
  try {
    const pkg = JSON.parse(readFileSync(join(kitsDir(), "typescript-screen", "package.json"), "utf-8")) as Obj;
    for (const section of ["dependencies", "devDependencies"]) {
      const listed = pkg[section];
      if (isObject(listed)) for (const name of Object.keys(listed)) names.add(name);
    }
  } catch {}
  return names;
}

export const isScreenKitPackage = (name: string): boolean => screenKitPackages().has(name);

/** FR242 (3): the kit's own listed version of a package, or null when the kit does not list it. Never throws. */
export function screenKitPackageVersion(name: string): string | null {
  try {
    const pkg = JSON.parse(readFileSync(join(kitsDir(), "typescript-screen", "package.json"), "utf-8")) as Obj;
    for (const section of ["dependencies", "devDependencies"]) {
      const listed = pkg[section];
      if (isObject(listed) && typeof listed[name] === "string") return listed[name] as string;
    }
  } catch {}
  return null;
}

/** FR242 (3): the one fixed line job plans and task context carry when the screen kit is set up. */
export const SCREEN_KIT_CONTEXT_LINE =
  'The screen kit is set up in this project: src/App.tsx (with src/App.test.tsx), test/happydom.ts loaded by bunfig.toml as the test preload, and tsconfig.json with "DOM" in lib and jsx "react-jsx"; the libraries react, react-dom, @testing-library/react and happy-dom are installed.';

/** Merges the kit's package.json into the project's. Returns false when the project's file is not a plain JSON object (then it is kept). */
function mergePackageJson(dir: string, kitPkg: Obj): boolean {
  const path = join(dir, "package.json");
  let pkg: Obj = {};
  if (existsSync(path)) {
    try {
      const parsed: unknown = JSON.parse(readFileSync(path, "utf-8"));
      if (!isObject(parsed)) return false;
      pkg = parsed;
    } catch {
      return false;
    }
  } else {
    pkg = { ...kitPkg };
  }
  for (const section of ["dependencies", "devDependencies", "scripts"]) {
    const kitSection = kitPkg[section];
    if (!isObject(kitSection)) continue;
    const own = isObject(pkg[section]) ? (pkg[section] as Obj) : {};
    // keep the project's key order: its own entries first, then the added ones
    pkg[section] = { ...own, ...Object.fromEntries(Object.entries(kitSection).filter(([k]) => !(k in own))) };
  }
  pkg.kenCodeKit = SCREEN_KIT_MARKER;
  writeJson(path, pkg);
  return true;
}

/**
 * Adds DOM to lib and react-jsx to jsx. `kept` is true when the file had to be kept as it is (not plain JSON, or its own
 * lib/jsx differs). `partial` is set when DOM was added to lib but the project's own jsx differs, so the file was merged
 * and only its jsx was kept: `note` says so for the feature event.
 */
function mergeTsconfig(dir: string, kitText: string): { kept: boolean; partial?: string } {
  const path = join(dir, "tsconfig.json");
  if (!existsSync(path)) {
    writeFileSync(path, kitText);
    return { kept: false };
  }
  const kit = JSON.parse(kitText) as { compilerOptions?: Obj };
  const kitOptions = kit.compilerOptions ?? {};
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(path, "utf-8"));
  } catch {
    return { kept: true };
  }
  if (!isObject(parsed) || (parsed.compilerOptions !== undefined && !isObject(parsed.compilerOptions))) return { kept: true };
  const options: Obj = isObject(parsed.compilerOptions) ? parsed.compilerOptions : {};
  let kept = false;
  let domAdded = false;
  const lib = options.lib;
  if (lib === undefined) {
    options.lib = kitOptions.lib ?? ["ES2022", "DOM"];
    domAdded = Array.isArray(options.lib) && options.lib.some((e) => typeof e === "string" && e.toLowerCase() === "dom");
  } else if (Array.isArray(lib) && lib.every((e) => typeof e === "string")) {
    if (!lib.some((e) => (e as string).toLowerCase() === "dom")) {
      lib.push("DOM");
      domAdded = true;
    }
  } else {
    kept = true;
  }
  if (options.jsx === undefined) options.jsx = "react-jsx";
  else if (options.jsx !== "react-jsx") kept = true;
  parsed.compilerOptions = options;
  const before = readFileSync(path, "utf-8");
  const text = JSON.stringify(parsed, null, 2) + "\n";
  if (text !== before) writeFileSync(path, text);
  if (kept && domAdded) return { kept: false, partial: `DOM added to lib; your own jsx setting ${JSON.stringify(options.jsx)} was kept` };
  return { kept };
}

export async function layScreenKit(opts: { projectFolder: string; branch: string; kitDir?: string; install?: Install }): Promise<ScreenKitResult> {
  const { projectFolder, branch } = opts;
  const kitDir = opts.kitDir ?? join(kitsDir(), "typescript-screen");
  const install = opts.install ?? defaultInstall;
  const ref = `refs/heads/${branch}`;
  const kept: string[] = [];
  const fail = (reason: string): ScreenKitResult => ({ result: "failed", reason, kept });

  const holder = mkdtempSync(join(tmpdir(), "screen-kit-"));
  const dir = join(holder, "checkout");
  try {
    const oldTip = await git(projectFolder, ["rev-parse", "--verify", ref]);
    if (oldTip.code !== 0) return fail(`Setting up the screen kit failed: the branch ${branch} can no longer be found`);
    const old = oldTip.out.trim();
    const add = await git(projectFolder, ["worktree", "add", "--detach", dir, old]);
    if (add.code !== 0) return fail(`Setting up the screen kit failed at git worktree add: ${add.err.trim()}`);
    try {
      if (readMarker(dir) === SCREEN_KIT_MARKER) return { result: "present" };

      const written: string[] = [];
      const partial: { path: string; note: string }[] = [];
      for (const rel of listFiles(kitDir)) {
        const kitFile = join(kitDir, rel);
        const target = join(dir, rel);
        if (rel === "package.json") {
          if (mergePackageJson(dir, JSON.parse(readFileSync(kitFile, "utf-8")) as Obj)) written.push(rel);
          else kept.push(rel);
        } else if (rel === "tsconfig.json") {
          const merged = mergeTsconfig(dir, readFileSync(kitFile, "utf-8"));
          if (merged.partial !== undefined) partial.push({ path: rel, note: merged.partial });
          else if (merged.kept) kept.push(rel);
          written.push(rel);
        } else if (!existsSync(target)) {
          mkdirSync(dirname(target), { recursive: true });
          writeFileSync(target, readFileSync(kitFile));
          written.push(rel);
        } else if (!readFileSync(target).equals(readFileSync(kitFile))) {
          kept.push(rel);
        }
      }

      const installed = await install(dir);
      if (!installed.ok) return fail(`Setting up the screen kit failed at bun install: ${installed.detail}`);

      const paths = new Set(written);
      for (const lock of ["bun.lock", "bun.lockb"]) if (existsSync(join(dir, lock))) paths.add(lock);
      const toAdd = [...paths];
      const staged = await git(dir, ["add", "-A", "--", ...toAdd]);
      if (staged.code !== 0) return fail(`Setting up the screen kit failed at git add: ${staged.err.trim()}`);
      const commit = await git(dir, [...IDENTITY, "commit", "-q", "--no-verify", "-m", SCREEN_KIT_COMMIT_MESSAGE]);
      if (commit.code !== 0) return fail(`Setting up the screen kit failed at git commit: ${(commit.err || commit.out).trim()}`);
      const sha = (await git(dir, ["rev-parse", "HEAD"])).out.trim();
      const files = (await git(dir, ["diff", "--name-only", old, sha])).out.split("\n").filter(Boolean).sort();
      const moved = await git(projectFolder, ["update-ref", ref, sha, old]);
      if (moved.code !== 0) return fail(`Setting up the screen kit failed: the branch ${branch} has moved on`);
      return { result: "set", commit: sha, files, kept, partial };
    } finally {
      await git(projectFolder, ["worktree", "remove", "--force", dir]).catch(() => {});
    }
  } catch (error) {
    return fail(`Setting up the screen kit failed: ${error instanceof Error ? error.message : String(error)}`);
  } finally {
    rmSync(holder, { recursive: true, force: true });
    await git(projectFolder, ["worktree", "prune"]).catch(() => {});
  }
}
