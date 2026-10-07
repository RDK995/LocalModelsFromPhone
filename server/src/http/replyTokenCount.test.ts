import { describe, it, expect } from "bun:test";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import type { OllamaChatResponse } from "../ollama/client";
import { GenerationManager, type GenerationWebTools } from "../generations/manager";
import type { ResearchWebTools } from "../generations/research";
import type { WebEvent } from "../web/tools";

// M29-AC1 (FR60): the done event's eval_count is Ollama's eval_count summed over every model call.

const TOKEN = "test-token";
const headers = () => ({ "Content-Type": "application/json", Authorization: `Bearer ${TOKEN}` });

function chunk(content: string, done: boolean, evalCount = 0, thinking?: string, extra: object = {}): OllamaChatResponse {
  return {
    model: "fake-model",
    created_at: "",
    message: { role: "assistant", content, ...(thinking ? { thinking } : {}) },
    done,
    total_duration: 0,
    load_duration: 0,
    prompt_eval_count: 0,
    prompt_eval_duration: 0,
    eval_count: done ? evalCount : 0,
    eval_duration: done ? 1e9 : 0,
    ...extra,
  } as OllamaChatResponse;
}

function parseSSE(text: string): Array<{ event: string; data: string }> {
  return text
    .split("\n\n")
    .map((b) => b.split("\n").filter((l) => !l.startsWith(":")).join("\n"))
    .filter((b) => b.trim().length > 0)
    .map((b) => {
      const lines = b.split("\n");
      return {
        event: lines.find((l) => l.startsWith("event: "))?.slice(7) ?? "",
        data: lines.find((l) => l.startsWith("data: "))?.slice(6) ?? "",
      };
    });
}

const fakeWeb: GenerationWebTools & ResearchWebTools = {
  tools: () => [{ type: "function", function: { name: "web_search", description: "d", parameters: {} } }] as any,
  systemNote: () => "SYSTEM NOTE",
  execute: async () => ({ toolResult: "result", events: [] }),
  async search(query) {
    const results = [1, 2, 3].map((i) => ({ title: `T ${query} ${i}`, url: `https://${query}.example/${i}`, snippet: "s" }));
    return { results, events: [] as WebEvent[] };
  },
  async read(url, _signal, numberPage) {
    const n = numberPage(url);
    return { page: { n, title: `Title ${url}`, url, text: `Fact for ${url}. More words.`, truncated: false }, events: [] as WebEvent[] };
  },
};

function start(chat: (request: any, callIndex: number) => AsyncGenerator<OllamaChatResponse>) {
  const requests: any[] = [];
  const client: OllamaStateClient = {
    tags: async () => ({ models: [{ name: "fake-model", modified_at: "", size: 1, digest: "d" }] }),
    ps: async () =>
      ({
        models: [
          { name: "fake-model", model: "fake-model", size: 1, digest: "d", details: { family: "", parameter_size: "", quantization_level: "" }, expires_at: "", size_vram: 0 },
        ],
      }) as any,
    show: async () => ({ capabilities: ["completion", "tools"] }),
    load: async () => {},
    unload: async () => {},
    chat: ((request: any) => {
      requests.push(JSON.parse(JSON.stringify(request)));
      return chat(request, requests.length - 1);
    }) as never,
  };
  setValidToken(TOKEN);
  const server = createServer({
    ollama: client,
    manager: new GenerationManager(client, fakeWeb, { noteMinWords: 0, noteMinRelevance: -1 }),
    port: 0,
    researchModel: "fake-model",
  });
  const base = `http://127.0.0.1:${server.port}`;
  return { requests, server, base };
}

async function runChat(s: ReturnType<typeof start>, body: object) {
  const chat = await fetch(`${s.base}/v1/chat`, { method: "POST", headers: headers(), body: JSON.stringify(body) });
  const genId = chat.headers.get("x-generation-id")!;
  const events = parseSSE(await chat.text());
  const replay = parseSSE(await (await fetch(`${s.base}/v1/generations/${genId}/events`, { headers: headers() })).text());
  const doneOf = (list: typeof events) => JSON.parse(list.filter((e) => e.event === "done").pop()!.data);
  return { done: doneOf(events), replayDone: doneOf(replay) };
}

const userBody = { model: "fake-model", messages: [{ role: "user", content: "hello" }] };

