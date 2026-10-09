import { describe, it, expect, afterAll } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { parseWorkerAction } from "./workerTurn";
import { readRange, resolveInside, searchFiles, MAX_READ_LINES } from "./workerActions";

const root = mkdtempSync(join(tmpdir(), "worker-actions-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));
const wt = join(root, "wt");
mkdirSync(join(wt, "src"), { recursive: true });
mkdirSync(join(wt, "node_modules/x"), { recursive: true });
writeFileSync(join(wt, "src/a.ts"), "one\ntwo\nthree\nneedle here\n");
writeFileSync(join(wt, "node_modules/x/i.js"), "needle hidden\n");
writeFileSync(join(root, "secret.txt"), "needle outside\n");
symlinkSync(join(root, "secret.txt"), join(wt, "link.txt"));

describe("parseWorkerAction", () => {
  it("accepts each of the five actions", () => {
    expect(parseWorkerAction('{"action":"read","path":"a","start_line":1,"end_line":2}')).toEqual({ action: { action: "read", path: "a", start_line: 1, end_line: 2 } });
    expect(parseWorkerAction('{"action":"search","query":"q"}')).toEqual({ action: { action: "search", query: "q" } });
    expect(parseWorkerAction('{"action":"search","query":"q","path":"src"}')).toEqual({ action: { action: "search", query: "q", path: "src" } });
    expect(parseWorkerAction('{"action":"edit","path":"a","search":"","replace":"x"}')).toEqual({ action: { action: "edit", path: "a", search: "", replace: "x" } });
    expect(parseWorkerAction('{"action":"check","check":"unit"}')).toEqual({ action: { action: "check", check: "unit" } });
    expect(parseWorkerAction('{"action":"check","command":"bun test src/a.test.ts"}')).toEqual({ action: { action: "check", command: "bun test src/a.test.ts" } });
    expect(parseWorkerAction('{"action":"finish","summary":"s"}')).toEqual({ action: { action: "finish", summary: "s" } });
  });
  it("rejects bad replies with a reason", () => {
    for (const bad of ["nope", "[]", "null", '{"action":"rm"}', '{"action":"read","path":"a"}', '{"action":"read","path":"a","start_line":"1","end_line":2}', '{"action":"check","check":"deploy"}', '{"action":"check","check":"unit","command":"bun test"}', '{"action":"check","command":5}', '{"action":"check"}', '{"action":"search","query":1}']) {
      const r = parseWorkerAction(bad);
      expect("error" in r).toBe(true);
    }
  });
});

describe("path rules", () => {
  it("rejects absolute, outside, symlink-escaping and missing paths", () => {
    expect(readRange(wt, { action: "read", path: "/etc/passwd", start_line: 1, end_line: 2 }).ok).toBe(false);
    expect(readRange(wt, { action: "read", path: "../secret.txt", start_line: 1, end_line: 2 }).ok).toBe(false);
    expect(readRange(wt, { action: "read", path: "link.txt", start_line: 1, end_line: 2 }).ok).toBe(false);
    const missing = readRange(wt, { action: "read", path: "src/none.ts", start_line: 1, end_line: 2 });
    expect(missing.ok).toBe(false);
    expect(missing.text).toContain("src/none.ts");
    expect("error" in resolveInside(wt, "../x")).toBe(true);
  });
});

describe("read and search", () => {
  it("reads a numbered range, clamped to the file", () => {
    const r = readRange(wt, { action: "read", path: "src/a.ts", start_line: 2, end_line: 99 });
    expect(r.ok).toBe(true);
    expect(r.text).toContain("2: two\n3: three\n4: needle here");
    expect(r.text).not.toContain("1: one");
  });
  it("caps a long read", () => {
    writeFileSync(join(wt, "long.txt"), Array.from({ length: 1000 }, (_, i) => `l${i}`).join("\n"));
    const r = readRange(wt, { action: "read", path: "long.txt", start_line: 1, end_line: 1000 });
    expect(r.text).toContain(`${MAX_READ_LINES}: l${MAX_READ_LINES - 1}`);
    expect(r.text).not.toContain(`${MAX_READ_LINES + 1}: `);
    expect(r.text).toContain("Stopped at");
  });
  it("searches, skipping node_modules, and says when nothing matches", () => {
    const r = searchFiles(wt, { action: "search", query: "needle" });
    expect(r.text).toContain("src/a.ts:4: needle here");
    expect(r.text).not.toContain("hidden");
    expect(searchFiles(wt, { action: "search", query: "zzz" }).text).toContain("No matches");
    expect(searchFiles(wt, { action: "search", query: "two", path: "src/a.ts" }).text).toContain("src/a.ts:2: two");
    expect(searchFiles(wt, { action: "search", query: "two", path: "nope" }).ok).toBe(false);
  });
});
