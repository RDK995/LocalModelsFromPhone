import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { classifyStep, loadKnownGood, startScriptedModel, type ScriptedModel } from "./e2e-scripted-model";

const running: ScriptedModel[] = [];
afterEach(() => {
  for (const m of running.splice(0)) m.stop();
});

function folder(manifest: unknown, files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), "scripted-model-"));
  writeFileSync(join(dir, "manifest.json"), typeof manifest === "string" ? manifest : JSON.stringify(manifest));
  for (const [name, content] of Object.entries(files)) writeFileSync(join(dir, name), content);
  return dir;
}
const props = (...keys: string[]) => ({ type: "object", properties: Object.fromEntries(keys.map((k) => [k, {}])) });
async function chat(url: string, keys: string[], text = "hello"): Promise<Response> {
  return fetch(`${url}/api/chat`, {
    method: "POST",
    body: JSON.stringify({ model: "m", stream: false, format: props(...keys), messages: [{ role: "user", content: text }] }),
  });
}
const content = async (r: Response) => ((await r.json()) as any).message.content as string;

const basic = () =>
  folder(
    {
      feature: "f",
      steps: [
        { step: "plan", match: { keys: "tasks" }, replies: ["p1.json", "p2.json"] },
        { step: "ask", match: { keys: "enough,questions" }, replies: ["q1.json"] },
      ],
    },
    { "p1.json": "PLAN-1", "p2.json": "PLAN-2", "q1.json": "ASK-1" },
  );

describe("scripted model", () => {
  test("(a)(b) serves replies by step in order, interleaved, and records requests", async () => {
    const log = join(folder({ feature: "x", steps: [] }, {}), "requests.jsonl");
    const m = startScriptedModel(basic(), { requestLog: log });
    running.push(m);
    expect(await content(await chat(m.url, ["tasks"]))).toBe("PLAN-1");
    expect(await content(await chat(m.url, ["enough", "questions"]))).toBe("ASK-1");
    expect(await content(await chat(m.url, ["tasks"]))).toBe("PLAN-2");
    const reqs = m.requests();
    expect(reqs.map((r) => r.step)).toEqual(["plan", "ask", "plan"]);
    expect(reqs.map((r) => r.reply)).toEqual(["p1.json", "q1.json", "p2.json"]);
    expect(reqs[0]!.keys).toBe("tasks");
    expect(typeof reqs[0]!.at).toBe("string");
    const lines = readFileSync(log, "utf8").trim().split("\n");
    expect(lines.length).toBe(3);
    expect(JSON.parse(lines[1]!).step).toBe("ask");
    expect(m.failures()).toEqual([]);
    expect(m.remaining()).toEqual({ plan: 0, ask: 0 });
  });

  test("(c) unexpected keys fail, naming the keys, with an HTTP error", async () => {
    const m = startScriptedModel(basic());
    running.push(m);
    const r = await chat(m.url, ["zzz"]);
    expect(r.status).toBe(500);
    const f = m.failures();
    expect(f.length).toBe(1);
    expect(f[0]!.kind).toBe("unexpected");
    expect(f[0]!.keys).toBe("zzz");
    expect(f[0]!.detail).toContain("zzz");
    expect(m.requests()[0]!.step).toBeNull();
  });

  test("(d) a step with no replies left fails as exhausted, naming the step", async () => {
    const m = startScriptedModel(basic());
    running.push(m);
    await chat(m.url, ["enough", "questions"]);
    const r = await chat(m.url, ["enough", "questions"]);
    expect(r.status).toBe(500);
    const f = m.failures();
    expect(f[0]!.kind).toBe("exhausted");
    expect(f[0]!.step).toBe("ask");
    expect(f[0]!.detail).toContain("ask");
  });

  test("(e) steps with the same keys are told apart by match.text", async () => {
    const dir = folder(
      {
        feature: "f",
        steps: [
          { step: "red", match: { keys: "action", text: "RED-MARK" }, replies: ["r.json"] },
          { step: "green", match: { keys: "action", text: "GREEN-MARK" }, replies: ["g.json"] },
          { step: "any", match: { keys: "action" }, replies: ["a.json"] },
        ],
      },
      { "r.json": "R", "g.json": "G", "a.json": "A" },
    );
    const m = startScriptedModel(dir);
    running.push(m);
    expect(await content(await chat(m.url, ["action"], "x GREEN-MARK y"))).toBe("G");
    expect(await content(await chat(m.url, ["action"], "RED-MARK"))).toBe("R");
    expect(await content(await chat(m.url, ["action"], "plain"))).toBe("A");
    const manifest = loadKnownGood(dir);
    const ambiguous = { ...manifest, steps: [manifest.steps[0]!, { ...manifest.steps[0]!, step: "red2" }] };
    const c = classifyStep(ambiguous, { format: props("action"), messages: [{ content: "RED-MARK" }] });
    expect(c.step).toBeNull();
    expect(c.detail).toContain("red");
    expect(c.detail).toContain("red2");
  });

  test("(f) loadKnownGood names the bad entry", () => {
    const missing = folder({ feature: "f", steps: [{ step: "plan", match: { keys: "tasks" }, replies: ["nope.json"] }] }, {});
    expect(() => loadKnownGood(missing)).toThrow(/plan.*nope\.json|nope\.json.*plan/);
    const bad = folder({ feature: "f", steps: [{ step: "plan", replies: [] }] }, {});
    expect(() => loadKnownGood(bad)).toThrow(/plan/);
    expect(() => loadKnownGood(folder("{not json", {}))).toThrow(/manifest/);
    const notAsked = folder({ feature: "f", steps: [{ step: "never", match: { keys: "x" }, replies: [], not_asked: true }] }, {});
    expect(loadKnownGood(notAsked).steps[0]!.not_asked).toBe(true);
    const emptyNotFlagged = folder({ feature: "f", steps: [{ step: "never", match: { keys: "x" }, replies: [] }] }, {});
    expect(() => loadKnownGood(emptyNotFlagged)).toThrow(/never/);
  });
});

describe("scripted model: messages log and failure callback (M63zzzzzze T3)", () => {
  test("(g) messagesLog records step, keys, format and the request's messages; onFailure is called per failure", async () => {
    const log = join(folder({ feature: "x", steps: [] }, {}), "messages.jsonl");
    const seen: string[] = [];
    const m = startScriptedModel(basic(), { messagesLog: log, messagesMaxChars: 5, onFailure: (f) => seen.push(`${f.kind}:${f.keys}`) });
    running.push(m);
    expect(await content(await chat(m.url, ["tasks"], "plan this please"))).toBe("PLAN-1");
    expect((await chat(m.url, ["nope"])).status).toBe(500);
    const lines = readFileSync(log, "utf8").trim().split("\n").map((l) => JSON.parse(l));
    expect(lines.length).toBe(2);
    expect(lines[0].step).toBe("plan");
    expect(lines[0].keys).toBe("tasks");
    expect(Object.keys(lines[0].format.properties)).toEqual(["tasks"]);
    expect(lines[0].messages[0].role).toBe("user");
    expect(lines[0].messages[0].content.startsWith("plan ")).toBe(true);
    expect(lines[0].messages[0].content).toContain("[cut 11 chars]");
    expect(lines[1].step).toBe(null);
    expect(seen).toEqual(["unexpected:nope"]);
  });
});
