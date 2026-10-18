import { describe, it, expect, afterAll } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { isLibraryStepRequest, validateLibraryStepRequest } from "./libraryStepReplacement";
import type { PlainStep } from "./scenarios";

/** FR84: validation of a library-step replacement request. */
const dir = mkdtempSync(join(tmpdir(), "lsr-unit-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));
mkdirSync(join(dir, "features/steps"), { recursive: true });
writeFileSync(
  join(dir, "features/steps/a.steps.ts"),
  'import { Given, When } from "@cucumber/cucumber";\n\nGiven("the name {string}", (v: string) => {\n  name = v;\n});\n\nWhen("I greet them", () => {\n  greeting = greet(name);\n});\n'
);
writeFileSync(
  join(dir, "features/steps/a_steps.py"),
  'from behave import given, then, when\n\n\n@when("I greet them")\ndef step_greet(context):\n    context.greeting = 1\n\n\n@then("I greet them")\ndef step_then(context):\n    pass\n'
);
const steps: PlainStep[] = [
  { keyword: "Given", text: 'the name "Ann"', new: false, kind: "given" },
  { keyword: "When", text: "I greet them", new: false, kind: "when" },
];
const ts = { language: "typescript" as const, worktree: dir, preJob: new Set(["features/steps/a.steps.ts"]), steps };
const py = { language: "python" as const, worktree: dir, preJob: new Set(["features/steps/a_steps.py"]), steps };
const req = (step: string, extra: object = {}) => ({ replace_library_step: { step, reason: "because", code: "NEW", ...extra } });

describe("validateLibraryStepRequest", () => {
  it("recognises a replacement request reply", () => {
    expect(isLibraryStepRequest(req("x"))).toBe(true);
    expect(isLibraryStepRequest({ files: [] })).toBe(false);
    expect(isLibraryStepRequest(undefined)).toBe(false);
  });

  it("TypeScript: keyword optional; old_code is the definition up to the next one", () => {
    for (const step of ["When I greet them", "I greet them"]) {
      const r = validateLibraryStepRequest(req(step), ts);
      expect(r.ok).toBe(true);
      if (r.ok) {
        expect(r.request).toMatchObject({ step, pattern: "I greet them", where: "features/steps/a.steps.ts", reason: "because", new_code: "NEW" });
        expect(r.request.old_code).toBe('When("I greet them", () => {\n  greeting = greet(name);\n});');
      }
    }
    const given = validateLibraryStepRequest(req('Given the name "Ann"'), ts);
    expect(given.ok && given.request.old_code).toBe('Given("the name {string}", (v: string) => {\n  name = v;\n});');
  });

  it("Python: matches under the step's own keyword and starts at the decorator line", () => {
    const r = validateLibraryStepRequest(req("When I greet them"), py);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.request.old_code).toBe('@when("I greet them")\ndef step_greet(context):\n    context.greeting = 1');
  });

  it("rejects a step the scenarios do not use, a step not in the library, and empty fields", () => {
    const unused = validateLibraryStepRequest(req("When I leave"), ts);
    expect(unused.ok).toBe(false);
    const notLibrary = validateLibraryStepRequest(req("When I greet them"), { ...ts, preJob: new Set<string>() });
    expect(notLibrary.ok).toBe(false);
    for (const bad of [{ step: "" }, { reason: " " }, { code: "" }, { code: 5 }]) {
      expect(validateLibraryStepRequest(req("When I greet them", bad), ts).ok).toBe(false);
    }
    expect(validateLibraryStepRequest({ replace_library_step: "x" }, ts).ok).toBe(false);
  });
});
