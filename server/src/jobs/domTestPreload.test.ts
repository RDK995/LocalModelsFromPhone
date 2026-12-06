import { describe, it, expect, afterAll } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { DOM_TEST_PRELOAD_FILE, DOM_TEST_PRELOAD_SOURCE, needsDomTestPreload, setDomTestPreload } from "./domTestPreload";

/** FR184 (1), (2), (4) and AC183 (a), (b), (c): the DOM test preload set-up and its detection. */

const base = mkdtempSync(join(tmpdir(), "dom-test-preload-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));
let n = 0;

function worktreeWith(files: Record<string, string> = {}): string {
  const dir = join(base, `w${n++}`);
  mkdirSync(dir, { recursive: true });
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, name)), { recursive: true });
    writeFileSync(join(dir, name), text);
  }
  return dir;
}
const read = (dir: string, name: string) => readFileSync(join(dir, name), "utf-8");
const PRELOAD_LINE = 'preload = ["./test/happydom.ts"]';

describe("M63zzzn-AC1: setDomTestPreload", () => {
  it("M63zzzn-AC1: missing bunfig.toml gets the exact [test] file and the exact preload file", () => {
    expect(DOM_TEST_PRELOAD_FILE).toBe("test/happydom.ts");
    expect(DOM_TEST_PRELOAD_SOURCE).toBe('import { GlobalRegistrator } from "@happy-dom/global-registrator";\n\nGlobalRegistrator.register();\n');
    const dir = worktreeWith();
    expect(setDomTestPreload(dir)).toEqual({ kind: "set", set: ["bunfig.toml", "test/happydom.ts"] });
    expect(read(dir, "bunfig.toml")).toBe('[test]\npreload = ["./test/happydom.ts"]\n');
    expect(read(dir, "test/happydom.ts")).toBe(DOM_TEST_PRELOAD_SOURCE);
  });

  it("M63zzzn-AC1: a bunfig.toml with other settings and no [test] keeps every line and appends [test]", () => {
    const original = "telemetry = false\n\n[install]\nexact = true\n";
    const dir = worktreeWith({ "bunfig.toml": original });
    expect(setDomTestPreload(dir)).toEqual({ kind: "set", set: ["bunfig.toml", "test/happydom.ts"] });
    expect(read(dir, "bunfig.toml")).toBe(original + "\n[test]\npreload = [\"./test/happydom.ts\"]\n");
  });

  it("M63zzzn-AC1: an empty bunfig.toml gets only the [test] table", () => {
    const dir = worktreeWith({ "bunfig.toml": "" });
    expect(setDomTestPreload(dir).kind).toBe("set");
    expect(read(dir, "bunfig.toml")).toBe('[test]\npreload = ["./test/happydom.ts"]\n');
  });

  it("M63zzzn-AC1: a [test] table with coverage and no preload keeps coverage and inserts preload after the header", () => {
    const dir = worktreeWith({ "bunfig.toml": "[test]\ncoverage = true\n" });
    expect(setDomTestPreload(dir)).toEqual({ kind: "set", set: ["bunfig.toml", "test/happydom.ts"] });
    expect(read(dir, "bunfig.toml")).toBe('[test]\npreload = ["./test/happydom.ts"]\ncoverage = true\n');
  });

  it("M63zzzn-AC1: an existing one-line preload list gets the helper appended and keeps its entries", () => {
    const dir = worktreeWith({ "bunfig.toml": '[test]\npreload = ["./setup.ts"]\n' });
    expect(setDomTestPreload(dir)).toEqual({ kind: "set", set: ["bunfig.toml", "test/happydom.ts"] });
    expect(read(dir, "bunfig.toml")).toBe('[test]\npreload = ["./setup.ts", "./test/happydom.ts"]\n');
  });

  it("M63zzzn-AC1: a preload list that already names the helper leaves bunfig.toml unchanged", () => {
    const original = `[test]\n${PRELOAD_LINE}  # keep\n`;
    const dir = worktreeWith({ "bunfig.toml": original });
    expect(setDomTestPreload(dir)).toEqual({ kind: "set", set: ["test/happydom.ts"] });
    expect(read(dir, "bunfig.toml")).toBe(original);
  });

  it("M63zzzn-AC1: a second call after set returns unchanged and changes no byte", () => {
    const dir = worktreeWith({ "bunfig.toml": "[install]\nexact = true\n" });
    expect(setDomTestPreload(dir).kind).toBe("set");
    const bunfig = read(dir, "bunfig.toml");
    const helper = read(dir, "test/happydom.ts");
    expect(setDomTestPreload(dir)).toEqual({ kind: "unchanged" });
    expect(read(dir, "bunfig.toml")).toBe(bunfig);
    expect(read(dir, "test/happydom.ts")).toBe(helper);
  });

  it("M63zzzn-AC1: an existing test/happydom.ts is never overwritten", () => {
    const dir = worktreeWith({ "test/happydom.ts": "// my own setup\n" });
    expect(setDomTestPreload(dir)).toEqual({ kind: "set", set: ["bunfig.toml"] });
    expect(read(dir, "test/happydom.ts")).toBe("// my own setup\n");
    expect(read(dir, "bunfig.toml")).toBe('[test]\npreload = ["./test/happydom.ts"]\n');
  });

  const notSetCases: Array<[string, string, string]> = [
    ["a string preload value", '[test]\npreload = "./setup.ts"\n', "not a plain one-line list"],
    ["a multi-line preload list", '[test]\npreload = [\n  "./setup.ts",\n]\n', "not a plain one-line list"],
    ["two [test] tables", "[test]\ncoverage = true\n\n[test]\nbail = 1\n", "more than one [test] table"],
    ["dotted test keys at top level", "test.coverage = true\n", "dotted keys"],
  ];
  for (const [label, original, reasonPart] of notSetCases) {
    it(`M63zzzn-AC1: ${label} is not_set with a reason, and no file is written`, () => {
      const dir = worktreeWith({ "bunfig.toml": original });
      const result = setDomTestPreload(dir);
      expect(result.kind).toBe("not_set");
      if (result.kind === "not_set") expect(result.reason).toContain(reasonPart);
      expect(read(dir, "bunfig.toml")).toBe(original);
      expect(existsSync(join(dir, "test/happydom.ts"))).toBe(false);
    });
  }

  it("M63zzzn-AC1: a bunfig.toml that cannot be read is not_set with a reason, and no file is written", () => {
    const dir = worktreeWith();
    mkdirSync(join(dir, "bunfig.toml"));
    const result = setDomTestPreload(dir);
    expect(result.kind).toBe("not_set");
    if (result.kind === "not_set") expect(result.reason.length).toBeGreaterThan(0);
    expect(existsSync(join(dir, "test/happydom.ts"))).toBe(false);
  });
});

