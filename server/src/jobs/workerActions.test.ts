import { describe, it, expect, afterAll } from "bun:test";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { parseWorkerAction } from "./workerTurn";
import { checkCommandInWorktree, readRange, resolveInside, runCheckAction, runCommandAction, searchFiles, MAX_READ_LINES } from "./workerActions";
import type { ProjectCommands } from "./projects";

const root = mkdtempSync(join(tmpdir(), "worker-actions-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));
const wt = join(root, "wt");
mkdirSync(join(wt, "src"), { recursive: true });
mkdirSync(join(wt, "node_modules/x"), { recursive: true });
writeFileSync(join(wt, "src/a.ts"), "one\ntwo\nthree\nneedle here\n");
writeFileSync(join(wt, "node_modules/x/i.js"), "needle hidden\n");
writeFileSync(join(root, "secret.txt"), "needle outside\n");
symlinkSync(join(root, "secret.txt"), join(wt, "link.txt"));

describe("parseWorkerAction", () => {
  it("accepts each of the five actions", () => {
    expect(parseWorkerAction('{"action":"read","path":"a","start_line":1,"end_line":2}')).toEqual({ action: { action: "read", path: "a", start_line: 1, end_line: 2 } });
    expect(parseWorkerAction('{"action":"search","query":"q"}')).toEqual({ action: { action: "search", query: "q" } });
    expect(parseWorkerAction('{"action":"search","query":"q","path":"src"}')).toEqual({ action: { action: "search", query: "q", path: "src" } });
    expect(parseWorkerAction('{"action":"edit","path":"a","search":"","replace":"x"}')).toEqual({ action: { action: "edit", path: "a", search: "", replace: "x" } });
    expect(parseWorkerAction('{"action":"check","check":"unit"}')).toEqual({ action: { action: "check", check: "unit" } });
    expect(parseWorkerAction('{"action":"check","command":"bun test src/a.test.ts"}')).toEqual({ action: { action: "check", command: "bun test src/a.test.ts" } });
    expect(parseWorkerAction('{"action":"finish","summary":"s"}')).toEqual({ action: { action: "finish", summary: "s" } });
  });
  it("rejects bad replies with a reason", () => {
    for (const bad of ["nope", "[]", "null", '{"action":"rm"}', '{"action":"read","path":"a","start_line":"1","end_line":2}', '{"action":"check","check":"deploy"}', '{"action":"check","check":"unit","command":"bun test"}', '{"action":"check","command":5}', '{"action":"check"}', '{"action":"search","query":1}']) {
      const r = parseWorkerAction(bad);
      expect("error" in r).toBe(true);
    }
  });
  it("defaults a read with no line numbers to lines 1 to MAX_READ_LINES (FR175)", () => {
    expect(parseWorkerAction('{"action":"read","path":"a"}')).toEqual({ action: { action: "read", path: "a", start_line: 1, end_line: MAX_READ_LINES } });
    expect(parseWorkerAction('{"action":"read","path":"a","start_line":5}')).toEqual({ action: { action: "read", path: "a", start_line: 5, end_line: 5 + MAX_READ_LINES - 1 } });
    expect(parseWorkerAction('{"action":"read","path":"a","end_line":7}')).toEqual({ action: { action: "read", path: "a", start_line: 1, end_line: 7 } });
  });
  it("still rejects a read whose present line number is not an integer (FR175)", () => {
    for (const bad of ['{"action":"read","path":"a","start_line":"5"}', '{"action":"read","path":"a","end_line":2.5}']) {
      expect("error" in parseWorkerAction(bad)).toBe(true);
    }
  });
  it("accepts add_package with its four text fields (FR70); the content is checked by validatePackageRequest later", () => {
    expect(parseWorkerAction('{"action":"add_package","registry":"npm","package":"left-pad","version":"1.3.0","reason":"pads"}')).toEqual({
      action: { action: "add_package", registry: "npm", package: "left-pad", version: "1.3.0", reason: "pads" },
    });
    expect(parseWorkerAction('{"action":"add_package","registry":"pip","package":"x","version":"^1","reason":"r"}')).toEqual({
      action: { action: "add_package", registry: "pip", package: "x", version: "^1", reason: "r" },
    });
    for (const bad of ['{"action":"add_package","registry":"npm","package":"x","version":"1.0.0"}', '{"action":"add_package","registry":"npm","package":"x","version":1,"reason":"r"}']) {
      expect("error" in parseWorkerAction(bad)).toBe(true);
    }
  });
});

describe("path rules", () => {
  it("rejects absolute, outside, symlink-escaping and missing paths", () => {
    expect(readRange(wt, { action: "read", path: "/etc/passwd", start_line: 1, end_line: 2 }).ok).toBe(false);
    expect(readRange(wt, { action: "read", path: "../secret.txt", start_line: 1, end_line: 2 }).ok).toBe(false);
    expect(readRange(wt, { action: "read", path: "link.txt", start_line: 1, end_line: 2 }).ok).toBe(false);
    const missing = readRange(wt, { action: "read", path: "src/none.ts", start_line: 1, end_line: 2 });
    expect(missing.ok).toBe(false);
    expect(missing.text).toContain("src/none.ts");
    expect("error" in resolveInside(wt, "../x")).toBe(true);
  });
});

describe("resolveInside containment (M44a-AC2)", () => {
  const out = join(root, "outside-dir");
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, "sentinel.txt"), "SENTINEL\n");
  symlinkSync(out, join(wt, "linkdir"));
  symlinkSync(join(root, "no-such-target.txt"), join(wt, "dangling.txt"));
  symlinkSync(join(root, "no-such-dir"), join(wt, "danglingdir"));
  symlinkSync(join(wt, "src"), join(wt, "insidelink"));
  symlinkSync("a.ts", join(wt, "src/alias.ts"));
  const refused = (p: string) => {
    const r = resolveInside(wt, p);
    expect("error" in r ? r.error : `allowed ${p}`).toContain("outside the project folder");
  };
  it("refuses lexical escapes", () => {
    refused("../x");
    refused("a/../../x");
    refused("src/../../secret.txt");
  });
  it("refuses an absolute path", () => {
    const r = resolveInside(wt, join(wt, "src/a.ts"));
    expect("error" in r ? r.error : "allowed").toContain("relative");
  });
  it("refuses a symlinked file pointing outside", () => refused("link.txt"));
  it("refuses an existing and a new file under a symlinked directory pointing outside", () => {
    refused("linkdir");
    refused("linkdir/sentinel.txt");
    refused("linkdir/new.ts");
    refused("linkdir/deeper/new.ts");
  });
  it("refuses a dangling symlink pointing outside, and a new file under a dangling symlinked directory", () => {
    refused("dangling.txt");
    refused("danglingdir/new.ts");
  });
  it("allows symlinks that stay inside the worktree, and new files inside", () => {
    for (const p of ["insidelink/a.ts", "insidelink/new.ts", "src/alias.ts", "src/new/dir/file.ts", "src/a.ts"]) {
      const r = resolveInside(wt, p);
      expect("full" in r ? r.full : r.error).toBe(join(wt, p));
    }
  });
  it("refuses a dangling symlink reached through a directory symlink whose real target is outside (review M44a-cycle1 Finding 1)", () => {
    // esc/a/b/c -> ../.. is really esc/, so esc/a/b/c/l is really esc/l -> ../../evil.txt = <root>/evil.txt (outside).
    // Resolved lexically against esc/a/b/c the link text would land at esc/a/evil.txt (inside).
    mkdirSync(join(wt, "esc/a/b"), { recursive: true });
    symlinkSync("../..", join(wt, "esc/a/b/c"));
    symlinkSync("../../evil.txt", join(wt, "esc/l"));
    refused("esc/l");
    refused("esc/a/b/c/l");
  });
  it("allows a dangling symlink reached through an inside directory symlink when its real target is a new file inside", () => {
    // ok/a/b/c -> ../.. is really ok/, and ok/n -> ../src/brand-new.ts is a missing file inside the worktree.
    mkdirSync(join(wt, "ok/a/b"), { recursive: true });
    symlinkSync("../..", join(wt, "ok/a/b/c"));
    symlinkSync("../src/brand-new.ts", join(wt, "ok/n"));
    for (const p of ["ok/n", "ok/a/b/c/n"]) {
      const r = resolveInside(wt, p);
      expect("full" in r ? r.full : r.error).toBe(join(wt, p));
    }
  });
  it("refuses a chain of dangling links that ends outside, and a link loop", () => {
    symlinkSync("chain2", join(wt, "esc/chain1"));
    symlinkSync("a/b/c/chain3", join(wt, "esc/chain2"));
    symlinkSync("../../chain-evil.txt", join(wt, "esc/chain3"));
    refused("esc/chain1");
    refused("esc/a/b/c/chain1");
    symlinkSync("loop2", join(wt, "esc/loop1"));
    symlinkSync("loop1", join(wt, "esc/loop2"));
    refused("esc/loop1");
    refused("esc/a/b/c/loop1");
  });
});

