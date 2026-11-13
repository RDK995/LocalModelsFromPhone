import { describe, it, expect } from "bun:test";
import {
  crashBeforeTests,
  BUN_TEST_NAMES,
  addMissingBunTestImports,
} from "./redCrash";
import {
  crashReason,
  importsAddedDetail,
} from "./redRules";
import { brokenRunnerNameOnly } from "./redCrash";

// Verbatim bun 1.4.0 output from the real run 2026-11-09T02-15-53-178Z-3xz2oe (FR174 (1)).
const REAL_BUN_CRASH = `bun test v1.4.0 (1381054db)

index.test.ts:

# Unhandled error between tests
-------------------------------
1 | import { test, expect } from 'bun:test';
2 | import { readFileSync } from 'fs';
3 |
4 | describe('index.html', () => {
    ^
ReferenceError: describe is not defined
      at /Users/ryankenny/.phone-models-test/worktrees/4f8ed6f5-03a8-43c2-a815-13c7f957f46a/index.test.ts:4:1
-------------------------------

 0 pass
 1 fail
 1 error
Ran 1 test across 1 file. [23.00ms]
`;

// Real bun 1.4.0 outputs probed in /tmp/redcrash-probe (negative fixtures).
const BUN_CANNOT_FIND_MODULE = `bun test v1.4.0 (1381054db)

cannot.test.ts:

# Unhandled error between tests
-------------------------------
error: Cannot find module './nope.ts' from '/private/tmp/redcrash-probe/cannot.test.ts'
-------------------------------


 0 pass
 1 fail
 1 error
Ran 1 test across 1 file. [7.00ms]
`;

const BUN_EXPORT_NOT_FOUND = `bun test v1.4.0 (1381054db)

exportmiss.test.ts:

# Unhandled error between tests
-------------------------------
SyntaxError: Export named 'missing' not found in module '/private/tmp/redcrash-probe/exportmiss.ts'.
-------------------------------


 0 pass
 1 fail
 1 error
Ran 1 test across 1 file. [3.00ms]
`;

const BUN_ORDINARY_FAIL = `bun test v1.4.0 (1381054db)

fail.test.ts:
1 | import { test, expect } from "bun:test";
2 | test("a", () => { expect(1).toBe(2); });
                                ^
error: expect(received).toBe(expected)

Expected: 2
Received: 1

      at <anonymous> (/private/tmp/redcrash-probe/fail.test.ts:2:29)
(fail) a [0.16ms]

 0 pass
 1 fail
 1 expect() calls
Ran 1 test across 1 file. [3.00ms]
`;

const BUN_TYPE_ERROR_IN_TEST = `bun test v1.4.0 (1381054db)

typeerr.test.ts:
1 | import { test, expect } from "bun:test";
2 | test("a", () => { const o: any = undefined; expect(o.foo()).toBe(1); });
                                     ^
TypeError: undefined is not an object (evaluating '(void 0).foo')
      at <anonymous> (/private/tmp/redcrash-probe/typeerr.test.ts:2:34)
(fail) a [0.12ms]

 0 pass
 1 fail
Ran 1 test across 1 file. [3.00ms]
`;

// Hand-written in pytest's usual shape (pytest output format).
const PYTEST_NAME_ERROR = `==================================== ERRORS ====================================
_______________________ ERROR collecting test_greet.py ________________________
test_greet.py:3: in <module>
    greet_all()
E   NameError: name 'greet_all' is not defined
=========================== short test summary info ============================
ERROR test_greet.py - NameError: name 'greet_all' is not defined
!!!!!!!!!!!!!!!!!!!! Interrupted: 1 error during collection !!!!!!!!!!!!!!!!!!!!
`;

const PYTEST_MODULE_NOT_FOUND = `==================================== ERRORS ====================================
_______________________ ERROR collecting test_greet.py ________________________
test_greet.py:1: in <module>
    from greet import greet_all
E   ModuleNotFoundError: No module named 'greet'
=========================== short test summary info ============================
ERROR test_greet.py - ModuleNotFoundError: No module named 'greet'
!!!!!!!!!!!!!!!!!!!! Interrupted: 1 error during collection !!!!!!!!!!!!!!!!!!!!
`;

