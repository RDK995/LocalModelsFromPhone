import { describe, it, expect } from "bun:test";
import { readFileSync } from "fs";
import { join } from "path";
import type { RedTestFixture } from "../../scripts/red-test-collect";
import { redContentCheck } from "./redContent";

// Run zuagv3's two red tests for job 49a94db8 (FR205 (2), AC204 (b), AC2 of M63zzzzi). Both read the same task files.
// t1-a2 reads .props off `const app = <App />` (never rendered) and must be turned down with the unrendered-props reason;
// t1-a1 has the same verdict from redContentCheck as before the check was added (accepted by the content checks).
const DIR = join(import.meta.dir, "../../fixtures/red-tests/tests");
const load = (attempt: string): RedTestFixture =>
  JSON.parse(readFileSync(join(DIR, `2026-11-11T08-48-27-072Z-zuagv3__49a94db8__${attempt}.json`), "utf8")) as RedTestFixture;

const check = (f: RedTestFixture) =>
  redContentCheck({
    testFile: f.test_file,
    source: f.text ?? "",
    taskFiles: f.task_files,
    fileOwners: new Map(Object.entries(f.file_owners)),
    exists: (p) => f.files.includes(p),
  });

describe("FR205 (2): zuagv3's red fixtures for job 49a94db8", () => {
  it("turns down t1-a2, which reads .props off an unrendered <App />, with the unrendered-props reason", () => {
    const r = check(load("t1-a2"));
    expect(r.reason).toContain("the test reads .props from <App />, which is never rendered: an element only holds the props you passed it, so this check can never pass. Render it (for example with @testing-library/react's render) and look for what is on the page.");
    expect(r.reason?.startsWith("Red stage: src/App.test.tsx")).toBe(true);
  });

  it("keeps the content-check verdict of t1-a1 unchanged (no reason)", () => {
    const r = check(load("t1-a1"));
    expect(r.reason).toBeNull();
  });
});
