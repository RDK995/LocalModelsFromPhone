import { describe, it, expect } from "bun:test";
import { commandSettledCandidates, givenFilePaths, scenarioFilePaths } from "./settledCommandScenarios";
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

describe("M63zzzg scenarioFilePaths", () => {
  it("M63zzzg-AC1 finds quoted paths in a Given, a When and a Then new_step", () => {
    const scenario = {
      given: [{ new_step: 'the file "src/main.tsx" exists' }],
      when: [{ new_step: 'the user opens "src/App.tsx"' }],
      then: [{ new_step: "the page shows 'package.json'" }],
    } as any;
    expect(scenarioFilePaths(scenario)).toEqual(["src/main.tsx", "src/App.tsx", "package.json"]);
  });
  it("M63zzzg-AC1 counts the arguments of a library-phrase step", () => {
    const scenario = {
      given: [],
      when: [],
      then: [{ phrase: "the file {string} exists", args: ["src/App.tsx"] }],
    } as any;
    expect(scenarioFilePaths(scenario)).toEqual(["src/App.tsx"]);
  });
  it("M63zzzg-AC1 skips words with spaces, words containing :// and words with no / and no extension", () => {
    const scenario = {
      given: [{ new_step: 'the link "https://example.com/a.js" and the "hello" and "a b/c.ts"' }],
      when: [{ new_step: 'it reads "a file.ts"' }],
      then: [{ new_step: 'it shows "README"' }],
    } as any;
    expect(scenarioFilePaths(scenario)).toEqual([]);
  });
  it("M63zzzg-AC1 lists a repeated path once", () => {
    const scenario = {
      given: [{ new_step: 'the file "src/App.tsx" exists' }],
      when: [{ phrase: "the file {string} is read", args: ["src/App.tsx"] }],
      then: [{ new_step: 'the file "src/App.tsx" has a title' }],
    } as any;
    expect(scenarioFilePaths(scenario)).toEqual(["src/App.tsx"]);
  });
  it("M63zzzg-AC1 givenFilePaths still returns [] when the paths are only in When and Then", () => {
    const scenario = {
      given: [{ new_step: "the project is set up" }],
      when: [{ new_step: 'the file "src/App.tsx" is read' }],
      then: [{ new_step: 'the file "src/App.tsx" exists' }],
    } as any;
    expect(givenFilePaths(scenario)).toEqual([]);
  });
});