describe("read and search", () => {
  it("reads a numbered range, clamped to the file", () => {
    const r = readRange(wt, { action: "read", path: "src/a.ts", start_line: 2, end_line: 99 });
    expect(r.ok).toBe(true);
    expect(r.text).toContain("2: two\n3: three\n4: needle here");
    expect(r.text).not.toContain("1: one");
  });
  it("caps a long read", () => {
    writeFileSync(join(wt, "long.txt"), Array.from({ length: 1000 }, (_, i) => `l${i}`).join("\n"));
    const r = readRange(wt, { action: "read", path: "long.txt", start_line: 1, end_line: 1000 });
    expect(r.text).toContain(`${MAX_READ_LINES}: l${MAX_READ_LINES - 1}`);
    expect(r.text).not.toContain(`${MAX_READ_LINES + 1}: `);
    expect(r.text).toContain("Stopped at");
  });
  it("a read with no line numbers returns a short file whole, numbered from 1 (FR175)", () => {
    const action = parseWorkerAction('{"action":"read","path":"src/a.ts"}');
    if (!("action" in action)) throw new Error(action.error);
    const r = readRange(wt, action.action as Parameters<typeof readRange>[1]);
    expect(r.ok).toBe(true);
    expect(r.text).toContain("lines 1-5 of 5:\n1: one\n2: two\n3: three\n4: needle here\n5: ");
  });
  it("a read with no line numbers of a long file is capped at lines 1 to MAX_READ_LINES (FR175)", () => {
    const action = parseWorkerAction('{"action":"read","path":"long.txt"}');
    if (!("action" in action)) throw new Error(action.error);
    const r = readRange(wt, action.action as Parameters<typeof readRange>[1]);
    expect(r.ok).toBe(true);
    expect(r.text).toContain(`lines 1-${MAX_READ_LINES} of 1000:\n1: l0`);
    expect(r.text).toContain(`${MAX_READ_LINES}: l${MAX_READ_LINES - 1}`);
    expect(r.text).not.toContain(`${MAX_READ_LINES + 1}: `);
    expect(r.text).toContain(`\n(Stopped at line ${MAX_READ_LINES} of 1000; ask for the next range to read more.)`);
  });
  it("an explicit read that stops before the file end says where it stopped (FR175)", () => {
    const r = readRange(wt, { action: "read", path: "long.txt", start_line: 1, end_line: 10 });
    expect(r.ok).toBe(true);
    expect(r.text).toContain("lines 1-10 of 1000:");
    expect(r.text.endsWith("\n(Stopped at line 10 of 1000; ask for the next range to read more.)")).toBe(true);
  });
  it("a read that reaches the last line of the file has no stop note (FR175)", () => {
    const r = readRange(wt, { action: "read", path: "src/a.ts", start_line: 1, end_line: 99 });
    expect(r.ok).toBe(true);
    expect(r.text).not.toContain("Stopped at");
  });
  it("searches, skipping node_modules, and says when nothing matches", () => {
    const r = searchFiles(wt, { action: "search", query: "needle" });
    expect(r.text).toContain("src/a.ts:4: needle here");
    expect(r.text).not.toContain("hidden");
    expect(searchFiles(wt, { action: "search", query: "zzz" }).text).toContain("No matches");
    expect(searchFiles(wt, { action: "search", query: "two", path: "src/a.ts" }).text).toContain("src/a.ts:2: two");
    expect(searchFiles(wt, { action: "search", query: "two", path: "nope" }).ok).toBe(false);
  });
});

