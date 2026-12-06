import { describe, expect, test } from "bun:test";
import {
  dependencySectionsChanged,
  frozenCheckArgv,
  lockFiles,
  lockfileToCommit,
  manifestFile,
  syncArgvs
} from "./lockfileSync";

const ts = (obj: unknown) => JSON.stringify(obj);

describe("M63zzzf-AC1 TypeScript dependencySectionsChanged", () => {
  const base = {
    name: "app",
    version: "1.0.0",
    scripts: { test: "bun test" },
    dependencies: { left: "1.0.0" },
    devDependencies: { typescript: "5.0.0" },
    optionalDependencies: { fsevents: "2.0.0" },
    peerDependencies: { react: "18.0.0" }
  };

  test("M63zzzf-AC1 added entry in each dependency section -> true", () => {
    for (const section of ["dependencies", "devDependencies", "optionalDependencies", "peerDependencies"]) {
      const sections = base as unknown as Record<string, Record<string, string>>;
      const after = { ...base, [section]: { ...sections[section], added: "1.2.3" } };
      expect({ section, changed: dependencySectionsChanged("typescript", ts(base), ts(after)) }).toEqual({
        section,
        changed: true
      });
    }
  });

  test("M63zzzf-AC1 changed version of an existing dependency -> true", () => {
    const after = structuredClone(base);
    after.dependencies.left = "1.1.0";
    expect(dependencySectionsChanged("typescript", ts(base), ts(after))).toBe(true);
  });

  test("M63zzzf-AC1 scripts-only change -> false", () => {
    const after = structuredClone(base);
    after.scripts.test = "bun test --watch";
    expect(dependencySectionsChanged("typescript", ts(base), ts(after))).toBe(false);
  });

  test("M63zzzf-AC1 name-only change -> false", () => {
    const after = structuredClone(base);
    after.name = "renamed";
    expect(dependencySectionsChanged("typescript", ts(base), ts(after))).toBe(false);
  });

  test("M63zzzf-AC1 same deps in different key order -> false", () => {
    const after = {
      ...base,
      dependencies: { left: "1.0.0", zeta: "2.0.0", alpha: "1.0.0" },
      devDependencies: { typescript: "5.0.0" }
    };
    const before = { ...base, dependencies: { alpha: "1.0.0", left: "1.0.0", zeta: "2.0.0" } };
    expect(dependencySectionsChanged("typescript", ts(before), ts(after))).toBe(false);
  });

  test("M63zzzf-AC1 before null and after with dependencies -> true", () => {
    expect(dependencySectionsChanged("typescript", null, ts({ dependencies: { left: "1.0.0" } }))).toBe(true);
  });

  test("M63zzzf-AC1 before null and after with no dependency sections -> false", () => {
    expect(dependencySectionsChanged("typescript", null, ts({ name: "app", scripts: {} }))).toBe(false);
  });

  test("M63zzzf-AC1 unparsable after -> true", () => {
    expect(dependencySectionsChanged("typescript", ts(base), "{ not json")).toBe(true);
  });
});

describe("M63zzzf-AC1 Python dependencySectionsChanged", () => {
  const pyproject = [
    "[project]",
    'name = "app"',
    'version = "0.1.0"',
    "dependencies = [",
    '  "requests>=2.0",',
    '  "rich>=13",',
    "]",
    "",
    "[project.optional-dependencies]",
    'docs = ["sphinx>=7"]',
    "",
    "[dependency-groups]",
    'dev = ["pytest>=8"]',
    "",
    "[tool.x]",
    'mode = "fast"',
    ""
  ].join("\n");

  test("M63zzzf-AC1 added entry to multi-line [project].dependencies -> true", () => {
    const after = pyproject.replace('  "rich>=13",', '  "rich>=13",\n  "httpx>=0.27",');
    expect(dependencySectionsChanged("python", pyproject, after)).toBe(true);
  });

  test("M63zzzf-AC1 added entry in [project.optional-dependencies] -> true", () => {
    const after = pyproject.replace('docs = ["sphinx>=7"]', 'docs = ["sphinx>=7"]\nlint = ["ruff>=0.5"]');
    expect(dependencySectionsChanged("python", pyproject, after)).toBe(true);
  });

  test("M63zzzf-AC1 added entry in [dependency-groups] -> true", () => {
    const after = pyproject.replace('dev = ["pytest>=8"]', 'dev = ["pytest>=8"]\ntypes = ["mypy>=1"]');
    expect(dependencySectionsChanged("python", pyproject, after)).toBe(true);
  });

  test("M63zzzf-AC1 name-only change -> false", () => {
    const after = pyproject.replace('name = "app"', 'name = "renamed"');
    expect(dependencySectionsChanged("python", pyproject, after)).toBe(false);
  });

  test("M63zzzf-AC1 [tool.x] change -> false", () => {
    const after = pyproject.replace('mode = "fast"', 'mode = "slow"');
    expect(dependencySectionsChanged("python", pyproject, after)).toBe(false);
  });

  test("M63zzzf-AC1 comment and blank-line-only change inside dependencies -> false", () => {
    const after = pyproject.replace(
      '  "requests>=2.0",',
      '  # http client\n\n  "requests>=2.0",'
    );
    expect(dependencySectionsChanged("python", pyproject, after)).toBe(false);
  });
});

describe("M63zzzf-AC1 command and file names", () => {
  test("M63zzzf-AC1 manifestFile returns the manifest per language", () => {
    expect(manifestFile("typescript")).toBe("package.json");
    expect(manifestFile("python")).toBe("pyproject.toml");
  });

  test("M63zzzf-AC1 lockFiles returns the lockfile paths per language", () => {
    expect(lockFiles("typescript")).toEqual(["bun.lock", "bun.lockb"]);
    expect(lockFiles("python")).toEqual(["uv.lock"]);
  });

  test("M63zzzf-AC1 lockfileToCommit returns the lockfile per language", () => {
    expect(lockfileToCommit("typescript")).toBe("bun.lock");
    expect(lockfileToCommit("python")).toBe("uv.lock");
  });

  test("M63zzzf-AC1 frozenCheckArgv returns the frozen check per language", () => {
    expect(frozenCheckArgv("typescript")).toEqual(["bun", "install", "--frozen-lockfile"]);
    expect(frozenCheckArgv("python")).toEqual(["uv", "lock", "--check"]);
  });

  test("M63zzzf-AC1 syncArgvs returns the sync commands per language", () => {
    expect(syncArgvs("typescript")).toEqual([["bun", "install"]]);
    expect(syncArgvs("python")).toEqual([
      ["uv", "lock"],
      ["uv", "sync"]
    ]);
  });
});
