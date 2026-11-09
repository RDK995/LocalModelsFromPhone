TASK M63zzzn-T1 — DOM test preload helpers (setDomTestPreload, needsDomTestPreload) with unit tests and a real fixture bun test run

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "two pure/filesystem helpers with stated inputs and outputs, nothing calls them yet; settled by unit tests".

Goal:
Add new file server/src/jobs/domTestPreload.ts (component C16, beside server/src/jobs/reactTsconfig.ts, whose style and result type it mirrors) exporting setDomTestPreload(worktree) and needsDomTestPreload(source), plus server/src/jobs/domTestPreload.test.ts. Nothing in jobs.ts calls them yet (a later task wires them). Built red, green, refactor: write the tests first, see them fail, then implement.

Relevant Requirements:
FR184 (1), (2), (4) in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 3053-3095; AC183 (a), (b), (c) at lines 4584-4595. Milestone criteria M63zzzn-AC1 and M63zzzn-AC2 in .harness/milestones.md section "## M63zzzn".

Specification:
A. Exports (exact names):
   export const DOM_TEST_PRELOAD_FILE = "test/happydom.ts";
   export const DOM_TEST_PRELOAD_SOURCE = 'import { GlobalRegistrator } from "@happy-dom/global-registrator";\n\nGlobalRegistrator.register();\n';
   export type DomTestPreloadResult = { kind: "set"; set: string[] } | { kind: "unchanged" } | { kind: "not_set"; reason: string };
   export function setDomTestPreload(worktree: string): DomTestPreloadResult;
   export function needsDomTestPreload(source: string): boolean;
   File header doc comment citing FR184 (1), (2) and component C16, like reactTsconfig.ts.

B. setDomTestPreload(worktree) — the preload entry is the string "./test/happydom.ts":
   1. Decide the bunfig.toml change FIRST (read <worktree>/bunfig.toml if present); if the result is not_set, write nothing at all.
      - bunfig.toml missing → new file content exactly `[test]\npreload = ["./test/happydom.ts"]\n`.
      - bunfig.toml present, no `[test]` table header line (a line whose trimmed text is exactly `[test]`) and no line starting with `test.` or `test =` at top level → append (ensuring the existing text ends with a newline first, then one blank line) `[test]\npreload = ["./test/happydom.ts"]\n`. Every existing byte is kept.
      - exactly one `[test]` header, and inside that table (lines up to the next line starting with `[`) no `preload` key → insert the line `preload = ["./test/happydom.ts"]` immediately after the `[test]` header line. Every other line kept as it was.
      - `[test]` table has a line `preload = [ ... ]` that is a plain one-line list: after `=` the value is `[`, zero or more comma-separated single- or double-quoted strings (optional trailing comma, optional spaces), `]`, optionally followed by spaces and a `#` comment. If the list already contains "./test/happydom.ts" or "test/happydom.ts" → bunfig unchanged; otherwise append `"./test/happydom.ts"` as the last entry (keep existing entries and their quotes; e.g. `preload = ["./a.ts"]` → `preload = ["./a.ts", "./test/happydom.ts"]`), and keep any trailing comment.
      - anything else → not_set with a plain one-sentence reason naming the shape, e.g. "bunfig.toml's [test] preload is not a plain one-line list" (covers a string value, a multi-line list, other value types), "bunfig.toml has more than one [test] table", "bunfig.toml sets test options with dotted keys (test.preload ...)" for a top-level `test.`/`test =` line. A bunfig.toml that cannot be read → not_set with a reason.
   2. Preload file <worktree>/test/happydom.ts: when missing, create the folder and write DOM_TEST_PRELOAD_SOURCE. When it already exists, leave it as it is (never overwrite).
   3. Result: `set` lists, in this order, "bunfig.toml" (when written or created) and "test/happydom.ts" (when written); if neither was written → { kind: "unchanged" }. A second call after a `set` returns unchanged and changes no byte.
   4. Do not change package.json or install anything; do not touch any other file.

C. needsDomTestPreload(source) — pure, never mutates its input: true when the source has an import specifier `react-dom`, `react-dom/<anything>`, `@testing-library/<name>` or `@testing-library/<name>/<anything>`, in any of: `import X from "s"`, `import { a } from "s"`, `import * as n from "s"`, `import "s"`, `export ... from "s"`, `import("s")`, `require("s")` (single, double or backtick quotes without ${}). Comments (`//` line and `/* */` block) do not count, and strings that are not import specifiers do not count (e.g. `const name = "react-dom";`, `it("uses @testing-library/react", ...)`). `react` alone, `react-dom-extra`, `@testing-library` (no name) are false. You may reuse the specifier detection idea in server/src/jobs/redTestShape.ts (STRING_LITERAL / SPECIFIER_PREFIX, lines 13-60) — copy the approach into domTestPreload.ts or export a small helper from redTestShape.ts? NO: do not edit redTestShape.ts; write your own in domTestPreload.ts, and strip comments before matching (careful not to treat `//` inside a string such as "http://x" as a comment start).