describe("M63zzzn-AC1: needsDomTestPreload", () => {
  const trueCases = [
    'import { render } from "@testing-library/react";',
    'import { createRoot } from "react-dom/client";',
    'const m = await import("react-dom/client");',
    'const { render } = require("@testing-library/react");',
    "import userEvent from '@testing-library/user-event'",
    'import ReactDOM from "react-dom";',
    'import * as n from "react-dom";',
    'import "react-dom";',
    'export { default } from "@testing-library/react";',
    "const x = require(`react-dom/server`);",
  ];
  for (const source of trueCases) {
    it(`M63zzzn-AC1: true for ${source}`, () => {
      expect(needsDomTestPreload(source)).toBe(true);
    });
  }

  const falseCases = [
    '// import { render } from "@testing-library/react";',
    '/* require("react-dom") */',
    'const s = "@testing-library/react";',
    'it("react-dom/client works", () => {});',
    'it("uses @testing-library/react", () => {});',
    'import React from "react";',
    'import x from "react-dom-extra";',
    'import y from "@testing-library";',
    'const name = "react-dom";',
    'const url = "http://x"; // import z from "react-dom"',
  ];
  for (const source of falseCases) {
    it(`M63zzzn-AC1: false for ${source}`, () => {
      expect(needsDomTestPreload(source)).toBe(false);
    });
  }

  it("M63zzzn-AC1: does not change its input", () => {
    const source = 'import { render } from "@testing-library/react";\n';
    const before = source;
    needsDomTestPreload(source);
    expect(source).toBe(before);
  });
});

