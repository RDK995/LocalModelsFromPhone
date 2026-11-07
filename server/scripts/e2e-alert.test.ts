import { afterAll, describe, expect, it } from "bun:test";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildOsascriptArgs, MAX_ALERT_CHARS, readAlertAddress, sendAlert } from "./e2e-alert";

/** M63zs-T1 / FR141 (4): the phone alert sender. No test sends a real message and none reads the owner's real config. */

const base = mkdtempSync(join(tmpdir(), "e2e-alert-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));
const FAKE = "+15550001111";

function config(content: string): string {
  const p = join(base, `cfg-${Math.random().toString(36).slice(2)}.json`);
  writeFileSync(p, content);
  return p;
}

describe("readAlertAddress", () => {
  it("reads the to field", () => {
    expect(readAlertAddress(config(JSON.stringify({ to: FAKE })))).toEqual({ ok: true, address: FAKE });
  });
  it("fails plainly for a missing file, bad JSON and an empty or absent to", () => {
    for (const p of [join(base, "nope.json"), config("{not json"), config('{"to":"  "}'), config("{}")]) {
      const r = readAlertAddress(p);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.reason).toContain("no alert address configured");
    }
  });
});

describe("sendAlert", () => {
  it("file transport appends ISO time, tab and text", async () => {
    const f = join(base, "out.log");
    const r = await sendAlert("hello there", { toFile: f });
    expect(r).toEqual({ ok: true, channel: "file", detail: f });
    const line = readFileSync(f, "utf8").trim();
    expect(line).toMatch(/^\d{4}-\d{2}-\d{2}T[\d:.]+Z\thello there$/);
  });
  it("refuses empty text", async () => {
    const r = await sendAlert("   ", { toFile: join(base, "e.log") });
    expect(r.ok).toBe(false);
  });
  it("trims long text to 400 characters", async () => {
    let seen = "";
    await sendAlert("x".repeat(900), { transport: async (t) => ((seen = t), { ok: true, channel: "fake", detail: "" }) });
    expect(seen.length).toBe(MAX_ALERT_CHARS);
    expect(MAX_ALERT_CHARS).toBe(400);
  });
  it("a failing or throwing transport gives ok:false", async () => {
    const a = await sendAlert("hi", { transport: async () => ({ ok: false, channel: "fake", detail: "boom" }) });
    expect(a.ok).toBe(false);
    const b = await sendAlert("hi", {
      transport: async () => {
        throw new Error("kaput");
      },
    });
    expect(b.ok).toBe(false);
    expect(b.detail).toContain("kaput");
  });
  it("real transport with no address configured is ok:false and never throws", async () => {
    const r = await sendAlert("hi", { configPath: join(base, "missing.json") });
    expect(r.ok).toBe(false);
    expect(r.detail).toContain("no alert address configured");
  });
});

describe("buildOsascriptArgs", () => {
  it("passes text and address as argv, never inside the script text", () => {
    const text = 'say "hi" \\ back\nnew line';
    const args = buildOsascriptArgs(text, FAKE);
    expect(args.slice(-2)).toEqual([text, FAKE]);
    const script = args.filter((a, i) => a === "-e" || args[i - 1] === "-e").join("\n");
    expect(script).not.toContain(FAKE);
    expect(script).not.toContain("back");
    expect(script).toContain("on run argv");
    expect(script).toContain("with timeout of 25 seconds");
  });
});

describe("CLI", () => {
  const run = (...a: string[]) => spawnSync("bun", ["run", join(import.meta.dir, "e2e-alert.ts"), ...a], { encoding: "utf8" });
  it("sends to a file and exits 0", () => {
    const f = join(base, "cli.log");
    const r = run("send", "--text", "cli hello", "--to-file", f);
    expect(r.status).toBe(0);
    expect(r.stdout.trim()).toBe("alert: sent via file");
  });
  it("exits 1 with a plain line when not sent", () => {
    const r = run("send", "--text", "cli hello", "--config", join(base, "missing.json"));
    expect(r.status).toBe(1);
    expect(r.stdout.trim()).toBe("alert: not sent: no alert address configured (alert.json missing or has no \"to\")");
  });
  it("exits 1 for empty text", () => {
    expect(run("send", "--text", "", "--to-file", join(base, "z.log")).status).toBe(1);
  });
});
