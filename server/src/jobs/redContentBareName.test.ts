import { describe, it, expect } from "bun:test";
import { redContentCheck } from "./redContent";

// Run vzcoje's attempt-1 red test for src/index.test.ts, verbatim (FR191 (3), AC190 (b)).
// Source: .harness/evidence/e2e/2026-11-10T03-49-27-072Z-vzcoje/jobs/85a2fabe-8324-4009-bc12-ce8f227cd54e.json,
// field model_calls[4].reply (the worker's first edit of src/index.test.ts; its JSON "content" value).
// It reads the page by the bare name 'index.html' next to the test; the task's file is src/index.html, not yet written.
const VZCOJE_ATTEMPT_1 = String.raw`import { test } from 'bun:test';
import * as fs from 'fs';
import * as path from 'path';

const htmlContent = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');

// Helper to check if the HTML content contains a given selector/element
test('HTML skeleton has header element', () => {
  const regex = /<header[\s>]/i;
  const found = htmlContent.match(regex);
  if (!found) throw new Error('HTML skeleton is missing <header>');
});

test('HTML skeleton has input field with placeholder attribute', () => {
  const regex = /<input[^>]+placeholder=["'][^"']+["'][^>]*>/i;
  const found = htmlContent.match(regex);
  if (!found) throw new Error('Input field is missing placeholder attribute or not present');
});

test('HTML skeleton has button', () => {
  const regex = /<button[\s>]/i;
  const found = htmlContent.match(regex);
  if (!found) throw new Error('HTML skeleton is missing <button>');
});

test('HTML skeleton has paragraph tag', () => {
  const regex = /<p[\s>][\s\S]*?<\/p>/i;
  const found = htmlContent.match(regex);
  if (!found) throw new Error('HTML skeleton is missing <p> element');
});
`;

describe("redContentCheck with a bare task file name (FR191 (3), AC190 (b))", () => {
  it("accepts vzcoje's attempt-1 test that reads index.html next to the test", () => {
    const r = redContentCheck({ testFile: "src/index.test.ts", source: VZCOJE_ATTEMPT_1, taskFiles: ["src/index.html"], exists: () => false });
    expect(r.reason ?? "").not.toContain("does not use");
    expect(r.reason).toBeNull();
  });

  it("still turns down the same test when it never names the page", () => {
    const source = VZCOJE_ATTEMPT_1.replace("'index.html'", "'other.html'");
    const r = redContentCheck({ testFile: "src/index.test.ts", source, taskFiles: ["src/index.html"], exists: () => false });
    expect(r.reason).toContain("does not use");
  });
});