D. Unit tests (server/src/jobs/domTestPreload.test.ts, bun:test, temp dirs via mkdtempSync under os.tmpdir(), removed afterwards; test names prefixed "M63zzzn-AC1:" / "M63zzzn-AC2:"):
   AC1 setDomTestPreload: missing bunfig → exact file content and preload file content, result set ["bunfig.toml","test/happydom.ts"]; bunfig with other settings and no [test] (e.g. `telemetry = false\n\n[install]\nexact = true\n`) → those lines kept byte-for-byte, [test] appended; [test] with `coverage = true` and no preload → coverage kept, preload inserted; `[test]\npreload = ["./setup.ts"]\n` → `["./setup.ts", "./test/happydom.ts"]` (setup.ts kept); second call → unchanged and file bytes identical; existing test/happydom.ts with custom content → not overwritten, result set ["bunfig.toml"] only; not_set cases: string value `preload = "./setup.ts"`, multi-line list, two [test] tables — each with a reason string and NO file written (neither bunfig changed nor test/happydom.ts created).
   AC1 needsDomTestPreload: true for `import { render } from "@testing-library/react";`, `import { createRoot } from "react-dom/client";`, `const m = await import("react-dom/client");`, `const { render } = require("@testing-library/react");`, `import userEvent from '@testing-library/user-event'`; false for the same specifiers only in `// import { render } from "@testing-library/react"`, in `/* require("react-dom") */`, in `const s = "@testing-library/react";`, in `it("react-dom/client works", () => {})`, and for `import React from "react"`. One test asserts the input string is unchanged after the call (and for setDomTestPreload, the worktree path argument is unchanged).
   AC2 real fixture run (this is the measured failure from run 44zbdm): in a temp project dir write package.json (`{"name":"fixture","type":"module"}`), src/App.tsx (a small React component: `export default function App() { return (<div><h1>App</h1><input type="text" /><button>Clear</button></div>); }`), and src/App.test.tsx = the run's red test from /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/M63zzzn-44zbdm-App.test.tsx.txt (embed it verbatim as a constant in the test, or read that file), and symlink <dir>/node_modules → the server's own node_modules (join(import.meta.dir, "../../node_modules")). Run `bun test src/App.test.tsx` with Bun.spawnSync (cwd the temp dir, process.execPath as bun, a timeout e.g. 60000 ms):
     - before setDomTestPreload: output (stdout+stderr) contains "document is not defined" (proves the fixture reproduces the failure);
     - after setDomTestPreload(dir) returns set: output does NOT contain "document is not defined". (The verbatim test uses jest-dom's toBeInTheDocument, which is not installed, so it may still fail for that other reason — that is fine and expected; assert only on "document is not defined".)
     - also a second variant test file src/AppPlain.test.tsx: the run's FIRST test only ("renders header, input, and button"), with each `.toBeInTheDocument()` replaced with `.toBeTruthy()` (the run's second test, "clears input on submit", is left out of this variant: it sets input.value and then expects "", which the fixture App does not do): after the helper, `bun test src/AppPlain.test.tsx` exits 0.
     (Packet amended after attempt 1: the earlier wording kept the second test in the plain variant, which cannot pass against the fixture App.)
   For the fixture run @testing-library/react must be resolvable from the server's node_modules: add it to server/package.json devDependencies with `cd server && bun add --dev --exact @testing-library/react@16 @testing-library/dom@10` (React here is 19.2.3; RTL 16 needs @testing-library/dom as a peer). Downloads from the normal npm registry are allowed. Report the exact versions installed. Do not add any other package.

Relevant Files:
- server/src/jobs/reactTsconfig.ts (style and result type to mirror)
- server/src/jobs/interactionDeps.ts (HAPPY_DOM_VERSION, read only)
- server/src/jobs/redTestShape.ts (specifier detection idea, read only)
- server/bunfig.toml, server/test-preload.ts (the server's own test preload — do not change)
- .harness/tasks/M63zzzn-44zbdm-App.test.tsx.txt (run 44zbdm's red test, read only)

Files Allowed To Change:
- server/src/jobs/domTestPreload.ts (new)
- server/src/jobs/domTestPreload.test.ts (new)
- server/package.json (devDependencies: only @testing-library/react and @testing-library/dom added)
- server/bun.lock (or server/bun.lockb — whichever lockfile bun updates)

Constraints:
- Follow existing repository patterns (TypeScript, bun:test, comments citing FR184).
- Do not weaken tests; do not edit any existing test file.
- The server suite is large: never run the whole suite; run only the command below, in the foreground.
- Hard rules: never push; never commit, merge into or switch to main/master (do not commit at all, and do not switch branches; the orchestrator commits); never restart com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (127.0.0.1:7799 is a test server); never git stash, git reset --hard, git checkout -- <path>, git restore, git clean; leave other uncommitted files (e.g. .harness/evidence/e2e/**, round-log.md, untracked evidence, server/fixtures/plan-replies/replies/*, server/scripts/e2e-runner-package.test.ts, reports/, research_notes/) untouched; no shell polling loops (no while/until, no sleep-and-check); run tests once in the foreground with a timeout, never backgrounded; never copy tokens into any file, log or message.
- Another task of this milestone (editing .harness/milestones.md) may be running at the same time in the same tree. Do not touch .harness/.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/domTestPreload.test.ts src/jobs/reactTsconfig.test.ts src/jobs/interactionDeps.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Packages added (exact versions)
- Tests run (with pass/fail counts)
- Test result
- Unresolved issues

Previous Attempt:
- Attempt 1 (Cheap, haiku): implemented domTestPreload.ts, domTestPreload.test.ts, added @testing-library/react@16.3.3 and @testing-library/dom@10.4.2; 51/52 pass, typecheck 0. The one failure was the AppPlain variant as the packet then specified (second test sets input.value = "Test Value" then expects ""). That was a packet error, now corrected above. Attempt 1's files are still in the tree; review them against the whole packet, correct the AppPlain variant, and re-run the Tests command.
