import { describe, it, expect } from "bun:test";
import { RED_RULES, redRule, type RedDecision } from "./redRules";

/** M63zzzzza T1 (FR222, AC221, M63zzzzza-AC1): the one red-stage rules table is well formed and every row can be looked up. */

const DECISIONS: readonly RedDecision[] = ["accept", "reject", "repair", "warn"];

describe("RED_RULES: the one red-stage rules table (FR222)", () => {
  it("has a unique id for every row", () => {
    const ids = RED_RULES.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("gives every row one of the four decisions", () => {
    for (const r of RED_RULES) expect(DECISIONS).toContain(r.decision);
  });

  it("gives every row a non-empty id, module, detects and reason", () => {
    for (const r of RED_RULES) {
      expect(r.id.trim()).not.toBe("");
      expect(r.module.trim()).not.toBe("");
      expect(r.detects.trim()).not.toBe("");
      if (typeof r.reason === "string") expect(r.reason.trim()).not.toBe("");
      else expect(typeof r.reason).toBe("function");
    }
  });

  it("has at least one row for each of redContent, redCrash, redPaths and redTestShape", () => {
    const modules = new Set(RED_RULES.map((r) => r.module));
    for (const m of ["redContent", "redCrash", "redPaths", "redTestShape"]) expect(modules.has(m)).toBe(true);
  });

  it("has at least one row for each of redGate, redGateTypescript and redGatePython", () => {
    const modules = new Set(RED_RULES.map((r) => r.module));
    for (const m of ["redGate", "redGateTypescript", "redGatePython"]) expect(modules.has(m)).toBe(true);
  });

  it("returns each row from a lookup by its id", () => {
    for (const r of RED_RULES) expect(redRule(r.id)).toBe(r);
    expect(redRule("no-such-rule")).toBeUndefined();
  });

  it("has at least one row for each of redEndings, redTaskFileImport, redMissingImport and redRootRender", () => {
    const modules = new Set(RED_RULES.map((r) => r.module));
    for (const m of ["redEndings", "redTaskFileImport", "redMissingImport", "redRootRender"]) expect(modules.has(m)).toBe(true);
  });

  it("has at least one row for each of redUnrenderedProps, redEditCheck and redIsolation", () => {
    const modules = new Set(RED_RULES.map((r) => r.module));
    for (const m of ["redUnrenderedProps", "redEditCheck", "redIsolation"]) expect(modules.has(m)).toBe(true);
  });
});
