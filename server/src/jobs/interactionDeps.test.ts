import { describe, it, expect } from "bun:test";
import { readFileSync } from "fs";
import { join } from "path";
import { HAPPY_DOM_VERSION, interactionDepsArgv, listsInteractionDeps, usesInteractionSteps } from "./interactionDeps";

const feature = (...steps: string[]) => `Feature: F\n  Scenario: S\n${steps.map((s) => `    ${s}`).join("\n")}\n`;

describe("usesInteractionSteps", () => {
  it("finds each interaction step with any keyword", () => {
    expect(usesInteractionSteps(feature('When I open the component in "src/App.tsx"'))).toBe(true);
    expect(usesInteractionSteps(feature('Given the file "a" exists', 'And I open the component in "src/App.tsx"'))).toBe(true);
    expect(usesInteractionSteps(feature('When I open the component "Form" in "src/Form.tsx"'))).toBe(true);
    expect(usesInteractionSteps(feature('When I do x', 'But I type "Ada" into "input"'))).toBe(true);
    expect(usesInteractionSteps(feature('When I click "button"'))).toBe(true);
    expect(usesInteractionSteps(feature('When I do x', 'And I click the button with the text "Submit"'))).toBe(true);
  });
  it("does not find other steps", () => {
    expect(usesInteractionSteps(feature('When I look at the project files', 'Then the file "src/a.ts" exists'))).toBe(false);
    expect(usesInteractionSteps("")).toBe(false);
  });
});

describe("listsInteractionDeps", () => {
  const pkg = (o: object) => JSON.stringify(o);
  it("is true when both are listed in devDependencies or dependencies", () => {
    expect(listsInteractionDeps(pkg({ devDependencies: { "happy-dom": "20.12.0", "@happy-dom/global-registrator": "20.12.0" } }))).toBe(true);
    expect(listsInteractionDeps(pkg({ dependencies: { "happy-dom": "1.0.0", "@happy-dom/global-registrator": "1.0.0" } }))).toBe(true);
    expect(listsInteractionDeps(pkg({ dependencies: { "happy-dom": "1" }, devDependencies: { "@happy-dom/global-registrator": "1" } }))).toBe(true);
  });
  it("is false when only one, neither or unreadable", () => {
    expect(listsInteractionDeps(pkg({ devDependencies: { "happy-dom": "20.12.0" } }))).toBe(false);
    expect(listsInteractionDeps(pkg({ devDependencies: { "@happy-dom/global-registrator": "20.12.0" } }))).toBe(false);
    expect(listsInteractionDeps(pkg({}))).toBe(false);
    expect(listsInteractionDeps("not json")).toBe(false);
  });
});

describe("interactionDepsArgv", () => {
  it("adds both packages pinned, matching the server's own pin", () => {
    expect(interactionDepsArgv()).toEqual(["bun", "add", "--dev", "--exact", "happy-dom@20.12.0", "@happy-dom/global-registrator@20.12.0"]);
    const own = JSON.parse(readFileSync(join(import.meta.dir, "../../package.json"), "utf8"));
    expect(own.devDependencies["happy-dom"]).toBe(HAPPY_DOM_VERSION);
    expect(own.devDependencies["@happy-dom/global-registrator"]).toBe(HAPPY_DOM_VERSION);
  });
});
