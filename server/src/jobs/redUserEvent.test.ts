import { describe, it, expect, afterAll } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { awaitUserEvents } from "./redUserEvent";
import { redContentCheck, ruleFeedback, ruleReason } from "./redRules";
import { setDomTestPreload, setRtlCleanupPreload } from "./domTestPreload";

/** M63zzzzzzp-AC1 (FR253 (1), (4)): a floating user-event call is awaited at red, or the test is turned down. */

const fixtureText = (name: string): string =>
  (JSON.parse(readFileSync(join(import.meta.dir, `../../fixtures/red-tests/tests/${name}.json`), "utf8")) as { text: string }).text;
const FLOATING = fixtureText("2026-11-18T04-37-26-380Z-1j656t__fa18533d__t0-a1");
const AWAITED = fixtureText("2026-11-09T20-40-12-856Z-44zbdm__eaf552a4__t0-a3");
const check = (source: string) => redContentCheck({ testFile: "src/App.test.tsx", source, taskFiles: ["src/App.tsx"], exists: () => false });

const IMPORTS = `import { expect, test } from "bun:test";\nimport { render, screen } from "@testing-library/react";\nimport userEvent from "@testing-library/user-event";\nimport { App } from "./App";\n`;
const FIXED_REASON = "Red stage: src/App.test.tsx: a `@testing-library/user-event` call cannot be awaited with certainty; call it directly inside the `test(...)` or `it(...)` callback and `await` it.";

describe("awaitUserEvents (FR253 (1))", () => {
  it("M63zzzzzzp-AC1: the recorded red test: both user.click calls are awaited and their callbacks made async", () => {
    const r = awaitUserEvents(FLOATING);
    expect(r.uncertain).toBeNull();
    expect(r.awaited.length).toBe(2);
    expect(r.awaited.every((a) => /^line \d+$/.test(a))).toBe(true);
    expect(r.source.split("await user.click(button);").length - 1).toBe(2);
    expect(r.source).toContain('test("Clicking submit button displays a success message", async () => {');
    expect(r.source).toContain('test("Success message appears after the submit button in DOM order", async () => {');
    // the other tests are untouched
    expect(r.source).toContain('test("App displays a static header element", () => {');
    expect(r.source).toContain('test("App has a submit button", () => {');
    expect(r.source.split("async").length - 1).toBe(2);
  });

  it("M63zzzzzzp-AC1: the already-awaited recorded test and a file with no user-event import come back byte-identical", () => {
    const a = awaitUserEvents(AWAITED);
    expect(a.source).toBe(AWAITED);
    expect(a.awaited).toEqual([]);
    expect(a.uncertain).toBeNull();
    const plain = `import { test } from "bun:test";\ntest("x", () => {\n  user.click(button);\n});\n`;
    const p = awaitUserEvents(plain);
    expect(p.source).toBe(plain);
    expect(p.awaited).toEqual([]);
    expect(p.uncertain).toBeNull();
  });

  it("awaits the default import used directly, a namespace import, and function callbacks", () => {
    const direct = `${IMPORTS}it("a", function () {\n  userEvent.click(screen.getByRole("button"));\n});\n`;
    const d = awaitUserEvents(direct);
    expect(d.source).toContain('it("a", async function () {');
    expect(d.source).toContain('  await userEvent.click(screen.getByRole("button"));');
    const ns = `import * as ue from "@testing-library/user-event";\nimport { test } from "bun:test";\ntest("b", () => {\n  const u = ue.default.setup();\n  u.type(x, "hi");\n});\n`;
    expect(awaitUserEvents(ns).uncertain).toBeNull();
    const ns2 = `import * as ue from "@testing-library/user-event";\nimport { test } from "bun:test";\ntest("b", () => {\n  const u = ue.setup();\n  u.type(x, "hi");\n});\n`;
    const r = awaitUserEvents(ns2);
    expect(r.source).toContain("  await u.type(x, \"hi\");");
    expect(r.source).toContain('test("b", async () => {');
  });

  it("leaves return-ed calls, already-async callbacks and calls in comments or strings alone", () => {
    const src = `${IMPORTS}test("a", async () => {\n  const user = userEvent.setup();\n  // user.click(a);\n  const s = "user.click(b)";\n  await user.click(c);\n  return user.type(d, "x");\n});\n`;
    const r = awaitUserEvents(src);
    expect(r.source).toBe(src);
    expect(r.awaited).toEqual([]);
  });

  it("only touches user-event receivers, not other objects with the same method names", () => {
    const src = `${IMPORTS}test("a", () => {\n  const el = document.createElement("div");\n  el.click();\n  other.click(x);\n});\n`;
    expect(awaitUserEvents(src).source).toBe(src);
  });

  it("M63zzzzzzp-AC1: a call inside a nested non-async helper is uncertain and nothing is rewritten", () => {
    const src = `${IMPORTS}test("a", () => {\n  const user = userEvent.setup();\n  function clickIt() {\n    user.click(b);\n  }\n  clickIt();\n  user.type(c, "x");\n});\n`;
    const r = awaitUserEvents(src);
    expect(r.uncertain).not.toBeNull();
    expect(r.source).toBe(src);
    expect(r.awaited).toEqual([]);
  });

  it("is uncertain when the call is outside any test() or it() callback", () => {
    const src = `${IMPORTS}const user = userEvent.setup();\nuser.click(b);\n`;
    const r = awaitUserEvents(src);
    expect(r.uncertain).not.toBeNull();
    expect(r.source).toBe(src);
  });
});

