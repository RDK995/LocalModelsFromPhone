import { describe, it, expect } from "bun:test";
import { commandSettledCandidates } from "./settledCommandScenarios";
import type { ProposedScenario } from "./scenarios";

const sc = (name: string, when: string, then: string, label: "new" | "keeps_working" = "new"): ProposedScenario => ({
  name,
  label,
  given: [],
  when: [{ new_step: when }],
  then: [{ new_step: then }],
});

describe("M63zzj commandSettledCandidates", () => {
  it("recognises a typecheck / lint / build When with a success-only Then", () => {
    const got = commandSettledCandidates([
      sc("a", "the project's typecheck command runs", "it succeeds"),
      sc("b", "I run the type-check", "it exits with a zero code"),
      sc("c", "the lint command runs", "it reports no errors"),
      sc("d", "the build runs", "it passes"),
    ]);
    expect(got).toEqual([
      { name: "a", command: "typecheck" },
      { name: "b", command: "typecheck" },
      { name: "c", command: "lint" },
      { name: "d", command: "build" },
    ]);
  });
  it("skips other forms", () => {
    expect(
      commandSettledCandidates([
        sc("render", "the component renders", "it succeeds"),
        sc("output", "the typecheck command runs", 'it prints "ok"'),
        sc("label", "the typecheck command runs", "it succeeds", "keeps_working"),
        sc("other", "the typecheck command runs", "the page looks right"),
      ])
    ).toEqual([]);
  });
});
