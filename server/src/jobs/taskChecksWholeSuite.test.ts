import { describe, it, expect, afterAll } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setDomTestPreload, setRtlCleanupPreload } from "./domTestPreload";
import { runTaskChecks, type CheckRecord } from "./taskChecks";
import type { PlannedTask } from "./taskPlan";

/** M63zzzzzzm-AC4 (FR250 (3)): at green the unit check also runs the whole project's tests when the task's test draws a screen and there is more than one test file. */

const base = mkdtempSync(join(tmpdir(), "task-checks-whole-suite-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));
let n = 0;

const A_TEST = `import { it } from "bun:test";
import { render } from "@testing-library/react";

it("renders once", () => {
  render(<p>hello</p>);
});
`;
const B_TEST = `import { it, expect } from "bun:test";
import { render, screen } from "@testing-library/react";

function Go() {
  return <button>Go</button>;
}

it("first render", () => {
  render(<Go />);
  expect(screen.getByRole("button")).toBeTruthy();
});

it("second render", () => {
  render(<Go />);
  expect(screen.getByRole("button")).toBeTruthy();
});
`;
const PLAIN_TEST = `import { it, expect } from "bun:test";

it("adds", () => {
  expect(1 + 1).toBe(2);
});
`;

function fixture(files: Record<string, string>): string {
  const dir = join(base, `fixture${n++}`);
  mkdirSync(join(dir, "src"), { recursive: true });
  writeFileSync(join(dir, "package.json"), '{"name":"fixture","type":"module"}\n');
  writeFileSync(join(dir, "tsconfig.json"), '{"compilerOptions":{"jsx":"react-jsx"}}\n');
  for (const [path, text] of Object.entries(files)) writeFileSync(join(dir, path), text);
  symlinkSync(join(import.meta.dir, "../../node_modules"), join(dir, "node_modules"));
  return dir;
}
const screens = () => fixture({ "src/A.test.tsx": A_TEST, "src/B.test.tsx": B_TEST, "src/C.test.tsx": B_TEST });

const commands = { unit: "bun test", typecheck: "true", lint: "true", scenarios: "true" };
const taskFor = (testFile: string): PlannedTask => ({ goal: "g", files: [], unit_test_command: `bun test ${testFile}`, scenarios: [], test_file: testFile });
async function check(worktree: string, testFile: string) {
  const records: CheckRecord[] = [];
  const result = await runTaskChecks({ worktree, commands, language: "typescript", task: taskFor(testFile), taskIndex: 0 }, (r) => records.push(r));
  return { result, units: records.filter((r) => r.check === "unit"), records };
}

describe("M63zzzzzzm-AC4: the green unit check also runs the whole project's tests for a screen-drawing test", () => {
  it("a test that passes alone but fails in the whole run fails the same unit check, with the whole-suite output", async () => {
    const dir = screens();
    expect(setDomTestPreload(dir).kind).toBe("set");
    const { result, units } = await check(dir, "src/C.test.tsx");
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.check).toBe("unit");
    expect(result.output.startsWith("The unit check failed (bun test, exit 1).")).toBe(true);
    expect(result.output).toContain("passed on their own");
    expect(result.output).toContain("all the project's tests");
    expect(result.output).toMatch(/multiple elements/i);
    expect(units.length).toBe(2);
    expect(units[0].command).toBe("bun test src/C.test.tsx");
    expect(units[0].exit_status).toBe(0);
    expect(units[1].command).toBe("bun test");
    expect(units[1].exit_status).not.toBe(0);
  }, 120000);

  it("with the cleanup preload the same call passes, with both unit runs recorded", async () => {
    const dir = screens();
    expect(setDomTestPreload(dir).kind).toBe("set");
    expect(setRtlCleanupPreload(dir).kind).toBe("set");
    const { result, units } = await check(dir, "src/C.test.tsx");
    expect(result.ok).toBe(true);
    expect(units.map((u) => u.exit_status)).toEqual([0, 0]);
  }, 120000);

  it("a task whose test draws no screen keeps the single unit run", async () => {
    const dir = fixture({ "src/A.test.tsx": A_TEST, "src/B.test.tsx": B_TEST, "src/P.test.ts": PLAIN_TEST });
    expect(setDomTestPreload(dir).kind).toBe("set");
    const { result, units } = await check(dir, "src/P.test.ts");
    expect(result.ok).toBe(true);
    expect(units.length).toBe(1);
  }, 120000);

  it("a worktree with one test file keeps the single unit run", async () => {
    const dir = fixture({ "src/C.test.tsx": B_TEST });
    expect(setDomTestPreload(dir).kind).toBe("set");
    const { result, units } = await check(dir, "src/C.test.tsx");
    expect(result.ok).toBe(true);
    expect(units.length).toBe(1);
  }, 120000);
});
