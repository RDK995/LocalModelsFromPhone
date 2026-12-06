import { afterAll, afterEach, beforeAll, describe, expect, it } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createProject, PYTHON_COMMANDS, TYPESCRIPT_COMMANDS } from "./createProject";
import { tidyAndCheckStepFiles } from "./stepFileChecks";

let root = "";
let pyFolder = "";
let tsFolder = "";
const written: string[] = [];

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), "step-file-checks-"));
  const configFile = join(root, "projects.json");
  writeFileSync(configFile, JSON.stringify({ projects_root: join(root, "projects"), projects: [] }));
  pyFolder = (await createProject(configFile, { name: "checks-py", language: "python" })).folder;
  tsFolder = (await createProject(configFile, { name: "checks-ts", language: "typescript" })).folder;
}, 360_000);
afterAll(() => rmSync(root, { recursive: true, force: true }));
afterEach(() => {
  for (const f of written.splice(0)) rmSync(f, { force: true });
});

function put(folder: string, path: string, text: string): string {
  const full = join(folder, path);
  writeFileSync(full, text);
  written.push(full);
  return path;
}

const PY_STEP = "features/steps/job_x_steps.py";
const TS_STEP = "features/steps/job_x.steps.ts";
const py = (stepFiles: string[]) => tidyAndCheckStepFiles({ folder: pyFolder, language: "python", commands: PYTHON_COMMANDS, stepFiles, timeoutMs: 120_000 });
const ts = (stepFiles: string[]) => tidyAndCheckStepFiles({ folder: tsFolder, language: "typescript", commands: TYPESCRIPT_COMMANDS, stepFiles, timeoutMs: 120_000 });

describe("tidyAndCheckStepFiles (Python)", () => {
  it("fixes an unused import and a formatting fault", async () => {
    put(pyFolder, PY_STEP, "import os\nx=1\ndef f( a:int )->int:\n    return a\n");
    const r = await py([PY_STEP]);
    expect(r.ok).toBe(true);
    expect(r.fixed).toEqual([PY_STEP]);
    expect(r.resolved).toContainEqual({ rule: "F401", file: PY_STEP });
    const text = readFileSync(join(pyFolder, PY_STEP), "utf-8");
    expect(text).not.toContain("import os");
    expect(text).toContain("x = 1");
  }, 180_000);

  it("lists no resolved finding when the safe fixes resolve none", async () => {
    put(pyFolder, PY_STEP, "VALUE = 1\n");
    const r = await py([PY_STEP]);
    expect(r).toEqual({ ok: true, fixed: [], resolved: [] });
  }, 180_000);

  it("reports a finding the fixes did not resolve as failed, and a finding it did resolve as resolved even when another remains", async () => {
    put(pyFolder, PY_STEP, "import os\ny: int = undefined_name\n");
    const r = await py([PY_STEP]);
    expect(r.ok).toBe(false);
    expect(r.resolved).toContainEqual({ rule: "F401", file: PY_STEP });
    expect(r.resolved.some((f) => f.rule === "F821")).toBe(false);
  }, 180_000);

  it("fails lint on an error ruff cannot fix, naming the file and the rule", async () => {
    put(pyFolder, PY_STEP, "y: int = undefined_name\n");
    const r = await py([PY_STEP]);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.check).toBe("lint");
      expect(r.output).toContain(PY_STEP);
      expect(r.output).toContain("F821");
      expect(r.output).toContain("uv run ruff check");
    }
  }, 180_000);

  it("fails typecheck on a type error ruff accepts", async () => {
    put(pyFolder, PY_STEP, 'n: int = "a"\n');
    const r = await py([PY_STEP]);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.check).toBe("typecheck");
      expect(r.output).toContain(PY_STEP);
    }
  }, 180_000);

  it("does not blame the step files for an error in another project file", async () => {
    put(pyFolder, "src/other_broken.py", "import os\nz: int = 'a'\n");
    put(pyFolder, PY_STEP, "VALUE = 1\n");
    const r = await py([PY_STEP]);
    expect(r.ok).toBe(true);
    expect(existsSync(join(pyFolder, PY_STEP))).toBe(true);
  }, 180_000);
});

describe("tidyAndCheckStepFiles (TypeScript)", () => {
  it("fixes a formatting fault", async () => {
    put(tsFolder, TS_STEP, "export const   value  =  1 ;\n");
    const r = await ts([TS_STEP]);
    expect(r).toEqual({ ok: true, fixed: [TS_STEP], resolved: [] });
    expect(readFileSync(join(tsFolder, TS_STEP), "utf-8")).toBe("export const value = 1;\n");
  }, 180_000);

  it("fails typecheck on a type error, naming the file", async () => {
    put(tsFolder, TS_STEP, 'export const n: number = "a";\n');
    const r = await ts([TS_STEP]);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.check).toBe("typecheck");
      expect(r.output).toContain(TS_STEP);
    }
  }, 180_000);

  it("does not blame the step files for an error in another project file", async () => {
    put(tsFolder, "src/other_broken.ts", 'export const bad: number = "a";\n');
    put(tsFolder, TS_STEP, "export const value = 1;\n");
    const r = await ts([TS_STEP]);
    expect(r.ok).toBe(true);
  }, 180_000);
});

describe("tidyAndCheckStepFiles checkOnlyFiles (FR84)", () => {
  const LIB = "features/steps/job_lib.steps.ts";
  it("never passes a check-only file to the fix commands and does not count it as fixed", async () => {
    put(tsFolder, TS_STEP, "export const   value  =  1 ;\n");
    put(tsFolder, LIB, "export const   other  =  2 ;\n");
    const r = await tidyAndCheckStepFiles({ folder: tsFolder, language: "typescript", commands: TYPESCRIPT_COMMANDS, stepFiles: [TS_STEP], checkOnlyFiles: [LIB], timeoutMs: 120_000 });
    expect(r.fixed).toEqual([TS_STEP]);
    expect(readFileSync(join(tsFolder, LIB), "utf-8")).toBe("export const   other  =  2 ;\n");
  }, 180_000);

  it("fails the check on a type error in a check-only file, naming it, like a step file", async () => {
    put(tsFolder, TS_STEP, "export const value = 1;\n");
    put(tsFolder, LIB, 'export const bad: number = "a";\n');
    const r = await tidyAndCheckStepFiles({ folder: tsFolder, language: "typescript", commands: TYPESCRIPT_COMMANDS, stepFiles: [TS_STEP], checkOnlyFiles: [LIB], timeoutMs: 120_000 });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.check).toBe("typecheck");
      expect(r.output).toContain(LIB);
    }
  }, 180_000);

  it("without checkOnlyFiles the same broken library file is not blamed on the step files", async () => {
    put(tsFolder, TS_STEP, "export const value = 1;\n");
    put(tsFolder, LIB, 'export const bad: number = "a";\n');
    expect((await ts([TS_STEP])).ok).toBe(true);
  }, 180_000);
});