describe("user-event calls in the red content check (FR253 (1), (4))", () => {
  it("M63zzzzzzp-AC1: the recorded red test passes the content check, carrying the awaited list and the rewritten source", () => {
    const r = check(FLOATING);
    expect(r.reason).toBeNull();
    expect(r.userEventsAwaited?.length).toBe(2);
    expect(r.source).toContain("await user.click(button);");
    expect(r.source).toBe(awaitUserEvents(FLOATING).source);
  });

  it("an already-awaited test carries no awaited list", () => {
    const r = check(AWAITED);
    expect(r.userEventsAwaited).toBeUndefined();
  });

  it("M63zzzzzzp-AC1: a call in a nested non-async helper is turned down with the fixed reason", () => {
    const src = `${IMPORTS}test("a", () => {\n  const user = userEvent.setup();\n  render(<App />);\n  function clickIt() {\n    user.click(screen.getByRole("button"));\n  }\n  clickIt();\n  expect(screen.getByText("x")).toBeTruthy();\n});\n`;
    const r = check(src);
    expect(r.reason).toBe(FIXED_REASON);
    expect(r.reason).toBe(ruleReason("user-event-uncertain", "src/App.test.tsx"));
    expect(r.userEventsAwaited).toBeUndefined();
  });
});

describe("user-event texts", () => {
  it("M63zzzzzzp-AC1: the feedback sentence is fixed", () => {
    expect(ruleFeedback("user-event-awaited")).toBe("user-event calls return promises; they were awaited");
  });
  it("the event detail names the task, file and count", () => {
    expect(ruleReason("user-event-awaited", 2, "src/App.test.tsx", ["line 3", "line 9"])).toBe("task 2: src/App.test.tsx: awaited 2 user-event call(s)");
  });
});

// ---- behavioural proof: a real bun test run ----

const base = mkdtempSync(join(tmpdir(), "user-event-fixture-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

/** The App from the e2e run's green worker (a Submit button whose click sets state and shows "Success!"). */
const APP = `import { useState } from "react";

export function App() {
  const [text, setText] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = () => {
    setSubmitted(true);
  };

  return (
    <header>
      <h1>My App</h1>
      <input
        type="text"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <button type="submit" onClick={handleSubmit}>
        Submit
      </button>
      {submitted && <p>Success!</p>}
    </header>
  );
}

export default App;
`;

let installed: string | null = null;
function project(testSource: string): string {
  if (installed === null) {
    installed = join(base, "installed");
    mkdirSync(installed, { recursive: true });
    const pkg = {
      name: "fixture",
      type: "module",
      dependencies: { "@happy-dom/global-registrator": "20.12.0", "@testing-library/dom": "10.4.2", "@testing-library/react": "16.3.3", "@testing-library/user-event": "14.6.1", "happy-dom": "20.12.0", react: "19.2.3", "react-dom": "19.2.3" },
    };
    writeFileSync(join(installed, "package.json"), JSON.stringify(pkg));
    const proc = Bun.spawnSync([process.execPath, "install"], { cwd: installed, timeout: 150000, stdout: "pipe", stderr: "pipe" });
    if (proc.exitCode !== 0) throw new Error(`bun install failed: ${proc.stdout.toString()}${proc.stderr.toString()}`);
  }
  const dir = mkdtempSync(join(base, "run-"));
  mkdirSync(join(dir, "src"), { recursive: true });
  writeFileSync(join(dir, "package.json"), '{"name":"fixture","type":"module"}\n');
  writeFileSync(join(dir, "tsconfig.json"), '{"compilerOptions":{"jsx":"react-jsx"}}\n');
  writeFileSync(join(dir, "src/App.tsx"), APP);
  writeFileSync(join(dir, "src/App.test.tsx"), testSource);
  Bun.spawnSync(["ln", "-s", join(installed, "node_modules"), join(dir, "node_modules")]);
  expect(setDomTestPreload(dir).kind).toBe("set");
  expect(setRtlCleanupPreload(dir).kind).toBe("set");
  return dir;
}
function runBun(dir: string) {
  const proc = Bun.spawnSync([process.execPath, "test"], { cwd: dir, timeout: 90000, stdout: "pipe", stderr: "pipe" });
  return { exitCode: proc.exitCode, output: proc.stdout.toString() + proc.stderr.toString() };
}

describe("M63zzzzzzp-AC1: the rewritten red test in a real bun test run", () => {
  it("M63zzzzzzp-AC1: the un-rewritten text fails its click tests, the rewritten text passes them against the model's App", () => {
    const before = runBun(project(FLOATING));
    expect(before.exitCode).not.toBe(0);
    expect(before.output).toMatch(/Unable to find an element with the text/);

    const after = runBun(project(awaitUserEvents(FLOATING).source));
    expect(after.output).toContain("0 fail");
    expect(after.exitCode).toBe(0);
  }, 300000);
});