describe("crashBeforeTests (FR174 (1), AC173(a))", () => {
  it("flags the real bun run output and returns the ReferenceError line", () => {
    expect(crashBeforeTests(REAL_BUN_CRASH)).toBe("ReferenceError: describe is not defined");
  });

  it("flags a pytest collection NameError and returns the cleaned line", () => {
    expect(crashBeforeTests(PYTEST_NAME_ERROR)).toBe("NameError: name 'greet_all' is not defined");
  });

  it("flags a pytest collection SyntaxError and IndentationError", () => {
    const syntax = PYTEST_NAME_ERROR.replace("E   NameError: name 'greet_all' is not defined", "E   SyntaxError: invalid syntax");
    const indent = PYTEST_NAME_ERROR.replace("E   NameError: name 'greet_all' is not defined", "E   IndentationError: unexpected indent");
    expect(crashBeforeTests(syntax)).toBe("SyntaxError: invalid syntax");
    expect(crashBeforeTests(indent)).toBe("IndentationError: unexpected indent");
  });

  it("does not flag bun's Cannot find module", () => {
    expect(crashBeforeTests(BUN_CANNOT_FIND_MODULE)).toBeNull();
  });

  it("does not flag bun's Export named ... not found in module", () => {
    expect(crashBeforeTests(BUN_EXPORT_NOT_FOUND)).toBeNull();
  });

  it("does not flag an ordinary (fail) assertion", () => {
    expect(crashBeforeTests(BUN_ORDINARY_FAIL)).toBeNull();
  });

  it("does not flag a TypeError thrown inside a test", () => {
    expect(crashBeforeTests(BUN_TYPE_ERROR_IN_TEST)).toBeNull();
  });

  it("does not flag pytest's ModuleNotFoundError", () => {
    expect(crashBeforeTests(PYTEST_MODULE_NOT_FOUND)).toBeNull();
  });

  it("returns null for an empty string", () => {
    expect(crashBeforeTests("")).toBeNull();
  });

  it("returns null for a ReferenceError block when the summary shows 1 pass", () => {
    expect(crashBeforeTests(REAL_BUN_CRASH.replace(" 0 pass", " 1 pass"))).toBeNull();
  });

  it("returns null for a ReferenceError block when there is no 0 pass summary line", () => {
    expect(crashBeforeTests(REAL_BUN_CRASH.replace(" 0 pass\n", ""))).toBeNull();
  });
});

describe("crashReason (FR174 (1))", () => {
  it("gives the exact plain red-stage rejection text", () => {
    expect(crashReason("index.test.ts", "ReferenceError: describe is not defined")).toBe(
      "Red stage: index.test.ts crashed before any test ran (ReferenceError: describe is not defined). Fix the test file so its tests run and fail on the missing code.",
    );
  });
});

describe("BUN_TEST_NAMES (FR174 (2))", () => {
  it("lists the bun:test names in the specified order", () => {
    expect(BUN_TEST_NAMES).toEqual([
      "describe",
      "it",
      "test",
      "expect",
      "beforeEach",
      "afterEach",
      "beforeAll",
      "afterAll",
      "mock",
      "spyOn",
      "jest",
    ]);
  });
});

