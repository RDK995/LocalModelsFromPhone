import { afterAll, describe, expect, it } from "bun:test";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { MAX_ALERT_CHARS, readNtfyConfig, sendAlert } from "./e2e-alert";

/** M63zs-T1c / FR141 (4): the phone alert sender. No test sends a real message and none reads the owner's real config. */

const base = mkdtempSync(join(tmpdir(), "e2e-alert-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));
const TOPIC = "test-topic-123";
const SERVER = "https://ntfy.example.test";
const good = () => config(JSON.stringify({ ntfy_server: SERVER, ntfy_topic: TOPIC }));
const MASK = "<owner's ntfy topic>";

function config(content: string): string {
  const p = join(base, `cfg-${Math.random().toString(36).slice(2)}.json`);
  writeFileSync(p, content);
  return p;
}

describe("readNtfyConfig", () => {
  it("reads server and topic", () => {
    expect(readNtfyConfig(good())).toEqual({ ok: true, server: SERVER, topic: TOPIC });
  });
  it("fails plainly, without the topic in the reason, for each bad case", () => {
    const bad = [
      join(base, "nope.json"),
      config("{not json"),
      config("{}"),
      config(JSON.stringify({ ntfy_server: "http://ntfy.example.test", ntfy_topic: TOPIC })),
      config(JSON.stringify({ ntfy_server: 5, ntfy_topic: TOPIC })),
      config(JSON.stringify({ ntfy_server: SERVER, ntfy_topic: "" })),
      config(JSON.stringify({ ntfy_server: SERVER, ntfy_topic: "has space" })),
      config(JSON.stringify({ ntfy_server: SERVER, ntfy_topic: "a/b" })),
      config(JSON.stringify({ ntfy_server: SERVER, ntfy_topic: "x".repeat(65) })),
    ];
    for (const p of bad) {
      const r = readNtfyConfig(p);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.reason).not.toContain(TOPIC);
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
  it("ntfy: POSTs the text to <server>/<topic> with a Title header", async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    const fetchImpl = async (url: string, init: RequestInit) => (calls.push({ url, init }), new Response('{"id":"abc"}', { status: 200 }));
    const r = await sendAlert("hello phone", { configPath: good(), fetchImpl });
    expect(r.ok).toBe(true);
    expect(r.channel).toBe("ntfy");
    expect(r.detail).toBe("HTTP 200, id abc");
    expect(calls.length).toBe(1);
    expect(calls[0].url).toBe(`${SERVER}/${TOPIC}`);
    expect(calls[0].init.method).toBe("POST");
    expect(calls[0].init.body).toBe("hello phone");
    expect((calls[0].init.headers as Record<string, string>).Title).toBe("Test loop");
  });
  it("ntfy: a trailing slash on the server is handled", async () => {
    const urls: string[] = [];
    const fetchImpl = async (url: string) => (urls.push(url), new Response("{}", { status: 200 }));
    const cfg = config(JSON.stringify({ ntfy_server: `${SERVER}//`, ntfy_topic: TOPIC }));
    const r = await sendAlert("hi", { configPath: cfg, fetchImpl });
    expect(r.ok).toBe(true);
    expect(urls).toEqual([`${SERVER}/${TOPIC}`]);
  });
  it("ntfy: a 500 reply is ok:false", async () => {
    const r = await sendAlert("hi", { configPath: good(), fetchImpl: async () => new Response("oops", { status: 500 }) });
    expect(r.ok).toBe(false);
    expect(r.detail).toContain("500");
    expect(r.detail).not.toContain(TOPIC);
  });
  it("ntfy: a thrown fetch error that contains the URL is masked and never throws", async () => {
    const fetchImpl = async (url: string): Promise<Response> => {
      throw new Error(`connect failed for ${url} (again: ${TOPIC})`);
    };
    const r = await sendAlert("hi", { configPath: good(), fetchImpl });
    expect(r.ok).toBe(false);
    expect(r.detail).not.toContain(TOPIC);
    expect(r.detail).toContain(MASK);
  });
  it("ntfy: each bad config is ok:false and fetch is never called", async () => {
    let called = 0;
    const fetchImpl = async () => (called++, new Response("{}", { status: 200 }));
    for (const p of [join(base, "missing.json"), config("{bad"), config(JSON.stringify({ ntfy_server: "http://x.test", ntfy_topic: TOPIC })), config(JSON.stringify({ ntfy_server: SERVER, ntfy_topic: "" }))]) {
      const r = await sendAlert("hi", { configPath: p, fetchImpl });
      expect(r.ok).toBe(false);
      expect(r.detail).not.toContain(TOPIC);
    }
    expect(called).toBe(0);
  });
  it("ntfy: empty text is refused before any fetch", async () => {
    let called = 0;
    const r = await sendAlert("  ", { configPath: good(), fetchImpl: async () => (called++, new Response("{}")) });
    expect(r.ok).toBe(false);
    expect(called).toBe(0);
  });
  it("ntfy: long text is trimmed to 400 before it is posted", async () => {
    let body = "";
    await sendAlert("y".repeat(900), { configPath: good(), fetchImpl: async (_u: string, i: RequestInit) => ((body = String(i.body)), new Response("{}")) });
    expect(body.length).toBe(MAX_ALERT_CHARS);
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
    expect(r.stdout.trim()).toMatch(/^alert: not sent: /);
  });
  it("exits 1 for empty text", () => {
    expect(run("send", "--text", "", "--to-file", join(base, "z.log")).status).toBe(1);
  });
});
