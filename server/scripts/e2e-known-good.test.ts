/**
 * FR244 (1) / FR244 (4), AC243: the known-good folders match the test features list. One folder per feature in
 * .harness/e2e/test-features.json and no other folder; each folder's README names a commit; each manifest loads with
 * loadKnownGood; every reply file is listed by exactly one step; and every reply parses as a plain object whose keys
 * are all in its step's match.keys.
 */
import { describe, expect, test } from "bun:test";
import { copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadKnownGood } from "./e2e-scripted-model";

const ROOT = join(import.meta.dir, "..", "..");

const featureNames = (root: string): string[] => {
  const raw = JSON.parse(readFileSync(join(root, ".harness", "e2e", "test-features.json"), "utf8"));
  return (raw.features as Array<{ name: string }>).map((f) => f.name);
};

const knownGoodDir = (root: string) => join(root, ".harness", "e2e", "known-good");

const folderNames = (root: string): string[] =>
  readdirSync(knownGoodDir(root), { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name);

/** Problems with the set of folders: a feature with no folder, or a folder that is not a feature. */
function setProblems(root: string): string[] {
  const features = featureNames(root);
  const folders = folderNames(root);
  const problems: string[] = [];
  for (const f of features) if (!folders.includes(f)) problems.push(`feature "${f}" has no folder in known-good/`);
  for (const d of folders) if (!features.includes(d)) problems.push(`folder "${d}" in known-good/ is not a feature in test-features.json`);
  return problems;
}

/** Problems inside one feature's folder. Each message starts with the feature name. */
function checkFeature(root: string, name: string): string[] {
  const dir = join(knownGoodDir(root), name);
  const problems: string[] = [];

  const readme = join(dir, "README.md");
  if (!existsSync(readme)) {
    problems.push(`${name}: README.md is missing`);
  } else {
    const lines = readFileSync(readme, "utf8").split("\n");
    const namesCommit = lines.some((l) => /commit/i.test(l) && /`[0-9a-f]{7,40}`/.test(l));
    if (!namesCommit) problems.push(`${name}: README.md names no commit (a backticked hex id of 7-40 characters on a line with "commit")`);
  }

  let known: ReturnType<typeof loadKnownGood>;
  try {
    known = loadKnownGood(dir);
  } catch (e) {
    problems.push(`${name}: manifest.json does not load: ${(e as Error).message}`);
    return problems;
  }
  if (known.feature !== name) problems.push(`${name}: manifest.json says feature "${known.feature}"`);

  const listed = new Map<string, number>();
  for (const step of known.steps) {
    if (step.not_asked === true && step.replies.length > 0) {
      problems.push(`${name}: step "${step.step}" is not_asked but lists replies`);
    }
    const allowed = new Set(step.match.keys.split(","));
    for (const file of step.replies) {
      listed.set(file, (listed.get(file) ?? 0) + 1);
      // loadKnownGood has already failed for a listed file that is missing, so its content is here.
      let parsed: unknown;
      try {
        parsed = JSON.parse(known.contents[file]!);
      } catch {
        problems.push(`${name}: reply "${file}" (step "${step.step}") is not valid JSON`);
        continue;
      }
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        problems.push(`${name}: reply "${file}" (step "${step.step}") is not a plain object`);
        continue;
      }
      for (const key of Object.keys(parsed)) {
        if (!allowed.has(key)) {
          problems.push(`${name}: reply "${file}" has key "${key}" which is not in step "${step.step}" keys (${step.match.keys})`);
        }
      }
    }
  }

  for (const file of readdirSync(dir)) {
    if (!file.endsWith(".json") || file === "manifest.json") continue;
    const n = listed.get(file) ?? 0;
    if (n !== 1) problems.push(`${name}: reply "${file}" is listed by ${n} steps (must be exactly one)`);
  }
  return problems;
}

/** Every problem under the repo root's known-good folders, feature set included. */
function checkKnownGood(root: string): string[] {
  const problems = setProblems(root);
  for (const name of featureNames(root)) {
    if (folderNames(root).includes(name)) problems.push(...checkFeature(root, name));
  }
  return problems;
}

describe("known-good folders (FR244 (1), FR244 (4), AC243)", () => {
  test("one folder per feature in test-features.json and no other folder", () => {
    expect(setProblems(ROOT)).toEqual([]);
  });

  test.each(featureNames(ROOT))("%s: README names a commit, manifest loads, replies parse in their step's format", (name) => {
    expect(checkFeature(ROOT, name)).toEqual([]);
  });

  test("a broken copy (an extra key in one reply) gives problems that name the feature", () => {
    const tmp = mkdtempSync(join(tmpdir(), "known-good-broken-"));
    try {
      const feature = "e2e-word-count";
      const from = join(knownGoodDir(ROOT), feature);
      const to = join(knownGoodDir(tmp), feature);
      mkdirSync(knownGoodDir(tmp), { recursive: true });
      cpSync(from, to, { recursive: true });
      copyFileSync(join(ROOT, ".harness", "e2e", "test-features.json"), join(tmp, ".harness", "e2e", "test-features.json"));
      const replyPath = join(to, "03-feature-plan.json");
      const reply = JSON.parse(readFileSync(replyPath, "utf8"));
      writeFileSync(replyPath, JSON.stringify({ ...reply, bogus_key: "x" }, null, 2));

      const problems = checkKnownGood(tmp);
      expect(problems.length).toBeGreaterThan(0);
      expect(problems.some((p) => p.startsWith(feature) && p.includes("bogus_key"))).toBe(true);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });
});
