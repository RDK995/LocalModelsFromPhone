import { describe, it, expect } from "bun:test";
import { mkdtempSync, mkdirSync, writeFileSync, existsSync, rmSync } from "fs";
import { tmpdir } from "os";
import { dirname, join } from "path";
import { redContentCheck } from "./redRules";
import { alwaysThrowingTests } from "./redTestShape";
import { alwaysThrowsReason, fixedValuesReason } from "./redRules";

/** Both views the check is run with: a listed Set of paths, and a real temp directory. */
function views(present: string[]): { name: string; exists: (p: string) => boolean; done: () => void }[] {
  const set = new Set(present);
  const dir = mkdtempSync(join(tmpdir(), "redcontent-"));
  for (const p of present) {
    mkdirSync(dirname(join(dir, p)), { recursive: true });
    writeFileSync(join(dir, p), "export {};\n");
  }
  return [
    { name: "listed set", exists: (p) => set.has(p), done: () => {} },
    { name: "temp directory", exists: (p) => existsSync(join(dir, p)), done: () => rmSync(dir, { recursive: true, force: true }) },
  ];
}

function each(present: string[], body: (exists: (p: string) => boolean) => void): void {
  for (const v of views(present)) {
    try {
      body(v.exists);
    } finally {
      v.done();
    }
  }
}

const FASO38 = `import { describe, it } from 'bun:test';
import { expect } from 'expect';
import { greet } from './main';
describe('main', () => { it('greets', () => { expect(false).toBe(true); }); });
`;

const RBU9PD = `import { describe, it, expect } from 'bun:test';
describe('main', () => {
  it('imports main', async () => {
    const mod = await import("./main");
    throw new Error("src/main.tsx should not exist yet in the red stage");
  });
});
`;

const C0SINU_GOOD = `import { describe, it, expect } from 'bun:test';
import Page from './+page.svelte';
describe('+page.svelte', () => { it('is a component', () => { expect(Page).toBeDefined(); }); });
`;

const C0SINU_FAKE = `import { describe, it, expect } from 'bun:test';
describe('+page.svelte', () => { it('is a component', () => { expect(false).toBe(true); }); });
`;

describe("redContentCheck (FR186 (3), AC185 (b))", () => {
  it("turns down the faso38 shape with the fixed-values reason", () => {
    each([], (exists) => {
      const r = redContentCheck({ testFile: "src/main.test.ts", source: FASO38, taskFiles: ["src/main.ts", "src/main.test.ts"], exists });
      expect(r.reason).toBe(fixedValuesReason("src/main.test.ts"));
    });
  });

  it("turns down the rbu9pd shape (what today's order gives)", () => {
    each([], (exists) => {
      const r = redContentCheck({ testFile: "src/main.test.tsx", source: RBU9PD, taskFiles: ["src/main.tsx", "src/main.test.tsx"], exists });
      const names = alwaysThrowingTests(RBU9PD);
      expect(names.length).toBeGreaterThan(0);
      expect(r.reason).toBe(alwaysThrowsReason("src/main.test.tsx", names));
    });
  });

  it("passes the c0sinu good shape", () => {
    each([], (exists) => {
      const r = redContentCheck({ testFile: "src/routes/+page.test.ts", source: C0SINU_GOOD, taskFiles: ["src/routes/+page.svelte", "src/routes/+page.test.ts"], exists });
      expect(r.reason).toBeNull();
    });
  });

  it("turns down the c0sinu attempt-3 fake shape", () => {
    each([], (exists) => {
      const r = redContentCheck({ testFile: "src/routes/+page.test.ts", source: C0SINU_FAKE, taskFiles: ["src/routes/+page.svelte", "src/routes/+page.test.ts"], exists });
      expect(r.reason).not.toBeNull();
    });
  });

  it("adds a missing bun:test import and returns the repaired source", () => {
    const source = `import { describe } from 'bun:test';\nimport { greet } from './main';\ndescribe('m', () => { it('g', () => { expect(greet()).toBe('hi'); }); });\n`;
    each([], (exists) => {
      const r = redContentCheck({ testFile: "src/main.test.ts", source, exists });
      expect(r.importsAdded.length).toBeGreaterThan(0);
      expect(r.source).toContain("bun:test");
      expect(r.reason).toBeNull();
    });
  });

  it("turns down a read of a missing non-task file, and not when it exists", () => {
    const source = `import { describe, it, expect } from 'bun:test';
import { greet } from './main';
import { other } from './lib/other';
describe('m', () => { it('g', () => { expect(greet(other)).toBe('hi'); }); });
`;
    const input = { testFile: "src/main.test.ts", source, taskFiles: ["src/main.ts", "src/main.test.ts"] };
    each([], (exists) => {
      const r = redContentCheck({ ...input, exists });
      expect(r.reason).not.toBeNull();
      expect(r.reason).toContain("src/lib/other");
    });
    each(["src/lib/other.ts"], (exists) => {
      expect(redContentCheck({ ...input, exists }).reason).toBeNull();
    });
  });

  it("only repairs when no taskFiles are given", () => {
    each([], (exists) => {
      const r = redContentCheck({ testFile: "src/routes/+page.test.ts", source: C0SINU_FAKE, exists });
      expect(r.reason).toBeNull();
      expect(r.outOfTaskCheckerFault).toBeUndefined();
    });
  });
});