describe("addMissingBunTestImports (FR174 (2), AC173(c))", () => {
  it("adds describe to the import when describe is called but not imported", () => {
    const source = `import { test, expect } from 'bun:test';
import { readFileSync } from 'fs';

describe('index.html', () => {
  test('x', () => { expect(1).toBe(1); });
});
`;
    const out = addMissingBunTestImports("index.test.ts", source);
    expect(out.added).toEqual(["describe"]);
    expect(out.source).toBe(
      source.replace("import { test, expect } from 'bun:test';", "import { test, expect, describe } from 'bun:test';"),
    );
  });

  it("returns the identical source when nothing is missing", () => {
    const source = `import { test, expect, describe } from 'bun:test';

describe('x', () => { test('y', () => { expect(1).toBe(1); }); });
`;
    expect(addMissingBunTestImports("a.test.ts", source)).toEqual({ source, added: [] });
  });

  it("adds the import line when there is no bun:test import, and leaves a star import alone", () => {
    const noImport = `describe("x", () => {});\n`;
    const starImport = `import * as b from "bun:test";\ndescribe("x", () => {});\n`;
    expect(addMissingBunTestImports("a.test.ts", noImport)).toEqual({ source: `import { describe } from "bun:test";\n${noImport}`, added: ["describe"] });
    expect(addMissingBunTestImports("a.test.ts", starImport)).toEqual({ source: starImport, added: [] });
  });

  it("returns the identical source for a non-TS/JS file", () => {
    const source = `describe("x")\n`;
    expect(addMissingBunTestImports("test_a.py", source)).toEqual({ source, added: [] });
  });

  it("does not add a name declared locally as a function", () => {
    const source = `import { test, expect } from 'bun:test';
function it(f: () => void) { return f; }
it(() => {});
test("a", () => { expect(1).toBe(1); });
`;
    expect(addMissingBunTestImports("a.test.ts", source)).toEqual({ source, added: [] });
  });

  it("does not count a method call such as foo.it( or submit(", () => {
    const source = `import { test, expect } from 'bun:test';
foo.it(1);
submit(1);
test("a", () => { expect(1).toBe(1); });
`;
    expect(addMissingBunTestImports("a.test.ts", source)).toEqual({ source, added: [] });
  });

  it("counts test.each( as a call of test", () => {
    const source = `import { expect } from 'bun:test';
test.each([1])("x %s", (n) => { expect(n).toBe(1); });
`;
    const out = addMissingBunTestImports("a.test.ts", source);
    expect(out.added).toEqual(["test"]);
    expect(out.source).toBe(source.replace("import { expect } from 'bun:test';", "import { expect, test } from 'bun:test';"));
  });

  it("preserves double quotes and the semicolon", () => {
    const source = `import { test, expect } from "bun:test";
describe("x", () => {});
`;
    const out = addMissingBunTestImports("a.test.ts", source);
    expect(out.added).toEqual(["describe"]);
    expect(out.source).toBe(`import { test, expect, describe } from "bun:test";
describe("x", () => {});
`);
  });

  it("does not treat an import type from bun:test as the named import", () => {
    const source = `import type { Mock } from "bun:test";
import { test, expect } from "bun:test";
describe("x", () => {});
`;
    const out = addMissingBunTestImports("a.test.ts", source);
    expect(out.added).toEqual(["describe"]);
    expect(out.source).toBe(`import type { Mock } from "bun:test";
import { test, expect, describe } from "bun:test";
describe("x", () => {});
`);
  });

  it("treats a name imported from another module as bound", () => {
    const source = `import { test, expect } from 'bun:test';
import { mock } from './fake';
mock(1);
test("a", () => { expect(1).toBe(1); });
`;
    expect(addMissingBunTestImports("a.test.ts", source)).toEqual({ source, added: [] });
  });

  it("handles a multi-line braces import and rewrites only the braces", () => {
    const source = `import {
  test,
  expect,
} from 'bun:test';
describe("x", () => {});
`;
    const out = addMissingBunTestImports("a.test.ts", source);
    expect(out.added).toEqual(["describe"]);
    expect(out.source).toBe(`import { test, expect, describe } from 'bun:test';
describe("x", () => {});
`);
  });

  it("returns the identical source when there are two named bun:test imports", () => {
    const source = `import { test } from 'bun:test';
import { expect } from 'bun:test';
describe("x", () => {});
`;
    expect(addMissingBunTestImports("a.test.ts", source)).toEqual({ source, added: [] });
  });
});

describe("importsAddedDetail (FR174 (2))", () => {
  it("gives the exact event detail format with a 1-based task number", () => {
    expect(importsAddedDetail(1, "index.test.ts", ["describe", "it"])).toBe(
      "task 1: index.test.ts: added describe, it to its bun:test import",
    );
  });
});

// Verbatim bun 1.4.0 output from the real run 2026-11-09T17-29-38-313Z-faso38 (FR181 (4)).
const REAL_BROKEN_RUNNER = `bun test v1.4.0 (1381054db)

src/routes/+page.test.ts:
3 | 
4 | // Placeholder test that fails because +page.svelte doesn't exist yet.
5 | describe('Welcome page', () => {
6 |   it('displays a Welcome heading', () => {
7 |     // This will fail when the file is missing or incomplete.
8 |     expect(false).toBe(true);
            ^
TypeError: expect is not a function. (In 'expect(!1)', 'expect' is undefined)
      at <anonymous> (/tmp/wt/src/routes/+page.test.ts:8:5)
(fail) Welcome page > displays a Welcome heading [0.14ms]

 0 pass
 1 fail
Ran 1 test across 1 file. [80.00ms]
`;

const REAL_BROKEN_RUNNER_ERROR_LINE = "TypeError: expect is not a function. (In 'expect(!1)', 'expect' is undefined)";