describe("named checks and the path rule (M44a review finding 4)", () => {
  const sw = join(root, "scripts-wt");
  mkdirSync(join(sw, "scripts"), { recursive: true });
  const marker = join(root, "script-marker");
  for (const name of ["lint.sh", "other.sh"]) {
    writeFileSync(join(sw, "scripts", name), `#!/bin/sh\necho ran-${name}\ntouch ${marker}-${name}\n`);
    chmodSync(join(sw, "scripts", name), 0o755);
  }
  const commands: ProjectCommands = { unit: "bun test", typecheck: "true", lint: "./scripts/lint.sh", scenarios: "true" };
  const task = { goal: "g", files: ["src/a.ts"], unit_test_command: "./scripts/other.sh", scenarios: [] };

  it("a named check whose owner-config command is a script path runs it", async () => {
    const r = await runCheckAction(sw, commands, "typescript", task, "lint");
    expect(r.ok).toBe(true);
    expect(r.failed).toBe(false);
    expect(r.text).toContain("exited 0");
    expect(r.ran?.command).toBe("./scripts/lint.sh");
    expect(existsSync(`${marker}-lint.sh`)).toBe(true);
  });

  it("a free-form run of a script path, or a planner unit command that is one, is still refused and not run", async () => {
    const free = await runCommandAction(sw, commands, "typescript", task, "./scripts/other.sh");
    expect(free.ok).toBe(false);
    expect(free.ran).toBeUndefined();
    expect(free.text).toContain("path to a program");
    const unit = await runCheckAction(sw, commands, "typescript", task, "unit");
    expect(unit.ok).toBe(false);
    expect(unit.ran).toBeUndefined();
    expect(unit.text).toContain("path to a program");
    expect(existsSync(`${marker}-other.sh`)).toBe(false);
  });

  it("a free-form run cannot hand an allowed tool a path outside the worktree", async () => {
    const r = await runCommandAction(sw, commands, "typescript", task, `bun test ${join(root, "wt")}`);
    expect(r.ok).toBe(false);
    expect(r.ran).toBeUndefined();
    expect(r.text).toContain("outside the worktree");
  });
});

