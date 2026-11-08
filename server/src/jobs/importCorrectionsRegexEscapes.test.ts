import { describe, expect, it } from "bun:test";
import { correctStepFileImports } from "./importCorrections";

const ts = (content: string, path = "features/steps/x.steps.ts") => [{ path, content }];
const B = "\\";

describe("M63zzl-AC1 doubled regex escapes in new RegExp literals (FR158 part 1)", () => {
  it("M63zzl-AC1 doubles lost escapes in a template literal and a quoted string, one record each", () => {
    const input = "const a = new RegExp(`import" + B + "s+.*?" + B + "s+from`);\nconst b = new RegExp(\"" + B + "d+" + B + "." + B + "w" + B + "b\");\n";
    const r = correctStepFileImports(ts(input));
    const D = B + B;
    expect(r.files[0].content).toBe(
      "const a = new RegExp(`import" + D + "s+.*?" + D + "s+from`);\nconst b = new RegExp(\"" + D + "d+" + D + "." + D + "w" + D + "b\");\n",
    );
    const recs = r.corrections.filter((c) => c.kind === "regex_escape_doubled");
    expect(recs.length).toBe(2);
    for (const rec of recs) {
      expect(rec.file).toBe("features/steps/x.steps.ts");
      expect(rec.kind).toBe("regex_escape_doubled");
    }
    expect(recs[0].detail).toContain("new RegExp(`import" + B + "s+.*?" + B + "s+from`)");
    expect(recs[0].detail).toContain("lost 2 regex escape(s)");
    expect(recs[1].detail).toContain("new RegExp(\"" + B + "d+" + B + "." + B + "w" + B + "b\")");
    expect(recs[1].detail).toContain("lost 4 regex escape(s)");
  });

  it("M63zzl-AC1 leaves other escapes, doubled escapes and substitutions alone", () => {
    const input = "const a = new RegExp(`a" + B + "n" + B + "$" + D2() + "s${x" + B + "d}" + B + "u0041" + B + "x41`);\n";
    function D2() { return B + B; }
    const r = correctStepFileImports(ts(input));
    expect(r.files[0].content).toBe(input);
    expect(r.corrections.length).toBe(0);
  });

  it("M63zzl-AC1 corrects only the literal when a plus follows", () => {
    const input = 'new RegExp("\\s" + x + "\\d")';
    const r = correctStepFileImports(ts(input));
    expect(r.files[0].content).toBe('new RegExp("\\\\s" + x + "\\d")');
  });

  it("M63zzl-AC1 leaves regex literals, variables, comments and strings holding new RegExp( alone, same object", () => {
    const input = [
      "const a = /" + B + "s+/;",
      "const b = new RegExp(pattern);",
      "// new RegExp(\"" + B + "d\")",
      "const c = 'new RegExp(\"" + B + "d\")';",
      "/* new RegExp('" + B + "w') */",
      "",
    ].join("\n");
    const files = ts(input);
    const r = correctStepFileImports(files);
    expect(r.files[0]).toBe(files[0]);
    expect(r.corrections.length).toBe(0);
  });

  it("M63zzl-AC1 leaves a Python file alone", () => {
    const files = ts('x = new RegExp("' + B + 'd+")', "features/steps/x.py");
    const r = correctStepFileImports(files);
    expect(r.files[0]).toBe(files[0]);
  });

  it("M63zzl-AC1 leaves a TypeScript file with no new RegExp( byte for byte, same object, no records", () => {
    const files = ts("const a = /" + B + "d+/;\nconst s = \"" + B + "s" + B + "n\";\nconst r = RegExp;\n");
    const r = correctStepFileImports(files);
    expect(r.files[0]).toBe(files[0]);
    expect(r.corrections.filter((c) => c.kind === "regex_escape_doubled").length).toBe(0);
  });

  it("M63zzl-AC1 does not double inside a substitution holding a string or template with a brace", () => {
    const inputs = [
      "new RegExp(`${ \"}" + B + "d\" }`);\n",
      "new RegExp(`${ '{" + B + "d' }`);\n",
      "new RegExp(`${ `}${\"" + B + "d\"}` }`);\n",
    ];
    for (const input of inputs) {
      const files = ts(input);
      const r = correctStepFileImports(files);
      expect(r.files[0]).toBe(files[0]);
      expect(r.corrections.length).toBe(0);
    }
  });

  it("M63zzl-AC1 doubles outside a substitution that holds a brace string", () => {
    const input = "new RegExp(`${ \"}\" }" + B + "d`);\n";
    const r = correctStepFileImports(ts(input));
    expect(r.files[0].content).toBe("new RegExp(`${ \"}\" }" + B + B + "d`);\n");
    expect(r.corrections.length).toBe(1);
  });

  it("M63zzl-AC1 corrects a literal that follows a comment inside the parentheses", () => {
    const input = "new RegExp(/*c*/ \"" + B + "d\");\n";
    const r = correctStepFileImports(ts(input));
    expect(r.files[0].content).toBe("new RegExp(/*c*/ \"" + B + B + "d\");\n");
  });
});