describe("addMissingBunTestImports moves wrong-package bun:test names (FR181 (3), AC180(c))", () => {
  it("moves expect from 'expect' into the bun:test import for the faso38 fixture", () => {
    const source = `import { describe, it } from 'bun:test';
import { expect } from 'expect';
describe('Welcome page', () => { it('displays a Welcome heading', () => { expect(false).toBe(true); }); });
`;
    const out = addMissingBunTestImports("src/routes/+page.test.ts", source);
    expect(out.source).toBe(`import { describe, it, expect } from 'bun:test';
describe('Welcome page', () => { it('displays a Welcome heading', () => { expect(false).toBe(true); }); });
`);
    expect(out.source).not.toContain("from 'expect'");
    expect(out.added).toEqual(["expect"]);
  });

  it("replaces a fully moved vitest import in place with a bun:test line and keeps the names in source order", () => {
    const source = `import { describe, it, expect } from 'vitest';
describe('x', () => { it('y', () => { expect(1).toBe(1); }); });
`;
    const out = addMissingBunTestImports("a.test.ts", source);
    expect(out.source).toBe(`import { describe, it, expect } from "bun:test";
describe('x', () => { it('y', () => { expect(1).toBe(1); }); });
`);
    expect(out.added).toEqual(["describe", "it", "expect"]);
  });

  it("keeps the non-bun:test names in the jest import and appends the moved name to the bun:test import", () => {
    const source = `import { describe, vi } from '@jest/globals';
import { it } from "bun:test";
describe('x', () => { it('y', () => { vi.fn(); }); });
`;
    const out = addMissingBunTestImports("a.test.ts", source);
    expect(out.source).toBe(`import { vi } from '@jest/globals';
import { it, describe } from "bun:test";
describe('x', () => { it('y', () => { vi.fn(); }); });
`);
    expect(out.added).toEqual(["describe"]);
  });

  it("leaves a default import from 'expect' unchanged", () => {
    const source = `import expect from 'expect';
describe("x", () => { expect(1).toBe(1); });
`;
    expect(addMissingBunTestImports("a.test.ts", source)).toEqual({ source: `import { describe } from "bun:test";\n${source}`, added: ["describe"] });
  });

  it("leaves a namespace import from 'vitest' unchanged", () => {
    const source = `import * as e from 'vitest';
describe("x", () => { e.expect(1).toBe(1); });
`;
    expect(addMissingBunTestImports("a.test.ts", source)).toEqual({ source: `import { describe } from "bun:test";\n${source}`, added: ["describe"] });
  });

  it("leaves a .py file unchanged even when it has a vitest-style import", () => {
    const source = `import { describe } from 'vitest';
describe("x")
`;
    expect(addMissingBunTestImports("test_a.py", source)).toEqual({ source, added: [] });
  });
});

describe("brokenRunnerNameOnly (FR181 (4), AC180(d))", () => {
  it("returns the TypeError line for the real faso38 output, where expect is not a function", () => {
    expect(brokenRunnerNameOnly(REAL_BROKEN_RUNNER)).toBe(REAL_BROKEN_RUNNER_ERROR_LINE);
  });

  it("returns null when the TypeError names a function that is not a bun:test name", () => {
    const shout = REAL_BROKEN_RUNNER.replace(
      REAL_BROKEN_RUNNER_ERROR_LINE,
      "TypeError: shout is not a function. (In 'shout(!1)', 'shout' is undefined)",
    );
    expect(brokenRunnerNameOnly(shout)).toBeNull();
  });

  it("returns the ReferenceError line for describe when describe is not defined", () => {
    const output = `bun test v1.4.0 (1381054db)

index.test.ts:
1 | describe("x", () => {});
    ^
ReferenceError: describe is not defined
      at <anonymous> (/tmp/index.test.ts:1:1)
(fail) x

 0 pass
 1 fail
Ran 1 test across 1 file. [3.00ms]
`;
    expect(brokenRunnerNameOnly(output)).toBe("ReferenceError: describe is not defined");
  });

  it("returns null when an expect TypeError is accompanied by a ReferenceError for greet", () => {
    const output = `${REAL_BROKEN_RUNNER}ReferenceError: greet is not defined\n`;
    expect(brokenRunnerNameOnly(output)).toBeNull();
  });

  it("returns null for passing output with no failure", () => {
    const output = `bun test v1.4.0 (1381054db)

src/a.test.ts:
(pass) a [0.10ms]

 1 pass
 0 fail
Ran 1 test across 1 file. [8.00ms]
`;
    expect(brokenRunnerNameOnly(output)).toBeNull();
  });

  it("returns null when the output has a failure but no error line", () => {
    const output = `bun test v1.4.0 (1381054db)\n(fail) a [0.10ms]\n\n 0 pass\n 1 fail\n`;
    expect(brokenRunnerNameOnly(output)).toBeNull();
  });

  it("counts a ' N fail' summary line with N > 0 as a failure", () => {
    const output = REAL_BROKEN_RUNNER.replace("(fail) Welcome page > displays a Welcome heading [0.14ms]\n", "");
    expect(brokenRunnerNameOnly(output)).toBe(REAL_BROKEN_RUNNER_ERROR_LINE);
  });
});
