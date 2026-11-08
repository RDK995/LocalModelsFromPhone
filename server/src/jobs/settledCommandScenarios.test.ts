import { describe, it, expect } from "bun:test";
import { commandSettledCandidates, givenFilePaths } from "./settledCommandScenarios";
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

describe("M63zzk givenFilePaths", () => {
  const sc = (...given: any[]) => ({ given }) as any;
  it("finds several quoted paths in one new step", () => {
    expect(givenFilePaths(sc({ new_step: 'the project contains "src/main.tsx" and "src/App.tsx"' }))).toEqual(["src/main.tsx", "src/App.tsx"]);
  });
  it("finds a bare file name with an extension and single-quoted paths", () => {
    expect(givenFilePaths(sc({ new_step: "a file 'package.json' and \"README.md\"" }))).toEqual(["package.json", "README.md"]);
  });
  it("uses the arguments of a library-phrase step", () => {
    expect(givenFilePaths(sc({ phrase: "the file {string} exists", args: ["src/a.ts"] }))).toEqual(["src/a.ts"]);
  });
  it("ignores steps naming no file, plain quoted words and quoted sentences", () => {
    expect(givenFilePaths(sc({ new_step: 'the project is set up with "hello" and "a b/c.d"' }))).toEqual([]);
  });
});
