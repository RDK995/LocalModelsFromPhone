import { describe, expect, test } from "bun:test";
import { canonicalFiles, projectPath, samePath, type ProjectPathOptions, type ProjectPathResult } from "./projectPath";

// FR196 (5): every spelling seen in the 48 runs' diagnoses, plus the FR196 (1) rules. Each row asserts the full result.
const WORKTREE = "/Users/ryankenny/.phone-models-test/worktrees/abc";

const ok = (path: string, ...tidied: string[]): ProjectPathResult => ({ ok: true, path, tidied: tidied as never[] });
const refused = (kind: string, raw: string): ProjectPathResult => ({ ok: false, kind: kind as never, raw });

type Row = { name: string; raw: string; opts?: ProjectPathOptions; expected: ProjectPathResult };

const rows: Row[] = [
  // Canonical and web-root spellings (run 9hursh: /src/main.tsx, ./src/main.tsx, src/main.tsx).
  { name: "web-root /src/main.tsx", raw: "/src/main.tsx", expected: ok("src/main.tsx", "root_slash") },
  { name: "./src/main.tsx", raw: "./src/main.tsx", expected: ok("src/main.tsx", "dot_slash") },
  { name: "src/main.tsx is already canonical", raw: "src/main.tsx", expected: ok("src/main.tsx") },

  // Joined to a base folder (run q4z53o: ./App.css from src/App.test.ts; run vzcoje: bare names next to the test).
  { name: "./App.css from base src (dotted)", raw: "./App.css", opts: { base: "src", fromBase: "dotted" }, expected: ok("src/App.css", "from_base") },
  { name: "bare App.css from base src (dotted_or_bare)", raw: "App.css", opts: { base: "src", fromBase: "dotted_or_bare" }, expected: ok("src/App.css", "from_base") },
  { name: "bare App.css from base src (dotted) is not joined", raw: "App.css", opts: { base: "src", fromBase: "dotted" }, expected: ok("App.css") },
  { name: "bare index.html from base root", raw: "index.html", opts: { base: "", fromBase: "dotted_or_bare" }, expected: ok("index.html") },
  { name: "../x from base src (dotted) joins up one", raw: "../x", opts: { base: "src", fromBase: "dotted" }, expected: ok("x", "from_base") },
  { name: "../../x from base src (dotted) climbs out", raw: "../../x", opts: { base: "src", fromBase: "dotted" }, expected: refused("climbs_out", "../../x") },
  { name: "./+page.svelte from base src/routes (dotted_or_bare)", raw: "./+page.svelte", opts: { base: "src/routes", fromBase: "dotted_or_bare" }, expected: ok("src/routes/+page.svelte", "from_base") },
  { name: "bare +page.svelte from base src/routes (dotted_or_bare)", raw: "+page.svelte", opts: { base: "src/routes", fromBase: "dotted_or_bare" }, expected: ok("src/routes/+page.svelte", "from_base") },
  { name: "./main from base src keeps no extension", raw: "./main", opts: { base: "src", fromBase: "dotted" }, expected: ok("src/main", "from_base") },

  // Climbing out of the project (run i35hy6: ../vite.config.ts from a root-level test).
  { name: "../vite.config.ts from root (dotted) climbs out", raw: "../vite.config.ts", opts: { base: "", fromBase: "dotted" }, expected: refused("climbs_out", "../vite.config.ts") },
  { name: "../vite.config.ts with no options climbs out", raw: "../vite.config.ts", expected: refused("climbs_out", "../vite.config.ts") },
  { name: "/src/../../x climbs out", raw: "/src/../../x", expected: refused("climbs_out", "/src/../../x") },

  // Absolute paths (run i35hy6: the worktree path).
  { name: "absolute worktree path under projectRoot", raw: `${WORKTREE}/vite.config.ts`, opts: { projectRoot: WORKTREE }, expected: ok("vite.config.ts", "under_root") },
  { name: "absolute worktree path without projectRoot is outside", raw: `${WORKTREE}/vite.config.ts`, expected: refused("absolute_outside", `${WORKTREE}/vite.config.ts`) },
  { name: "projectRoot prefix without a slash boundary is outside", raw: `${WORKTREE}def/x.ts`, opts: { projectRoot: WORKTREE }, expected: refused("absolute_outside", `${WORKTREE}def/x.ts`) },
  { name: "the projectRoot itself is empty", raw: WORKTREE, opts: { projectRoot: WORKTREE }, expected: refused("empty", WORKTREE) },
  { name: "/etc/passwd is outside", raw: "/etc/passwd", expected: refused("absolute_outside", "/etc/passwd") },
  { name: "/ alone is empty", raw: "/", expected: refused("empty", "/") },

  // Home, drive letters and backslashes.
  { name: "~/x is outside", raw: "~/x", expected: refused("absolute_outside", "~/x") },
  { name: "~ alone is outside", raw: "~", expected: refused("absolute_outside", "~") },
  { name: "C:\\x (drive letter) is outside", raw: "C:\\x", expected: refused("absolute_outside", "C:\\x") },
  { name: "D:/x (drive letter, slash) is outside", raw: "D:/x", expected: refused("absolute_outside", "D:/x") },
  { name: "a\\b (backslash) is not a path", raw: "a\\b", expected: refused("not_a_path", "a\\b") },
  { name: "\\\\server\\share (UNC) is not a path", raw: "\\\\server\\share", expected: refused("not_a_path", "\\\\server\\share") },
  { name: "a newline inside is not a path", raw: "a\nb", expected: refused("not_a_path", "a\nb") },

  // Collapsing (run q4z53o and others: ././src/a.ts, src/lib/../a.ts, src/).
  { name: "././src/a.ts drops repeated leading ./", raw: "././src/a.ts", expected: ok("src/a.ts", "dot_slash") },
  { name: "src/lib/../a.ts collapses ..", raw: "src/lib/../a.ts", expected: ok("src/a.ts", "collapsed") },
  { name: "src/ drops the trailing slash", raw: "src/", expected: ok("src", "collapsed") },
  { name: "a/./b drops an inner .", raw: "a/./b", expected: ok("a/b", "collapsed") },
  { name: "a//b drops a repeated slash", raw: "a//b", expected: ok("a/b", "collapsed") },
  { name: "./ alone is empty", raw: "./", expected: refused("empty", "./") },

  // Empty input (run c0sinu and others).
  { name: ". is empty", raw: ".", expected: refused("empty", ".") },
  { name: "empty string is empty", raw: "", expected: refused("empty", "") },
  { name: "three spaces is empty", raw: "   ", expected: refused("empty", "   ") },

  // Packages are returned as paths (run nclx53); telling them apart stays with the callers.
  { name: "@vitejs/plugin-react is returned as a path", raw: "@vitejs/plugin-react", expected: ok("@vitejs/plugin-react") },
  { name: "padding around a path is trimmed", raw: "  src/a.ts  ", expected: ok("src/a.ts") },
];