describe("M63zzzn-AC2: fixture run of the run 44zbdm red test", () => {
  // Verbatim copy of .harness/tasks/M63zzzn-44zbdm-App.test.tsx.txt (run 44zbdm's red test).
  const RED_TEST = `import { describe, it, expect } from "bun:test";
import { render } from "@testing-library/react";
import App from "./App";

describe("App component", () => {
  it("renders header, input, and button", () => {
    const { getByRole, getByText } = render(<App />);

    // Check for h1 (header)
    expect(getByText(/App/i)).toBeInTheDocument();

    // Check for input
    const input = getByRole("textbox");
    expect(input).toBeInTheDocument();

    // Check for button
    const button = getByRole("button", { name: /Clear/i });
    expect(button).toBeInTheDocument();
  });

  it("clears input on submit", () => {
    const { getByRole } = render(<App />);
    const input = getByRole("textbox") as HTMLInputElement;
    const button = getByRole("button", { name: /Clear/i }) as HTMLButtonElement;

    // Simulate typing
    input.value = "Test Value";
    input.dispatchEvent(new Event("change", { bubbles: true }));

    // Click the clear button (assuming it submits or triggers on click)
    // For a standard form submit, we might need to trigger form submission
    // But the prompt says "on submit", which usually implies Enter key or button click
    // Let's assume the button itself clears it for simplicity if no form is used
    // Or if it's a form, clicking the button submits.
    // Let's test if the input value changes to empty after interaction.
    // Since we don't have the implementation, we'll just check the structure first.
    // A robust test would be:
    expect(input.value).toBe("");

    // Actually, let's simulate the clear action properly if possible.
    // If the button is type="submit", clicking it submits the form.
    // We need to wrap App in a form for standard submit behavior or use onClick.
    // Let's stick to structural checks for now as per "scenarios" requirement,
    // but since I can't write the component, I will write a test that FAILS
    // because the component doesn't exist yet.
  });
});
`;
  // The plain variant keeps only the run's first test (the second sets input.value and expects "", which the fixture App cannot do).
  const FIRST_TEST_END = RED_TEST.indexOf('  it("clears input');
  const PLAIN_TEST = RED_TEST.slice(0, FIRST_TEST_END).replace(/\.toBeInTheDocument\(\)/g, ".toBeTruthy()") + "});\n";
  const APP = 'export default function App() { return (<div><h1>App</h1><input type="text" /><button>Clear</button></div>); }\n';

  function fixture(): string {
    const dir = join(base, `fixture${n++}`);
    mkdirSync(join(dir, "src"), { recursive: true });
    writeFileSync(join(dir, "package.json"), '{"name":"fixture","type":"module"}\n');
    writeFileSync(join(dir, "src/App.tsx"), APP);
    writeFileSync(join(dir, "src/App.test.tsx"), RED_TEST);
    writeFileSync(join(dir, "src/AppPlain.test.tsx"), PLAIN_TEST);
    symlinkSync(join(import.meta.dir, "../../node_modules"), join(dir, "node_modules"));
    return dir;
  }
  function runBun(dir: string, file: string) {
    const proc = Bun.spawnSync([process.execPath, "test", file], { cwd: dir, timeout: 60000, stdout: "pipe", stderr: "pipe" });
    return { exitCode: proc.exitCode, output: proc.stdout.toString() + proc.stderr.toString() };
  }

  it("M63zzzn-AC2: without the preload the run reports document is not defined", () => {
    const dir = fixture();
    const { output } = runBun(dir, "src/App.test.tsx");
    expect(output).toContain("document is not defined");
  }, 120000);

  it("M63zzzn-AC2: with the helper set up the run no longer reports document is not defined", () => {
    const dir = fixture();
    expect(setDomTestPreload(dir).kind).toBe("set");
    const { output } = runBun(dir, "src/App.test.tsx");
    expect(output).not.toContain("document is not defined");
  }, 120000);

  it("M63zzzn-AC2: with the helper set up the plain variant exits 0", () => {
    const dir = fixture();
    expect(setDomTestPreload(dir).kind).toBe("set");
    const { exitCode } = runBun(dir, "src/AppPlain.test.tsx");
    expect(exitCode).toBe(0);
  }, 120000);
});
