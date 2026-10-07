/**
 * Test-only scripted fake Ollama (Bun.serve on port 0) for the M34 timing study tests.
 * Single-slot like a memory-limited machine: loading a model evicts the others.
 * /api/chat (non-stream): prompt_eval_count from a content-sensitive tokenizer (see countTokens: identifier-like words,
 * single digits and punctuation, so the count is NOT chars/4 and depends on the text); when the prompt shares a long prefix
 * with the model's previous prompt only the new part is counted (simulated prompt cache);
 * load_duration > 0 only when the model was not loaded (or was loaded at another num_ctx).
 */
export interface ChatResponse {
  model: string;
  message: { role: string; content: string; thinking?: string };
  done: boolean;
  total_duration: number;
  load_duration: number;
  prompt_eval_count: number;
  prompt_eval_duration: number;
  eval_count: number;
  eval_duration: number;
}
export interface FakeRequest {
  method: string;
  path: string;
  body: any;
}
export interface FakeOllama {
  url: string;
  requests: FakeRequest[];
  /** Puts a model in the loaded set without recording a request. */
  preload(name: string, contextLength: number): void;
  stop(): void;
}
export interface FakeScript {
  /** Fields merged over the default reply. A `__status` field makes the reply an HTTP error. */
  chatReply?: (req: any) => Partial<ChatResponse> & { __status?: number };
}

/** Fake tokenizer: a letter run costs ceil(len/3), every digit 1, every other non-space character 1. */
export function countTokens(text: string): number {
  let n = 0;
  for (const m of text.matchAll(/[A-Za-z]+|\d|[^\sA-Za-z\d]/g)) {
    n += /^[A-Za-z]/.test(m[0]) ? Math.ceil(m[0].length / 3) : 1;
  }
  return n;
}

const CACHE_MIN_PREFIX_CHARS = 256;
const SIZE_BYTES_PER_CTX = 100_000;

export function startFakeOllama(script: FakeScript = {}): FakeOllama {
  const loaded = new Map<string, { context_length: number; size: number }>();
  const lastPrompt = new Map<string, string>();
  const requests: FakeRequest[] = [];

  /** Returns true when this was a fresh load (not loaded, or loaded at another context length). */
  const load = (name: string, ctx: number): boolean => {
    const cur = loaded.get(name);
    if (cur && cur.context_length === ctx) return false;
    loaded.clear();
    lastPrompt.delete(name);
    loaded.set(name, { context_length: ctx, size: 5_000_000_000 + ctx * SIZE_BYTES_PER_CTX });
    return true;
  };
  const json = (o: unknown, status = 200) => Response.json(o, { status });

  const server = Bun.serve({
    port: 0,
    async fetch(req) {
      const path = new URL(req.url).pathname;
      const body: any = req.method === "POST" ? await req.json().catch(() => ({})) : undefined;
      requests.push({ method: req.method, path, body });
      if (path === "/api/ps") {
        return json({
          models: [...loaded].map(([name, m]) => ({
            name,
            model: name,
            size: m.size,
            size_vram: m.size,
            context_length: m.context_length,
            expires_at: "2999-01-01T00:00:00Z",
          })),
        });
      }
      if (path === "/api/show") {
        return json({ details: { format: "gguf", quantization_level: "Q4_K_M" }, model_info: {} });
      }
      if (path === "/api/generate") {
        if (body.keep_alive === 0) {
          loaded.delete(body.model);
          lastPrompt.delete(body.model);
          return json({ model: body.model, done: true, done_reason: "unload" });
        }
        load(body.model, body.options?.num_ctx ?? 4096);
        return json({ model: body.model, done: true, done_reason: "load" });
      }
      if (path === "/api/chat") {
        const extra = script.chatReply?.(body) ?? {};
        if (extra.__status) return json({ error: "scripted failure" }, extra.__status);
        const model: string = body.model;
        const freshLoad = load(model, body.options?.num_ctx ?? 4096);
        const prompt = (body.messages ?? []).map((m: any) => m.content).join("\n");
        const prev = lastPrompt.get(model) ?? "";
        let common = 0;
        for (; common < prompt.length && common < prev.length; common++) {
          if (prompt[common] !== prev[common]) break;
        }
        const evalText = common >= CACHE_MIN_PREFIX_CHARS ? prompt.slice(common) : prompt;
        lastPrompt.set(model, prompt);
        const promptCount = Math.max(1, countTokens(evalText));
        const { __status: _s, ...rest } = extra;
        const reply: ChatResponse = {
          model,
          message: { role: "assistant", content: "ok" },
          done: true,
          load_duration: freshLoad ? 800_000_000 : 0,
          prompt_eval_count: promptCount,
          prompt_eval_duration: promptCount * 1_000_000,
          eval_count: 20,
          eval_duration: 400_000_000,
          total_duration: 0,
          ...rest,
        };
        if (rest.total_duration === undefined) {
          reply.total_duration = reply.load_duration + reply.prompt_eval_duration + reply.eval_duration;
        }
        return json(reply);
      }
      return json({ error: "not found" }, 404);
    },
  });

  return {
    url: `http://127.0.0.1:${server.port}`,
    requests,
    preload: (name, ctx) => {
      load(name, ctx);
    },
    stop: () => server.stop(true),
  };
}