describe("projectPath", () => {
  for (const row of rows) {
    test(row.name, () => {
      expect(projectPath(row.raw, row.opts)).toEqual(row.expected);
    });
  }
});

describe("samePath", () => {
  test("a web-root spelling and a ./ spelling of one file are the same", () => {
    expect(samePath("/src/main.tsx", "./src/main.tsx")).toBe(true);
  });
  test("two different files are not the same", () => {
    expect(samePath("src/a.ts", "src/b.ts")).toBe(false);
  });
  test("a refused side is never the same", () => {
    expect(samePath("../x", "x")).toBe(false);
    expect(samePath("x", "../x")).toBe(false);
  });
  test("a base joins both sides", () => {
    expect(samePath("./App.css", "App.css", { base: "src", fromBase: "dotted_or_bare" })).toBe(true);
  });
});

describe("canonicalFiles", () => {
  test("tidies, drops repeats in first-seen order, and returns refusals in order", () => {
    expect(canonicalFiles(["./a.ts", "a.ts", "/src/main.tsx", "../x", "b.ts"])).toEqual({
      files: ["a.ts", "src/main.tsx", "b.ts"],
      refused: [{ raw: "../x", kind: "climbs_out" }],
    });
  });
  test("an empty list gives no files and no refusals", () => {
    expect(canonicalFiles([])).toEqual({ files: [], refused: [] });
  });
});
