import { describe, it, expect } from "bun:test";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import type { OllamaChatResponse } from "../ollama/client";
import { GenerationManager, type GenerationWebTools } from "../generations/manager";
import type { ResearchWebTools } from "../generations/research";
import type { WebEvent } from "../web/tools";

// M30-AC1 (FR61): the done event carries context { used, size }.

const TOKEN = "test-token";
const headers = () => ({ "Content-Type": "application/json", Authorization: `Bearer ${TOKEN}` });

function chunk(content: string, done: boolean, prompt = 0, evalCount = 0, extra: object = {}): OllamaChatResponse {
  return {
    model: "fake-model",
    created_at: "",
    message: { role: "assistant", content },
    done,
    total_duration: 0,
    load_duration: 0,
    prompt_eval_count: done ? prompt : 0,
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

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

let holdTools = false;
const fakeWeb: GenerationWebTools & ResearchWebTools = {
  tools: () => [{ type: "function", function: { name: "web_search", description: "d", parameters: {} } }] as any,
  systemNote: () => "SYSTEM NOTE",
  execute: async (_call, signal) => {
    if (holdTools) await new Promise<void>((resolve) => signal.addEventListener("abort", () => resolve(), { once: true }));
    return { toolResult: "result", events: [] };
  },
  async search(query) {
    const results = [1, 2, 3].map((i) => ({ title: `T ${query} ${i}`, url: `https://${query}.example/${i}`, snippet: "s" }));
    return { results, events: [] as WebEvent[] };
  },
  async read(url, _signal, numberPage) {
    const n = numberPage(url);
    return { page: { n, title: `Title ${url}`, url, text: `Fact for ${url}. More words.`, truncated: false }, events: [] as WebEvent[] };
  },
};

type PsModel = { name: string; context_length?: number };
const psModel = (m: PsModel) => ({
  name: m.name,
  model: m.name,
  size: 1,
  digest: "d",
  details: { family: "", parameter_size: "", quantization_level: "" },
  expires_at: "",
  size_vram: 0,
  ...(m.context_length === undefined ? {} : { context_length: m.context_length }),
});

function start(
  chat: (request: any, callIndex: number) => AsyncGenerator<OllamaChatResponse>,
  ps: () => Promise<any> = async () => ({ models: [psModel({ name: "fake-model", context_length: 144000 })] })
) {
  const requests: any[] = [];
  const client: OllamaStateClient = {
    tags: async () => ({ models: [{ name: "fake-model", modified_at: "", size: 1, digest: "d" }] }),
    ps,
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
  return { requests, server, base: `http://127.0.0.1:${server.port}` };
}

const doneOf = (list: Array<{ event: string; data: string }>) => JSON.parse(list.filter((e) => e.event === "done").pop()!.data);

async function runChat(s: ReturnType<typeof start>, body: object) {
  const chat = await fetch(`${s.base}/v1/chat`, { method: "POST", headers: headers(), body: JSON.stringify(body) });
  const genId = chat.headers.get("x-generation-id")!;
  const events = parseSSE(await chat.text());
  const replay = parseSSE(await (await fetch(`${s.base}/v1/generations/${genId}/events`, { headers: headers() })).text());
  return { events, done: doneOf(events), replayDone: doneOf(replay) };
}

const userBody = { model: "fake-model", messages: [{ role: "user", content: "hello" }] };
const toolCall = { toolCalls: [{ function: { name: "web_search", arguments: { query: "q" } } }] };

describe("context window figure on the done event (M30 FR61)", () => {
  it("ordinary reply: used is prompt + output, size is the context_length from /api/ps", async () => {
    const s = start(async function* () {
      yield chunk("hi", false);
      yield chunk("", true, 1234, 56);
    });
    try {
      const r = await runChat(s, userBody);
      expect(r.done.status).toBe("complete");
      expect(r.done.context).toEqual({ used: 1290, size: 144000 });
      expect(r.done.eval_count).toBe(56);
      expect(r.replayDone).toEqual(r.done);
    } finally {
      s.server.stop(true);
    }
  });

  it("web reply: used comes from the LAST round's call", async () => {
    const prompts = [1000, 1111, 1234];
    const evals = [5, 7, 56];
    const s = start(async function* (_req, i) {
      if (i < 2) {
        yield chunk("", false, 0, 0, toolCall);
        yield chunk("", true, prompts[i]!, evals[i]!);
      } else {
        yield chunk("answer", false);
        yield chunk("", true, prompts[i]!, evals[i]!);
      }
    });
    try {
      const r = await runChat(s, { ...userBody, web: true });
      expect(s.requests.length).toBe(3);
      expect(r.done.context).toEqual({ used: 1290, size: 144000 });
      expect(r.done.eval_count).toBe(68);
      expect(r.replayDone).toEqual(r.done);
    } finally {
      s.server.stop(true);
    }
  });

  it("a prompt count that leaves out cached tokens still gives the whole prompt", async () => {
    const s = start(async function* (_req, i) {
      yield chunk(i === 0 ? "hi" : "again", false);
      // The second call reports only the new tokens (78), not the ones reused from cache.
      yield i === 0 ? chunk("", true, 1234, 56) : chunk("", true, 78, 9);
    });
    try {
      const first = await runChat(s, userBody);
      expect(first.done.context.used).toBe(1290);
      const second = await runChat(s, {
        model: "fake-model",
        messages: [
          { role: "user", content: "hello" },
          { role: "assistant", content: "hi" },
          { role: "user", content: "more" },
        ],
      });
      expect(second.done.context).toEqual({ used: 1234 + 56 + 78 + 9, size: 144000 });
    } finally {
      s.server.stop(true);
    }
  });

  it("a web round that leaves out cached tokens is topped up from the round before", async () => {
    const s = start(async function* (_req, i) {
      if (i === 0) {
        yield chunk("", false, 0, 0, toolCall);
        yield chunk("", true, 1000, 20);
      } else {
        yield chunk("answer", false);
        yield chunk("", true, 300, 40);
      }
    });
    try {
      const r = await runChat(s, { ...userBody, web: true });
      expect(r.done.context).toEqual({ used: 1000 + 20 + 300 + 40, size: 144000 });
    } finally {
      s.server.stop(true);
    }
  });

  it("size follows the model that produced the reply", async () => {
    const s = start(
      async function* () {
        yield chunk("hi", false);
        yield chunk("", true, 1234, 56);
      },
      async () => ({
        models: [psModel({ name: "fake-model", context_length: 144000 }), psModel({ name: "other-model", context_length: 8192 })],
      })
    );
    try {
      const r = await runChat(s, { ...userBody, model: "other-model" });
      expect(r.done.context).toEqual({ used: 1290, size: 8192 });
    } finally {
      s.server.stop(true);
    }
  });

  it("no context when ps fails, the model is not listed, or it has no context_length", async () => {
    const replies = async function* () {
      yield chunk("hi", false);
      yield chunk("", true, 1234, 56);
    };
    // The chat route's own residency check (the first ps call) sees the model; the reply's later look does not.
    const afterRoute = (later: () => Promise<any>) => {
      let calls = 0;
      return async () =>
        ++calls === 1 ? { models: [psModel({ name: "fake-model", context_length: 144000 })] } : later();
    };
    for (const ps of [
      afterRoute(async () => {
        throw new Error("ps down");
      }),
      afterRoute(async () => ({ models: [psModel({ name: "elsewhere", context_length: 4096 })] })),
      afterRoute(async () => ({ models: [psModel({ name: "fake-model" })] })),
    ]) {
      const s = start(replies, ps);
      try {
        const r = await runChat(s, userBody);
        expect(r.done.status).toBe("complete");
        expect("context" in r.done).toBe(false);
      } finally {
        s.server.stop(true);
      }
    }
  });

  it("deep research: the done event carries no context", async () => {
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
      yield chunk(JSON.stringify(reply), false);
      yield chunk("", true, 1234 + i, 56);
    });
    try {
      const r = await runChat(s, { ...userBody, web: true, deep_research: true });
      expect(r.done.status).toBe("complete");
      expect(s.requests.length).toBeGreaterThan(6);
      expect("context" in r.done).toBe(false);
      expect("context" in r.replayDone).toBe(false);
    } finally {
      s.server.stop(true);
    }
  });

  it("an error carries no context", async () => {
    const s = start(async function* () {
      yield chunk("partial", false);
      throw new Error("model blew up");
    });
    try {
      const chat = await fetch(`${s.base}/v1/chat`, { method: "POST", headers: headers(), body: JSON.stringify(userBody) });
      const events = parseSSE(await chat.text());
      const error = events.filter((e) => e.event === "error").pop();
      expect(error).toBeDefined();
      expect(events.some((e) => e.event === "done")).toBe(false);
      expect(error!.data).not.toContain("context");
    } finally {
      s.server.stop(true);
    }
  });

  it("a reply stopped before Ollama reported a prompt count carries no context", async () => {
    const s = start(async function* () {
      yield chunk("partial", false);
      await new Promise(() => {}); // never finishes
    });
    try {
      const chat = await fetch(`${s.base}/v1/chat`, { method: "POST", headers: headers(), body: JSON.stringify(userBody) });
      const genId = chat.headers.get("x-generation-id")!;
      const text = chat.text();
      await sleep(100);
      await fetch(`${s.base}/v1/generations/${genId}/cancel`, { method: "POST", headers: headers() });
      const done = doneOf(parseSSE(await text));
      expect(done.status).toBe("cancelled");
      expect("context" in done).toBe(false);
    } finally {
      s.server.stop(true);
    }
  });

  it("a reply stopped after Ollama reported a prompt count carries context", async () => {
    holdTools = true;
    const s = start(async function* () {
      yield chunk("", false, 0, 0, toolCall);
      yield chunk("", true, 1234, 56);
    });
    try {
      const chat = await fetch(`${s.base}/v1/chat`, {
        method: "POST",
        headers: headers(),
        body: JSON.stringify({ ...userBody, web: true }),
      });
      const genId = chat.headers.get("x-generation-id")!;
      const text = chat.text();
      await sleep(150); // the first round has finished; the tool call is being held open
      await fetch(`${s.base}/v1/generations/${genId}/cancel`, { method: "POST", headers: headers() });
      const done = doneOf(parseSSE(await text));
      expect(done.status).toBe("cancelled");
      expect(done.context).toEqual({ used: 1290, size: 144000 });
    } finally {
      holdTools = false;
      s.server.stop(true);
    }
  });
});
