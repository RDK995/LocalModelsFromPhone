import { describe, it, expect, afterAll } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setDomTestPreload, setRtlCleanupPreload } from "./domTestPreload";

/** M63zzzzzzm-AC2 (FR250 (1), (4)): a real multi-file `bun test` shows (a first file that renders once, then two files that each render twice) renders piling up without the cleanup preload. */

const base = mkdtempSync(join(tmpdir(), "rtl-cleanup-fixture-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));
let n = 0;

const A_TEST = `import { it } from "bun:test";
import { render } from "@testing-library/react";

it("renders once", () => {
  render(<p>hello</p>);
});
`;
const B_TEST = `import { it, expect } from "bun:test";
import { render, screen } from "@testing-library/react";

function Go() {
  return <button>Go</button>;
}

it("first render", () => {
  render(<Go />);
  expect(screen.getByRole("button")).toBeTruthy();
});

it("second render", () => {
  render(<Go />);
  expect(screen.getByRole("button")).toBeTruthy();
});
`;

function fixture(): string {
  const dir = join(base, `fixture${n++}`);
  mkdirSync(join(dir, "src"), { recursive: true });
  writeFileSync(join(dir, "package.json"), '{"name":"fixture","type":"module"}\n');
  writeFileSync(join(dir, "tsconfig.json"), '{"compilerOptions":{"jsx":"react-jsx"}}\n');
  writeFileSync(join(dir, "src/A.test.tsx"), A_TEST);
  writeFileSync(join(dir, "src/B.test.tsx"), B_TEST);
  writeFileSync(join(dir, "src/C.test.tsx"), B_TEST); // a third file: the cached Testing Library hook is tied to the first file only
  symlinkSync(join(import.meta.dir, "../../node_modules"), join(dir, "node_modules"));
  return dir;
}
function runBun(dir: string) {
  const proc = Bun.spawnSync([process.execPath, "test"], { cwd: dir, timeout: 90000, stdout: "pipe", stderr: "pipe" });
  return { exitCode: proc.exitCode, output: proc.stdout.toString() + proc.stderr.toString() };
}

describe("M63zzzzzzm-AC2: cleanup preload in a real multi-file bun test run", () => {
  it("M63zzzzzzm-AC2: without the cleanup preload renders pile up and getByRole finds multiple elements", () => {
    const dir = fixture();
    expect(setDomTestPreload(dir).kind).toBe("set");
    const { exitCode, output } = runBun(dir);
    expect(exitCode).not.toBe(0);
    expect(output).toMatch(/multiple elements/i);
  }, 120000);

  it("M63zzzzzzm-AC2: with the cleanup preload the same plain bun test exits 0", () => {
    const dir = fixture();
    expect(setDomTestPreload(dir).kind).toBe("set");
    expect(setRtlCleanupPreload(dir).kind).toBe("set");
    const { exitCode, output } = runBun(dir);
    expect(output).toContain("0 fail");
    expect(exitCode).toBe(0);
  }, 120000);
});
