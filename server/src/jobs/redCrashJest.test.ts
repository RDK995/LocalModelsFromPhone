import { describe, it, expect } from "bun:test";
import { addMissingBunTestImports, brokenRunnerNameOnly } from "./redCrash";

// FR203 (2): jest is a bun:test name, so a red test that calls jest.* gets it added to the bun:test import.
describe("addMissingBunTestImports adds jest (FR203 (2), AC202(d))", () => {
  it("adds jest to the bun:test import when jest.spyOn is called but not imported", () => {
    const source = `import { describe, it, expect } from "bun:test";

describe("spy", () => {
  it("logs", () => {
    const log = jest.spyOn(console, "log");
    console.log("hi");
    expect(log).toHaveBeenCalled();
  });
});
`;
    const out = addMissingBunTestImports("spy.test.ts", source);
    expect(out.added).toEqual(["jest"]);
    expect(out.source).toBe(
      source.replace('import { describe, it, expect } from "bun:test";', 'import { describe, it, expect, jest } from "bun:test";'),
    );
  });

  it("moves jest from @jest/globals into the bun:test import and leaves no @jest/globals import", () => {
    const source = `import { describe, it, expect } from "bun:test";
import { jest } from "@jest/globals";
describe("x", () => { it("y", () => { jest.fn(); expect(1).toBe(1); }); });
`;
    const out = addMissingBunTestImports("a.test.ts", source);
    expect(out.added).toEqual(["jest"]);
    expect(out.source).toBe(`import { describe, it, expect, jest } from "bun:test";
describe("x", () => { it("y", () => { jest.fn(); expect(1).toBe(1); }); });
`);
    expect(out.source).not.toContain("@jest/globals");
  });

  it("moves jest from @jest/globals into a new bun:test import when there is no bun:test import", () => {
    const source = `import { jest } from "@jest/globals";
jest.fn();
`;
    const out = addMissingBunTestImports("a.test.ts", source);
    expect(out.added).toEqual(["jest"]);
    expect(out.source).toBe(`import { jest } from "bun:test";
jest.fn();
`);
    expect(out.source).not.toContain("@jest/globals");
  });

  it("returns the identical source when jest is already imported from bun:test", () => {
    const source = `import { describe, it, expect, jest } from "bun:test";
describe("x", () => { it("y", () => { jest.fn(); expect(1).toBe(1); }); });
`;
    expect(addMissingBunTestImports("a.test.ts", source)).toEqual({ source, added: [] });
  });
});

describe("brokenRunnerNameOnly reports jest (FR203 (2), AC202(f))", () => {
  it("returns the ReferenceError line for jest when jest is not defined", () => {
    const output = `bun test v1.4.0 (1381054db)

index.test.ts:
1 | jest.fn();
    ^
ReferenceError: jest is not defined
      at <anonymous> (/tmp/index.test.ts:1:1)
(fail) x

 0 pass
 1 fail
Ran 1 test across 1 file. [3.00ms]
`;
    expect(brokenRunnerNameOnly(output)).toBe("ReferenceError: jest is not defined");
  });
});
