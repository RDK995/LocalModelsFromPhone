import { describe, it, expect } from "bun:test";
import { isTestFile, JS_TS_EXTS } from "./taskGuards";
import { validatePlan, unitTestFilesInCommand } from "./taskPlan";

describe("isTestFile accepts JavaScript and TypeScript test names (FR171, AC170)", () => {
  it("accepts name.test.<ext> and name.spec.<ext> for every shared JS/TS extension", () => {
    for (const ext of JS_TS_EXTS) {
      expect(isTestFile(`src/components/X.test.${ext}`)).toBe(true);
      expect(isTestFile(`a.spec.${ext}`)).toBe(true);
    }
  });

  it("accepts the named examples", () => {
    expect(["src/components/X.test.tsx", "a.spec.tsx", "a.test.js", "a.test.jsx", "a.test.mjs", "a.test.cjs", "a.test.ts", "a.spec.ts", "test_a.py", "a_test.py"].every(isTestFile)).toBe(true);
  });

  it("rejects source files, including JS/TS source files", () => {
    expect(["src/components/X.tsx", "a.ts", "a.js"].some(isTestFile)).toBe(false);
    for (const ext of JS_TS_EXTS) expect(isTestFile(`src/components/X.${ext}`)).toBe(false);
  });
});

describe("JS_TS_EXTS is the list SOURCE_EXT is built from (AC1)", () => {
  it("holds exactly the JS/TS extensions the server treats as source", () => {
    expect([...JS_TS_EXTS].sort()).toEqual(["cjs", "js", "jsx", "mjs", "ts", "tsx"]);
  });

  it("SOURCE_EXT recognises every JS/TS extension and py, and nothing else", () => {
    for (const ext of [...JS_TS_EXTS, "py"]) {
      expect(unitTestFilesInCommand(["bun", "test", `a.test.${ext}`])).toEqual([`a.test.${ext}`]);
    }
    expect(unitTestFilesInCommand(["bun", "test", "a.json", "a.md"])).toEqual([]);
  });
});

describe("validatePlan red/green accepts .test.tsx test files (AC2)", () => {
  const opts = { approvedScenarioNames: ["Shout at Ann", "Whisper"], worktreePath: "/tmp/wt-demo", redGreen: true };
  const task = (over: object = {}) => ({
    goal: "do it",
    files: ["src/components/X.tsx", "src/components/Y.tsx"],
    test_file: "src/components/X.test.tsx",
    unit_test_command: "bun test src/components/X.test.tsx",
    scenarios: ["Shout at Ann", "Whisper"],
    ...over,
  });

  it("accepts a .test.tsx test_file that the unit test command runs", () => {
    const r = validatePlan({ tasks: [task()] }, opts);
    expect(r.ok).toBe(true);
  });

  it("rejects a .tsx source file as test_file, with a hint naming .test.tsx", () => {
    const r = validatePlan({ tasks: [task({ files: ["src/components/Y.tsx", "src/components/Z.tsx"], test_file: "src/components/X.tsx", unit_test_command: "bun test src/components/X.tsx" })] }, opts);
    if (r.ok) throw new Error("expected a rejection");
    const text = r.reasons.join("\n");
    expect(text).toContain("is not a test file");
    expect(text).toContain('"name.test.tsx"');
  });
});
