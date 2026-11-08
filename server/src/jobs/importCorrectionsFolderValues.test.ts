import { describe, expect, it } from "bun:test";
import { correctStepFileWorldValues } from "./importCorrections";
import { findStepTraps } from "./stepTraps";

const F = "features/steps/x.steps.ts";
const ts = (content: string, path = F) => [{ path, content }];
const FEATURE = `Feature: Folders\n  Scenario: Read\n    When I read the folder\n`;

describe("M63zzl-AC2: folder-like this.<name> values nothing sets become process.cwd()", () => {
  it("M63zzl-AC2 rewrites unset this.featuresDir, this.projectDir and this.rootPath, one record each with the name in the detail", () => {
    const input = `When("a", function () {\n  const a = this.featuresDir;\n  const b = this.projectDir;\n  const c = this.rootPath;\n});\n`;
    const r = correctStepFileWorldValues(ts(input));
    expect(r.files[0].content).toBe(`When("a", function () {\n  const a = process.cwd();\n  const b = process.cwd();\n  const c = process.cwd();\n});\n`);
    expect(r.corrections.map((c) => [c.file, c.kind, c.detail])).toEqual([
      [F, "world_value_to_cwd", "this.featuresDir is never set, so it is now process.cwd()"],
      [F, "world_value_to_cwd", "this.projectDir is never set, so it is now process.cwd()"],
      [F, "world_value_to_cwd", "this.rootPath is never set, so it is now process.cwd()"],
    ]);
  });

  it("M63zzl-AC2 matches the other folder suffixes case-insensitively (workDir, baseFolder, cwd, projectDirectory)", () => {
    const input = `When("a", function () {\n  return [this.workDir, this.baseFolder, this.toolCwd, this.projectDirectory];\n});\n`;
    const r = correctStepFileWorldValues(ts(input));
    expect(r.files[0].content).toBe(`When("a", function () {\n  return [process.cwd(), process.cwd(), process.cwd(), process.cwd()];\n});\n`);
    expect(r.corrections.map((c) => c.detail)).toEqual([
      "this.workDir is never set, so it is now process.cwd()",
      "this.baseFolder is never set, so it is now process.cwd()",
      "this.toolCwd is never set, so it is now process.cwd()",
      "this.projectDirectory is never set, so it is now process.cwd()",
    ]);
  });

  it("M63zzl-AC2 keeps projectRoot to exactly one record, labelled this.projectRoot, however often it is read", () => {
    const input = `When("a", function () {\n  const a = this.projectRoot;\n  const b = this.projectRoot + "/x";\n});\n`;
    const r = correctStepFileWorldValues(ts(input));
    expect(r.files[0].content).toBe(`When("a", function () {\n  const a = process.cwd();\n  const b = process.cwd() + "/x";\n});\n`);
    expect(r.corrections.map((c) => c.detail)).toEqual(["this.projectRoot is never set, so it is now process.cwd()"]);
  });

  it("M63zzl-AC2 leaves a folder-like name alone when a step, a Before hook, a world constructor or an existing step file sets it", () => {
    const read = `When("a", function () { return this.featuresDir; });\n`;
    const setters = [
      `Given("s", function () { this.featuresDir = "/x"; });\n`,
      `Before(function () { this.featuresDir = "/x"; });\n`,
      `class W {\n  constructor() {\n    this.featuresDir = "/x";\n  }\n}\nsetWorldConstructor(W);\n`,
    ];
    for (const setter of setters) {
      const files = ts(`${setter}${read}`);
      const r = correctStepFileWorldValues(files);
      expect(r.files[0]).toBe(files[0]);
      expect(r.corrections).toEqual([]);
    }
    const files = ts(read);
    const r = correctStepFileWorldValues(files, [{ path: "features/steps/old.steps.ts", text: `Before(function () { this.featuresDir = "/x"; });\n` }]);
    expect(r.files[0]).toBe(files[0]);
    expect(r.corrections).toEqual([]);
  });

  it("M63zzl-AC2 matches whole property names only: a set projectDir does not cover projectDirectory, and a set projectDir is left alone", () => {
    const input = `Before(function () { this.projectDir = "/x"; });\nWhen("a", function () {\n  return [this.projectDir, this.projectDirectory];\n});\n`;
    const r = correctStepFileWorldValues(ts(input));
    expect(r.files[0].content).toBe(`Before(function () { this.projectDir = "/x"; });\nWhen("a", function () {\n  return [this.projectDir, process.cwd()];\n});\n`);
    expect(r.corrections.map((c) => c.detail)).toEqual(["this.projectDirectory is never set, so it is now process.cwd()"]);
  });

  it("M63zzl-AC2 leaves a non-folder never-set name alone, and findStepTraps still reports it as trap (6)", () => {
    const text = `When("a", function () {\n  return this.count;\n});\n`;
    const files = ts(text);
    const r = correctStepFileWorldValues(files);
    expect(r.files[0]).toBe(files[0]);
    expect(r.corrections).toEqual([]);
    const traps = findStepTraps({ language: "typescript", files: [{ path: F, text }], featureTexts: [FEATURE], libraryFiles: [] });
    expect(traps.filter((t) => t.trap === 6).map((t) => t.detail)).toEqual(["this.count is read but never set; use process.cwd() for the project folder"]);
  });

  it("M63zzl-AC2 leaves folder-like names inside strings and comments alone", () => {
    const input = `// this.featuresDir is read below\nWhen("a", function () {\n  const s = "this.featuresDir";\n  /* this.rootPath */\n});\n`;
    const files = ts(input);
    const r = correctStepFileWorldValues(files);
    expect(r.files[0]).toBe(files[0]);
    expect(r.corrections).toEqual([]);
  });

  it("M63zzl-AC2 leaves a method call named like a folder alone, because rewriting it would break the call", () => {
    const input = `When("a", function () {\n  return this.rootPath();\n});\n`;
    const files = ts(input);
    const r = correctStepFileWorldValues(files);
    expect(r.files[0]).toBe(files[0]);
    expect(r.corrections).toEqual([]);
  });

  it("M63zzl-AC2 leaves a Python file that mentions self.features_dir or this.featuresDir alone", () => {
    const files = [{ path: "features/steps/x.py", content: "x = self.features_dir\ny = this.featuresDir\n" }];
    const r = correctStepFileWorldValues(files);
    expect(r.files[0]).toBe(files[0]);
    expect(r.corrections).toEqual([]);
  });
});
