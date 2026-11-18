import { describe, it, expect } from "bun:test";
import { RED_RULES, redRule, disputeOpenedFor, disputeFeedback, alreadyDoneGuardRefusedLine, sameFailureReason, type RedDecision } from "./redRules";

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

describe("RED_RULES: the task red stage's decisions in taskRedGreen.ts, jobs.ts and redLock.ts are rows (M63zzzzzb T2)", () => {
  it("has a row with the right decision for each red-stage decision", () => {
    const want: Record<string, RedDecision> = {
      "project-missing": "reject",
      "other-files-changed": "reject",
      "no-test-change": "reject",
      "no-test-change-bounce": "reject",
      "lint-failed": "reject",
      "unit-command-refused": "reject",
      "unit-command-empty": "reject",
      "unit-run-timeout": "reject",
      "passed-at-once": "reject",
      "red-held": "accept",
      "red-unit-failure-wanted": "accept",
      "already-done": "accept",
      "scenarios-clash": "reject",
      "isolation-clash": "reject",
      "refused-edit-send-back": "reject",
      "forced-red-send-back": "reject",
      "out-of-task-checker-fault": "accept",
      "out-of-task-uncertain": "warn",
    };
    for (const [id, decision] of Object.entries(want)) expect(redRule(id)?.decision).toBe(decision);
  });

  it("builds every event detail of the red stage from a row, not a fixed paraphrase", () => {
    for (const id of ["red-held", "already-done", "scenarios-clash", "isolation-clash", "refused-edit-send-back", "forced-red-send-back", "no-test-change-bounce", "out-of-task-checker-fault", "out-of-task-uncertain"]) {
      expect(typeof redRule(id)?.reason).toBe("function");
    }
    expect(redRule("isolation-alone-record")).toBeUndefined();
  });
});

describe("disputeOpenedFor: at most one dispute per task and test path (FR223)", () => {
  const events = [{ kind: "red_test_dispute", detail: sameFailureReason(1, 1, 2, "src/P.test.ts", "boom") }];

  it("is true for the task and path that opened the dispute", () => {
    expect(disputeOpenedFor(events, 1, "src/P.test.ts")).toBe(true);
  });

  it("is false for another task with the same path", () => {
    expect(disputeOpenedFor(events, 2, "src/P.test.ts")).toBe(false);
    expect(disputeOpenedFor(events, 11, "src/P.test.ts")).toBe(false);
  });

  it("is false for the same task with another path or another event kind", () => {
    expect(disputeOpenedFor(events, 1, "src/Q.test.ts")).toBe(false);
    expect(disputeOpenedFor([{ kind: "red_test_dispute_decided", detail: events[0].detail }], 1, "src/P.test.ts")).toBe(false);
  });
});

describe("disputeFeedback: one full stop (FR223)", () => {
  it("does not double the full stop of a reason that ends with one", () => {
    expect(disputeFeedback("a.test.ts", "r", "it can never pass.")).toContain("can never pass. Write a new red test");
    expect(disputeFeedback("a.test.ts", "r", "it can never pass.")).not.toContain("..");
    expect(disputeFeedback("a.test.ts", "r", "it can never pass")).toContain("can never pass. Write a new red test");
  });
});

describe("alreadyDoneGuardRefusedLine (M63zzzzzzn, FR251 (2))", () => {
  it("names the guard's refusal on one line", () => {
    expect(alreadyDoneGuardRefusedLine("Protected test file a.test.ts was changed; it was restored.\n  Out of task: b.ts\n")).toBe(
      "The task's checks were run because an earlier task already wrote one of its files and they all passed, but the file guard refused the change: Protected test file a.test.ts was changed; it was restored. Out of task: b.ts"
    );
  });
});
