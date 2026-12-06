import { describe, it, expect } from "bun:test";
import { unitFailingFiles } from "./unitFailingFiles";

describe("unitFailingFiles (FR205 (3))", () => {
  it("reads one failing file", () => {
    const out = "bun test v1.4.0\n\nsrc/loud.test.ts:\n  1 | x\n                ^\nerror: expect(received).toBe(expected)\n(fail) loud [0.17ms]\n\n 0 pass\n 1 fail\nRan 1 test across 1 file. [4.00ms]\n";
    expect(unitFailingFiles(out)).toEqual(["src/loud.test.ts"]);
  });

  it("reads two failing files, once each, and skips a file that only passed", () => {
    const out = "src/b.test.ts:\n(fail) a [0.17ms]\n(fail) c [0.2ms]\n\nsrc/ok.test.ts:\n(pass) fine [0.1ms]\n\nsrc/a.test.ts:\n(fail) a [0.03ms]\n\n 1 pass\n 3 fail\n";
    expect(unitFailingFiles(out)).toEqual(["src/b.test.ts", "src/a.test.ts"]);
  });

  it("gives nothing for output it cannot read", () => {
    expect(unitFailingFiles("")).toEqual([]);
    expect(unitFailingFiles("(fail) orphan [1ms]\nsomething broke")).toEqual([]);
  });
});