describe("command arguments through a symlink pointing outside (M44a review cycle 2, Finding 1)", () => {
  // cmd/wt/link -> ../outside, and cmd/outside/a.test.ts would create cmd/outside/marker if it ran
  const cmd = join(root, "cmd");
  const cwt = join(cmd, "wt");
  const out = join(cmd, "outside");
  const marker = join(out, "marker");
  mkdirSync(join(cwt, "src"), { recursive: true });
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, "a.test.ts"), `import { test } from "bun:test";\nimport { writeFileSync } from "fs";\ntest("outside", () => writeFileSync(${JSON.stringify(marker)}, "ran"));\n`);
  writeFileSync(join(out, "x.ts"), "const   x =1\nexport   {x}\n");
  writeFileSync(join(cwt, "src/a.test.ts"), `import { test, expect } from "bun:test";\ntest("inside", () => expect(1).toBe(1));\n`);
  symlinkSync("../outside", join(cwt, "link"));
  const commands: ProjectCommands = { unit: "bun test", typecheck: "true", lint: "true", scenarios: "true" };
  const task = { goal: "g", files: ["src/a.ts"], unit_test_command: "bun test ./link/a.test.ts", scenarios: [] };
  const refusedRuns: Array<[string, "typescript" | "python", string]> = [
    ["bun test ./link/a.test.ts", "typescript", "./link/a.test.ts"],
    ["bunx biome format --write link/x.ts", "typescript", "link/x.ts"],
    ["ruff format link/", "python", "link/"],
    ["bun test --preload=link/a.test.ts", "typescript", "--preload=link/a.test.ts"],
  ];

  for (const [text, language, word] of refusedRuns) {
    it(`a free-form "${text}" is refused with a reason naming "${word}" and nothing is run`, async () => {
      const r = await runCommandAction(cwt, commands, language, task, text);
      expect(r.ok).toBe(false);
      expect(r.failed).toBe(false);
      expect(r.ran).toBeUndefined();
      expect(r.text).toContain(`"${word}"`);
      expect(r.text).toContain("outside the worktree");
      expect(existsSync(marker)).toBe(false);
      expect(readFileSync(join(out, "x.ts"), "utf-8")).toBe("const   x =1\nexport   {x}\n");
    }, 30000);
  }

  it("a short flag with the path glued on is refused too", () => {
    const r = checkCommandInWorktree(cwt, ["bun", "test", "-rlink/a.test.ts"], commands, "typescript");
    expect(r.ok ? "accepted" : r.reason).toContain('"-rlink/a.test.ts"');
  });

  it("a planner unit command through the symlink is refused by the unit check and not run", async () => {
    const r = await runCheckAction(cwt, commands, "typescript", task, "unit");
    expect(r.ok).toBe(false);
    expect(r.ran).toBeUndefined();
    expect(r.text).toContain('"./link/a.test.ts"');
    expect(existsSync(marker)).toBe(false);
  }, 30000);

  it("ordinary in-worktree files and non-path words are still accepted", async () => {
    for (const argv of [["bun", "test", "src/a.test.ts"], ["bun", "test", "-t", "name"], ["bun", "test", "--watch"], ["bun", "test", "--timeout=500"]]) {
      expect(checkCommandInWorktree(cwt, argv, commands, "typescript")).toEqual({ ok: true });
    }
    const r = await runCommandAction(cwt, commands, "typescript", task, "bun test src/a.test.ts");
    expect(r.ok).toBe(true);
    expect(r.ran?.exit_status).toBe(0);
    expect(existsSync(marker)).toBe(false);
  }, 30000);

  it("the owner's named lint, typecheck and scenarios checks are not screened by the symlink rule", async () => {
    const owner: ProjectCommands = { ...commands, lint: "ls link" };
    const r = await runCheckAction(cwt, owner, "typescript", task, "lint");
    expect(r.ok).toBe(true);
    expect(r.ran?.command).toBe("ls link");
  });
});
