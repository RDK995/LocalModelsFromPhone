import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { givenFilePaths, scenarioFilePaths } from "./settledCommandScenarios";
import { placeScenariosWhereTheirFilesAre } from "./taskPlanScenarioFiles";
import type { PlannedTask } from "./taskPlan";
import type { ProposedScenario, Step } from "./scenarios";

// M63zzzt-T2 (FR190 (2), (3); AC189 (c), (d)): a scoped npm package name is never taken for a file path.

const PKG_PHRASE = "package.json lists the package {string}";
const pkg = (name: string): Step => ({ phrase: PKG_PHRASE, args: [name] });

const scen = (steps: { given?: Step[]; when?: Step[]; then?: Step[] }): Pick<ProposedScenario, "name" | "given" | "when" | "then"> => ({
  name: "S",
  given: steps.given ?? [],
  when: steps.when ?? [],
  then: steps.then ?? [],
});

const tempDirs: string[] = [];
const emptyWorktree = (): string => {
  const dir = mkdtempSync(join(tmpdir(), "settledCommandScenariosPackages-"));
  tempDirs.push(dir);
  return dir;
};
afterAll(() => {
  for (const d of tempDirs) rmSync(d, { recursive: true, force: true });
});

describe("M63zzzt-T2 package names are not file paths (FR190 (2))", () => {
  it("M63zzzt-T2 scenarioFilePaths skips a package listed in the Then and keeps the real path", () => {
    const s = scen({
      then: [pkg("@vitejs/plugin-react"), { new_step: 'the file "src/main.tsx" exists' }],
    });
    expect(scenarioFilePaths(s)).toEqual(["src/main.tsx"]);
  });

  it("M63zzzt-T2 givenFilePaths skips a package listed in the Given and keeps the real path", () => {
    const s = scen({
      given: [pkg("@vitejs/plugin-react"), { new_step: 'the file "src/main.tsx" exists' }],
    });
    expect(givenFilePaths(s)).toEqual(["src/main.tsx"]);
  });

  it("M63zzzt-T2 a scoped package quoted in free text returns no path", () => {
    const s = scen({ then: [{ new_step: 'the dependency "@types/react" is installed' }] });
    expect(scenarioFilePaths(s)).toEqual([]);
  });

  it("M63zzzt-T2 a scoped package given as an argument of another phrase returns no path", () => {
    const s = scen({ when: [{ phrase: "the dependency {string} is installed", args: ["@types/react"] }] });
    expect(scenarioFilePaths(s)).toEqual([]);
  });

  it("M63zzzt-T2 a scoped-looking word with a file extension is still returned", () => {
    const s = scen({ then: [{ new_step: 'the file "@scope/file.ts" exists' }] });
    expect(scenarioFilePaths(s)).toEqual(["@scope/file.ts"]);
  });

  it("M63zzzt-T2 package.json and ./index.html are still returned", () => {
    const s = scen({
      then: [
        { new_step: 'the file "package.json" exists' },
        { new_step: 'the file "./index.html" exists' },
      ],
    });
    expect(scenarioFilePaths(s)).toEqual(["package.json", "./index.html"]);
  });

  it("M63zzzt-T2 placeScenariosWhereTheirFilesAre adds no package name and does not move the scenario for it", () => {
    const tasks: PlannedTask[] = [
      { goal: "g1", files: ["package.json"], unit_test_command: "bun test", scenarios: ["S"] },
      { goal: "g2", files: ["vite.config.ts"], unit_test_command: "bun test", scenarios: [] },
    ];
    const s = scen({
      then: [pkg("@vitejs/plugin-react"), { new_step: 'the file "package.json" exists' }],
    });
    const got = placeScenariosWhereTheirFilesAre(tasks, [s], emptyWorktree());
    expect(JSON.stringify(got.added)).not.toContain("@vitejs/plugin-react");
    expect(got.moved).toEqual([]);
    expect(got.tasks[0].files).toEqual(["package.json"]);
    expect(got.tasks[0].scenarios).toEqual(["S"]);
  });
});
