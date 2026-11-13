import { describe, it, expect } from "bun:test";
import { pathsCorrectedDetail, pathsCorrectedFeedback } from "./redRules";

const fixes = [
  { before: "resolve(import.meta.dir, '..', 'a.ts')", after: "resolve(import.meta.dir, 'a.ts')" },
  { before: "join(__dirname, '../b.ts')", after: "join(__dirname, 'b.ts')" },
];

describe("paths corrected wording (FR189 (3))", () => {
  it("the detail names the task number, the test file and each before -> after", () => {
    const d = pathsCorrectedDetail(2, "x.test.ts", fixes);
    expect(d).toContain("task 2");
    expect(d).toContain("x.test.ts");
    expect(d).toContain(`${fixes[0].before} -> ${fixes[0].after}`);
    expect(d).toContain(`${fixes[1].before} -> ${fixes[1].after}`);
  });

  it("the feedback says the server changed the paths because they pointed outside the project", () => {
    const f = pathsCorrectedFeedback("x.test.ts", fixes);
    expect(f).toContain("The server changed x.test.ts");
    expect(f).toContain(`${fixes[0].before} now reads ${fixes[0].after}`);
    expect(f).toContain("pointed outside the project");
  });
});