describe("reply token count on the done event (M29 FR60)", () => {
  it("ordinary reply: eval_count is the single call's eval_count, thinking included", async () => {
    // Ollama's eval_count (13) already counts the thinking tokens; nothing is added for them.
    const s = start(async function* () {
      yield chunk("", false, 0, "thinking hard");
      yield chunk("hi", false);
      yield chunk("", true, 13);
    });
    try {
      const r = await runChat(s, userBody);
      expect(r.done.status).toBe("complete");
      expect(r.done.eval_count).toBe(13);
      expect(r.done.tokens_per_second).toBeCloseTo(13, 5);
      expect(Object.keys(r.done).sort()).toEqual(["eval_count", "model", "status", "tokens_per_second"]);
      expect(r.replayDone).toEqual(r.done);
    } finally {
      s.server.stop(true);
    }
  });

  it("web reply: eval_count is the sum over every tool round's model call", async () => {
    const counts = [5, 7, 11];
    const toolCall = { toolCalls: [{ function: { name: "web_search", arguments: { query: "q" } } }] };
    const s = start(async function* (_req, i) {
      if (i < 2) {
        yield chunk("", false, 0, undefined, toolCall);
        yield chunk("", true, counts[i]!);
      } else {
        yield chunk("answer", false);
        yield chunk("", true, counts[i]!);
      }
    });
    try {
      const r = await runChat(s, { ...userBody, web: true });
      expect(s.requests.length).toBe(3);
      expect(r.done.status).toBe("complete");
      expect(r.done.eval_count).toBe(23);
      // 23 tokens over 3 s of summed eval_duration.
      expect(r.done.tokens_per_second).toBeCloseTo(23 / 3, 5);
      expect(Object.keys(r.done).sort()).toEqual(["eval_count", "model", "status", "tokens_per_second"]);
      expect(r.replayDone).toEqual(r.done);
    } finally {
      s.server.stop(true);
    }
  });

  it("web reply with no eval_count anywhere falls back to the content chunk count", async () => {
    const s = start(async function* () {
      yield { ...chunk("a", false) };
      yield { ...chunk("b", false) };
      const { eval_count: _drop, ...rest } = chunk("", true) as any;
      yield rest as OllamaChatResponse;
    });
    try {
      const r = await runChat(s, { ...userBody, web: true });
      expect(r.done.eval_count).toBe(2);
    } finally {
      s.server.stop(true);
    }
  });

  it("deep research: eval_count is the sum over every model call in the run, retries included", async () => {
    const perCall: number[] = [];
    const s = start(async function* (request, i) {
      const keys = Object.keys(request.format?.properties ?? {});
      const userText = request.messages.map((m: any) => m.content).join("\n");
      let reply: unknown;
      if (keys.includes("brief")) reply = { brief: "About cats" };
      else if (keys.includes("sub_questions")) reply = { sub_questions: ["sq one", "sq two", "sqthree"] };
      else if (keys.includes("queries")) reply = { queries: ["alpha", "beta", "gamma"] };
      else if (keys.includes("pages")) reply = { pages: [1, 2] };
      else if (keys.includes("notes")) {
        const m = userText.match(/Fact for (\S+?)\./);
        reply = { notes: m ? [{ quote: `Fact for ${m[1]}`, claim: `claim ${m[1]}` }] : [] };
      } else if (keys.includes("enough")) reply = { enough: true };
      else if (keys.includes("report")) reply = { report: "Cats sleep [1]." };
      else throw new Error("unknown step");
      const count = 3 + i; // distinct per call
      perCall.push(count);
      // The very first call is invalid JSON, so it is retried: both attempts count.
      const content = i === 0 ? "not json" : JSON.stringify(reply);
      yield chunk("", false, 0, "thinking");
      yield chunk(content, false);
      yield chunk("", true, count);
    });
    try {
      const r = await runChat(s, { ...userBody, web: true, deep_research: true });
      expect(r.done.status).toBe("complete");
      expect(s.requests.length).toBeGreaterThan(6);
      expect(perCall.length).toBe(s.requests.length);
      const total = perCall.reduce((a, b) => a + b, 0);
      expect(r.done.eval_count).toBe(total);
      expect(r.replayDone).toEqual(r.done);
    } finally {
      s.server.stop(true);
    }
  });
});
