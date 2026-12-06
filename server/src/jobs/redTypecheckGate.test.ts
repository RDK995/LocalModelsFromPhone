import { describe, it, expect, afterAll } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { dirname, join } from "path";
import { checkRedStage } from "./taskRedGreen";
import { RED_RULES } from "./redRules";
import { TYPESCRIPT_COMMANDS } from "./createProject";

// FR239 (1), AC238: the typecheck gate in checkRedStage, with a real tsc in a temp TypeScript worktree.
const SERVER = join(import.meta.dir, "../..");
const TSC = join(SERVER, "node_modules/.bin/tsc");
const TYPECHECK = `${TSC} --noEmit`;
const TEST = "src/index.test.ts";

const dirs: string[] = [];
afterAll(() => {
  for (const d of dirs) rmSync(d, { recursive: true, force: true });
});
const git = (cwd: string, ...args: string[]) => {
  const r = Bun.spawnSync(["git", ...args], { cwd });
  if (r.exitCode !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr.toString()}`);
};

/** A real git worktree with a tsconfig and one baseline commit, then the test file written so it is the only changed path. */
function repoWith(source: string, opts: { bunTypes?: boolean; files?: Record<string, string> } = {}): string {
  const dir = mkdtempSync(join(tmpdir(), "red-typecheck-"));
  dirs.push(dir);
  git(dir, "init", "-q");
  git(dir, "config", "user.name", "t");
  git(dir, "config", "user.email", "t@example.com");
  writeFileSync(join(dir, "README.md"), "base\n");
  for (const [path, text] of Object.entries(opts.files ?? {})) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  }
  writeFileSync(
    join(dir, "tsconfig.json"),
    JSON.stringify({
      compilerOptions: { target: "ES2020", module: "ES2020", moduleResolution: "bundler", strict: true, skipLibCheck: true, noEmit: true, ...(opts.bunTypes === false ? { typeRoots: [], types: [] } : { typeRoots: [join(SERVER, "node_modules")], types: ["bun-types"] }) },
      include: ["src/**/*"],
    }),
  );
  git(dir, "add", "-A");
  git(dir, "commit", "-q", "-m", "base");
  mkdirSync(dirname(join(dir, TEST)), { recursive: true });
  writeFileSync(join(dir, TEST), source);
  return dir;
}

const stage = (worktree: string, over: { typecheckFile?: string; taskFiles?: string[] } = {}) =>
  checkRedStage({ worktree, testFile: TEST, unitTestCommand: `bun test ${TEST}`, commands: TYPESCRIPT_COMMANDS, language: "typescript", lintFile: "", ...over });

const OWN_ERROR = `import { expect, test } from "bun:test";
function shout(s: string): string {
  return s.toUpperCase();
}
test("shouts", () => {
  expect(shout(5)).toBe("5");
});
`;

describe("checkRedStage typecheck gate (FR239 (1))", () => {
  it("(a) the run's red test has its five toBe messages dropped and is then accepted as red, with the typecheck run recorded", async () => {
    const fixture = JSON.parse(readFileSync(join(SERVER, "fixtures/red-tests/tests/2026-11-15T16-47-03-452Z-yf1yca__e5d423bb__t0-a2.json"), "utf8")) as { text: string; task_files: string[] };
    const r = await stage(repoWith(fixture.text), { typecheckFile: TYPECHECK, taskFiles: fixture.task_files });
    expect(r.messagesDropped?.length).toBe(5);
    expect(r.ok).toBe(true);
    expect(r.runs.some((x) => x.command === TYPECHECK && x.exit_status === 0)).toBe(true);
  }, 120000);

  it("(b) a red test with a type error of its own is turned down with the typecheck reason", async () => {
    const r = await stage(repoWith(OWN_ERROR), { typecheckFile: TYPECHECK });
    expect(r.ok).toBe(false);
    expect(r.reason).toContain(TEST);
    expect(r.reason).toContain(TYPECHECK);
    expect(r.reason).toContain("typecheck");
    expect(r.output).toContain("TS2345");
    expect(r.output).toContain(TEST);
    expect(r.runs[r.runs.length - 1]?.command).toBe(TYPECHECK);
    expect(r.runs[r.runs.length - 1]?.exit_status).not.toBe(0);
  }, 120000);

  it("(c) a test whose only type errors are a missing import of a task code file passes red", async () => {
    const src = `import { expect, test } from "bun:test";\nimport { countWords } from "./index";\ntest("counts", () => {\n  expect(countWords("a b")).toBe(2);\n});\n`;
    const r = await stage(repoWith(src), { typecheckFile: TYPECHECK, taskFiles: ["src/index.ts", "package.json"] });
    expect(r.reason).toBe("");
    expect(r.ok).toBe(true);
  }, 120000);

  it("(d) a typecheck whose output names no line of the test file never turns the test down", async () => {
    const dir = repoWith(OWN_ERROR);
    const script = join(dir, "..", `tc-${Date.now()}.sh`);
    writeFileSync(script, 'echo "tsconfig.json(1,1): error TS5083: Cannot read file."\nexit 1\n');
    const r = await stage(dir, { typecheckFile: `sh ${script}` });
    rmSync(script, { force: true });
    expect(r.reason).not.toContain("typecheck of");
    expect(r.ok).toBe(true);
  }, 120000);

  it("(e) without typecheckFile the (b) input is not turned down by a typecheck", async () => {
    const r = await stage(repoWith(OWN_ERROR));
    expect(r.reason).not.toContain("typecheck");
    expect(r.ok).toBe(true);
    const empty = await stage(repoWith(OWN_ERROR), { typecheckFile: "" });
    expect(empty.reason).not.toContain("typecheck");
    expect(r.runs.some((x) => x.command.includes("tsc"))).toBe(false);
  }, 120000);

  it("(f) RED_RULES has typecheck-failed as a reject row of taskRedGreen", () => {
    const row = RED_RULES.find((x) => x.id === "typecheck-failed");
    expect(row?.decision).toBe("reject");
    expect(row?.module).toBe("taskRedGreen");
  });

  it("(g) a checker that cannot resolve the test runner itself (no bun:test types) never turns the test down", async () => {
    const src = `import { expect, test } from "bun:test";\ntest("adds", () => {\n  expect(1 + 1).toBe(3);\n});\n`;
    const r = await stage(repoWith(src, { bunTypes: false }), { typecheckFile: TYPECHECK });
    expect(r.reason).toBe("");
    expect(r.ok).toBe(true);
    // a type error of the test's own is still turned down when the runner cannot be resolved
    const own = await stage(repoWith(OWN_ERROR, { bunTypes: false }), { typecheckFile: TYPECHECK });
    expect(own.ok).toBe(false);
    expect(own.output).toContain("TS2345");
    expect(own.output).not.toContain("bun:test");
  }, 120000);

  it("(h) bun:test names the red check adds stay handled even when the checker still reports them", async () => {
    const src = `import { countWords } from "./index";\n\ndescribe("index", () => {\n  it("counts", () => {\n    expect(countWords("a b")).toBe(2);\n  });\n});\n`;
    const dir = repoWith(src);
    const script = join(dir, "..", `tc-names-${Date.now()}.sh`);
    writeFileSync(
      script,
      [
        `echo "${TEST}(1,28): error TS2307: Cannot find module './index' or its corresponding type declarations."`,
        `echo "${TEST}(3,1): error TS2582: Cannot find name 'describe'. Do you need to install type definitions for a test runner?"`,
        `echo "${TEST}(4,3): error TS2593: Cannot find name 'it'. Do you need to install type definitions for a test runner?"`,
        `echo "${TEST}(5,5): error TS2304: Cannot find name 'expect'."`,
        "exit 2",
        "",
      ].join("\n"),
    );
    const r = await stage(dir, { typecheckFile: `sh ${script}`, taskFiles: ["src/index.ts", "package.json"] });
    rmSync(script, { force: true });
    expect(r.importsAdded).toEqual(["describe", "it", "expect"]);
    expect(r.reason).toBe("");
    expect(r.ok).toBe(true);
  }, 120000);

  it("(i) an export the green stage adds to an existing task code file is not a type error of the test's own", async () => {
    const src = `import { expect, test } from "bun:test";\nimport { shout } from "./greet.ts";\n\ntest("loud", () => {\n  expect(shout("Ann")).toBe("HELLO, ANN!");\n});\n`;
    const greet = "export function greet(name: string): string {\n  return `Hello, ${name}!`;\n}\n";
    const r = await stage(repoWith(src.replace("./greet.ts", "./greet"), { files: { "src/greet.ts": greet } }), { typecheckFile: TYPECHECK, taskFiles: ["src/greet.ts"] });
    expect(r.reason).toBe("");
    expect(r.ok).toBe(true);
    // the same missing export from a file that is not one of the task's is the test's own error
    const other = await stage(repoWith(src.replace("./greet.ts", "./greet"), { files: { "src/greet.ts": greet } }), { typecheckFile: TYPECHECK });
    expect(other.ok).toBe(false);
    expect(other.output).toContain("TS2305");
  }, 120000);
});
