import { describe, it, expect } from "bun:test";
import { readFileSync } from "fs";
import { join } from "path";
import { redContentCheck } from "./redRules";
import { wrapRootRenders } from "./redRootRender";
import { rootRendersWrappedDetail, rootRendersWrappedFeedback, rootRenderReason } from "./redRules";

const fixture = JSON.parse(
  readFileSync(join(import.meta.dir, "../../fixtures/red-tests/tests/2026-11-11T12-22-07-557Z-r61via__1c44f603__t0-a2-2.json"), "utf8"),
) as { text: string };

const head = `import { describe, it, expect } from "bun:test";\nimport { createRoot } from "react-dom/client";\nimport { App } from "./App";\n`;
const body = (inner: string) => `${head}\ndescribe("app", () => {\n  it("renders", () => {\n    const div = document.createElement("div");\n${inner}\n  });\n});\n`;
const count = (s: string, needle: string) => s.split(needle).length - 1;
const IMPORT = 'import { act } from "react";';
const check = (testFile: string, source: string) => redContentCheck({ testFile, source, taskFiles: ["src/App.tsx"], exists: () => false });

describe("wrapRootRenders (FR207 (2))", () => {
  it("wraps a root.render read by innerHTML, imports act once even for two renders", () => {
    const src = body(`    const root = createRoot(div);\n    root.render(<App />);\n    expect(div.innerHTML).toContain("x");\n    root.render(<App />);`);
    const r = wrapRootRenders(src);
    expect(r.uncertain).toBeNull();
    expect(r.wrapped.length).toBe(2);
    expect(r.source).toContain("    act(() => { root.render(<App />); });");
    expect(count(r.source, IMPORT)).toBe(1);
    expect(r.source.indexOf(IMPORT)).toBeGreaterThan(r.source.indexOf('from "./App"'));
  });

  it("wraps a chained createRoot(div).render(...) and the namespace form", () => {
    const a = wrapRootRenders(body(`    createRoot(div).render(<App />);`));
    expect(a.source).toContain("act(() => { createRoot(div).render(<App />); });");
    const b = wrapRootRenders(body(`    const root = ReactDOM.createRoot(div);\n    root.render(\n      <App\n        a={1}\n      />\n    );`));
    expect(b.source).toContain("act(() => { root.render(\n      <App\n        a={1}\n      />\n    ); });");
  });

  it("leaves a render already inside act alone", () => {
    const src = body(`    const root = createRoot(div);\n    act(() => {\n      root.render(<App />);\n    });`);
    const r = wrapRootRenders(src);
    expect(r.source).toBe(src);
    expect(r.wrapped).toEqual([]);
  });

  it("leaves a file with no createRoot alone", () => {
    const src = `import { render } from "@testing-library/react";\nrender(<App />);\n`;
    expect(wrapRootRenders(src).source).toBe(src);
  });

  it("does not duplicate an existing act import", () => {
    const src = `import { act } from "react";\n` + body(`    const root = createRoot(div);\n    root.render(<App />);`);
    const r = wrapRootRenders(src);
    expect(count(r.source, "import { act }")).toBe(1);
    expect(r.source).toContain("act(() => { root.render(<App />); });");
  });

  it("is uncertain, rewriting nothing, for a render used as a value or with unbalanced brackets", () => {
    for (const src of [body(`    const root = createRoot(div);\n    const x = root.render(<App />);`), `${head}const root = createRoot(div);\nroot.render(<App />;\n`]) {
      const r = wrapRootRenders(src);
      expect(r.uncertain).not.toBeNull();
      expect(r.wrapped).toEqual([]);
    }
  });
});

describe("root renders in the red content check (FR207 (2))", () => {
  it("records the wrap, returns the wrapped source and passes an otherwise valid test", () => {
    const src = body(`    const root = createRoot(div);\n    root.render(<App />);\n    expect(div.innerHTML).toContain("x");`);
    const r = check("src/App.test.tsx", src);
    expect(r.reason).toBeNull();
    expect(r.rootRendersWrapped?.length).toBe(1);
    expect(r.source).toContain("act(() => { root.render(<App />); });");
    expect(r.source).toContain(IMPORT);
  });

  it("leaves a non-JS/TS test file alone", () => {
    const src = body(`    const root = createRoot(div);\n    root.render(<App />);`);
    const r = check("src/App.test.py", src);
    expect(r.source).toBe(src);
    expect(r.rootRendersWrapped).toBeUndefined();
  });

  it("turns an uncertain match down with the fixed reason", () => {
    const r = check("src/App.test.tsx", body(`    const root = createRoot(div);\n    const x = root.render(<App />);\n    expect(x).toBeUndefined();`));
    expect(r.reason).toBe("Red stage: src/App.test.tsx: `root.render` in React 18 is asynchronous; wrap it in `act(() => ...)` imported from `react`.");
    expect(r.reason).toBe(rootRenderReason("src/App.test.tsx"));
    expect(r.rootRendersWrapped).toBeUndefined();
  });

  it("the recorded r61via red test: the createRoot render is wrapped, the Testing Library render is not", () => {
    const r = wrapRootRenders(fixture.text);
    expect(r.uncertain).toBeNull();
    expect(r.wrapped.length).toBe(1);
    expect(r.source).toContain("act(() => { root.render(<App />); });");
    expect(r.source).toContain("    render(<App />);\n    expect(screen");
    expect(count(r.source, IMPORT)).toBe(1);
  });
});

describe("root render texts", () => {
  it("the feedback line is fixed", () => {
    expect(rootRendersWrappedFeedback()).toBe("`root.render` in React 18 is asynchronous; it was wrapped in `act(() => ...)` imported from `react`");
  });
  it("the event detail names the task, file and count", () => {
    expect(rootRendersWrappedDetail(2, "a.test.tsx", ["line 3", "line 9"])).toBe("task 2: a.test.tsx: wrapped 2 root render(s) in act");
  });
});
