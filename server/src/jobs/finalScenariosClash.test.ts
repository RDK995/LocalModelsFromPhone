import { describe, it, expect } from "bun:test";
import { isPlanningClashReason, planningClashOf, planningClashReason } from "./finalScenariosClash";

const OWN = "c79f4243-7f1f-4452-9dc4-ccd6c7c611b8";
const EARLIER = "86801f1d-da41-4ff7-b9aa-72ab9397125c";
const failed = (featureId: string, step: string, scenario = "Form elements are present without any submit handler logic") => `.....................F-.............

Failed scenarios:
  1) ${scenario} # features/job-${featureId}.feature:11
       Then ${step} # features/steps/ken-menu.steps.ts:127
           AssertionError [ERR_ASSERTION]: the file "src/App.tsx" does not contain "onSubmit": the file contains it
               + expected - actual
           
               -false
               +true
           
               at <anonymous> (/tmp/worktrees/${OWN}/features/steps/ken-menu.steps.ts:129:10)

1 hook (1 passed)
6 scenarios (5 passed, 1 failed)
35 steps (33 passed, 1 skipped, 1 failed)
0m 0.221s (0m 0.204s executing your code)
$ bun --bun cucumber-js
error: "cucumber-js" exited with code 1
error: script "scenarios" exited with code 1
`;
const REAL = failed(EARLIER, 'the file "src/App.tsx" does not contain "onSubmit"');

describe("planningClashOf (FR254 (2))", () => {
  it("names the earlier check, step and file for the real failing output", () => {
    const clashes = planningClashOf(REAL, OWN, ["src/App.tsx"]);
    expect(clashes).toEqual([
      {
        scenario: "Form elements are present without any submit handler logic",
        step: 'the file "src/App.tsx" does not contain "onSubmit"',
        file: "src/App.tsx",
        featureFile: `features/job-${EARLIER}.feature`,
      },
    ]);
  });
  it("is not a clash when the job was not allowed to change the file", () => {
    expect(planningClashOf(REAL, OWN, ["src/main.tsx"])).toBeUndefined();
  });
  it("is not a clash when the failed scenario is this job's own", () => {
    expect(planningClashOf(failed(OWN, 'the file "src/App.tsx" does not contain "onSubmit"'), OWN, ["src/App.tsx"])).toBeUndefined();
  });
  it("is not a clash when another failed step sits beside the absent one", () => {
    const two = REAL.replace(
      "\n1 hook (1 passed)",
      `  2) Page shows # features/job-${EARLIER}.feature:20\n       Then the page contains the text "x" # features/steps/a.steps.ts:3\n           Error: no\n\n1 hook (1 passed)`,
    );
    expect(planningClashOf(two, OWN, ["src/App.tsx"])).toBeUndefined();
  });
  it("reads the does-not-exist form", () => {
    const clashes = planningClashOf(failed(EARLIER, 'the file "src/App.tsx" does not exist'), OWN, ["src/App.tsx"]);
    expect(clashes?.length).toBe(1);
    expect(clashes?.[0].step).toBe('the file "src/App.tsx" does not exist');
  });
  it("is not a clash without a Failed scenarios block", () => {
    expect(planningClashOf("The final_scenarios check failed (exit 1)\nboom", OWN, ["src/App.tsx"])).toBeUndefined();
  });
  it("builds a plain reason that names the check, step and file and keeps the output", () => {
    const reason = planningClashOfReason();
    expect(isPlanningClashReason(reason)).toBe(true);
    expect(reason).toContain("Form elements are present without any submit handler logic");
    expect(reason).toContain('the file "src/App.tsx" does not contain "onSubmit"');
    expect(reason).toContain("src/App.tsx");
    expect(reason).toContain("Failed scenarios:");
    expect(isPlanningClashReason("The final_scenarios check failed")).toBe(false);
  });
});

function planningClashOfReason(): string {
  return planningClashReason(planningClashOf(REAL, OWN, ["src/App.tsx"])!, REAL);
}
