import { describe, it, expect } from "bun:test";
import { redContentCheck } from "./redContent";

// FR205 (2): a red test that reads .props from an element of an imported capitalised component that is never rendered is turned down.
const SENTENCE = "the test reads .props from <App />, which is never rendered: an element only holds the props you passed it, so this check can never pass. Render it (for example with @testing-library/react's render) and look for what is on the page.";
const HEAD = `import { test, expect } from "bun:test";
import React from "react";
import App from "./App";
`;

const check = (body: string, head = HEAD) =>
  redContentCheck({
    testFile: "src/App.test.tsx",
    source: `${head}\n${body}`,
    taskFiles: ["src/App.tsx", "package.json"],
    exists: () => true,
  });

describe("FR205 (2): a red test reading .props from an unrendered component is turned down", () => {
  it("turns down the inline form (inline JSX .props)", () => {
    const r = check(`test("h1", () => {\n  expect((<App />).props).toBeTruthy();\n});\n`);
    expect(r.reason).toContain(SENTENCE);
  });

  it("turns down the inline form with props and children", () => {
    const r = check(`test("h1", () => {\n  expect((<App title="x" />).props?.children).toBeTruthy();\n});\n`);
    expect(r.reason).toContain(SENTENCE);
  });

  it("turns down a bound name read with .props (const, optional parentheses)", () => {
    const r = check(`test("h1", () => {\n  const app = (<App />);\n  expect(app.props?.children).toBeTruthy();\n});\n`);
    expect(r.reason).toContain(SENTENCE);
  });

  it("turns down a bound name with no parentheses (let, optional chaining on the name)", () => {
    const r = check(`test("h1", () => {\n  let app = <App />;\n  expect(app?.props).toBeTruthy();\n});\n`);
    expect(r.reason).toContain(SENTENCE);
  });

  it("turns down React.createElement(App) read with .props, inline and bound", () => {
    const inline = check(`test("h1", () => {\n  expect(React.createElement(App, null).props).toBeTruthy();\n});\n`);
    expect(inline.reason).toContain(SENTENCE);
    const bound = check(`test("h1", () => {\n  const el = React.createElement(App);\n  expect(el.props).toBeTruthy();\n});\n`);
    expect(bound.reason).toContain(SENTENCE);
  });

  it("turns down a bare createElement(App) read with .props", () => {
    const r = check(`test("h1", () => {\n  expect(createElement(App).props).toBeTruthy();\n});\n`, `${HEAD}import { createElement } from "react";\n`);
    expect(r.reason).toContain(SENTENCE);
  });

  it("turns down a named import of the component", () => {
    const r = check(`test("h1", () => {\n  expect((<Shell />).props).toBeTruthy();\n});\n`, `import { test, expect } from "bun:test";\nimport { Shell } from "./App";\n`);
    expect(r.reason).toContain(SENTENCE.replace(/<App \/>/g, "<Shell />"));
  });
});

describe("FR205 (2): cases the unrendered-props check leaves alone", () => {
  it("leaves a rendered component alone", () => {
    const r = check(`test("h1", () => {\n  render(<App />);\n  expect(screen.getByRole("heading")).toBeTruthy();\n});\n`, `${HEAD}import { render, screen } from "@testing-library/react";\n`);
    expect(r.reason).toBeNull();
  });

  it("leaves a lower-case HTML element alone", () => {
    const r = check(`test("h1", () => {\n  expect((<div />).props).toBeTruthy();\n  expect(<App />).toBeTruthy();\n});\n`);
    expect(r.reason).toBeNull();
  });

  it("leaves a name that is assigned again alone", () => {
    const r = check(`test("h1", () => {\n  let app = <App />;\n  app = <App title="y" />;\n  expect(app.props).toBeTruthy();\n});\n`);
    expect(r.reason).toBeNull();
  });

  it("leaves a component the test does not import alone", () => {
    const r = check(`test("h1", () => {\n  expect((<Other />).props).toBeTruthy();\n});\n`);
    expect(r.reason).toBeNull();
  });

  it("leaves a .props read on anything else alone", () => {
    const r = check(`test("h1", () => {\n  const config = { props: 1 };\n  expect(config.props).toBe(1);\n  expect(App).toBeTruthy();\n});\n`);
    expect(r.reason).toBeNull();
  });

  it("ignores the same read inside a comment", () => {
    const r = check(`test("h1", () => {\n  // expect((<App />).props).toBeTruthy();\n  expect(App).toBeTruthy();\n});\n`);
    expect(r.reason).toBeNull();
  });
});
