/**
 * FR244 (2): a scripted model for the known-good replay. A fake Ollama (over startFakeOllama) that tells which model step each
 * /api/chat request is for (the reply-schema keys, as e2e-stub-model.ts does, plus an optional text marker) and hands back that
 * step's saved reply, in order. Every request is recorded. A request for a step the manifest does not have, or whose replies are
 * used up, is a replay failure: it is recorded and answered with HTTP 500, never with a made-up reply.
 */
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { FAKE_REVIEW_MODEL, startFakeOllama } from "./fake-ollama";
import { STUB_JOB_MODEL } from "./e2e-stub-model";

export interface KnownGoodStep {
  step: string;
  match: { keys: string; text?: string };
  /** File names (relative to the folder); each file's content is a reply's message.content verbatim. */
  replies: string[];
  /** True for a step the feature never asks for (replies empty); asking it is an unexpected step. */
  not_asked?: boolean;
}
export interface KnownGoodManifest {
  feature: string;
  steps: KnownGoodStep[];
}
export interface KnownGood extends KnownGoodManifest {
  dir: string;
  /** Reply file name -> content. */
  contents: Record<string, string>;
}

export function loadKnownGood(dir: string): KnownGood {
  const path = join(dir, "manifest.json");
  if (!existsSync(path)) throw new Error(`known-good manifest not found: ${path}`);
  let raw: any;
  try {
    raw = JSON.parse(readFileSync(path, "utf8"));
  } catch (e) {
    throw new Error(`known-good manifest ${path} is not valid JSON: ${(e as Error).message}`);
  }
  if (!raw || typeof raw !== "object" || typeof raw.feature !== "string" || !Array.isArray(raw.steps)) {
    throw new Error(`known-good manifest ${path} is malformed: needs "feature" (string) and "steps" (array)`);
  }
  const contents: Record<string, string> = {};
  const seen = new Set<string>();
  const steps: KnownGoodStep[] = raw.steps.map((s: any, i: number) => {
    const name = typeof s?.step === "string" && s.step ? s.step : "";
    const label = name ? `step "${name}"` : `steps[${i}]`;
    if (!name) throw new Error(`known-good manifest ${path}: ${label} has no "step" name`);
    if (seen.has(name)) throw new Error(`known-good manifest ${path}: ${label} is listed twice`);
    seen.add(name);
    if (!s.match || typeof s.match.keys !== "string") throw new Error(`known-good manifest ${path}: ${label} needs match.keys (string, "" for no format)`);
    if (s.match.text !== undefined && typeof s.match.text !== "string") throw new Error(`known-good manifest ${path}: ${label} match.text must be a string`);
    if (!Array.isArray(s.replies) || s.replies.some((r: unknown) => typeof r !== "string" || !r)) {
      throw new Error(`known-good manifest ${path}: ${label} needs "replies" (array of file names)`);
    }
    if (s.replies.length === 0 && s.not_asked !== true) throw new Error(`known-good manifest ${path}: ${label} has no replies and is not marked "not_asked": true`);
    for (const file of s.replies as string[]) {
      const p = join(dir, file);
      if (!existsSync(p)) throw new Error(`known-good manifest ${path}: ${label} names reply file "${file}" which is missing (${p})`);
      contents[file] = readFileSync(p, "utf8");
    }
    return { step: name, match: { keys: s.match.keys, ...(s.match.text !== undefined ? { text: s.match.text } : {}) }, replies: s.replies, ...(s.not_asked ? { not_asked: true } : {}) };
  });
  return { feature: raw.feature, steps, dir, contents };
}

export interface Classification {
  /** The step name, or null when the request is unexpected (detail says why). */
  step: string | null;
  keys: string;
  detail?: string;
}

/**
 * Which manifest step a chat request is for: keys equal, text (when given) contained. A step with a text match wins over
 * the same-keys steps without one; that precedence applies before not_asked is considered, so a texted not_asked step that
 * matches is unexpected rather than served by its untexted asked sibling.
 */
export function classifyStep(manifest: KnownGoodManifest, req: any): Classification {
  const keys = Object.keys(req?.format?.properties ?? {}).join(",");
  const text = (req?.messages ?? []).map((m: any) => m?.content ?? "").join("\n");
  const keyMatches = manifest.steps.filter((s) => s.match.keys === keys && (s.match.text === undefined || text.includes(s.match.text)));
  if (keyMatches.length === 0) return { step: null, keys, detail: `unexpected step: no step matches keys "${keys}"` };
  const texted = keyMatches.filter((s) => s.match.text !== undefined);
  const pool = texted.length ? texted : keyMatches;
  const asked = pool.filter((s) => !s.not_asked);
  if (asked.length === 0) return { step: null, keys, detail: `unexpected step: keys "${keys}" match only not_asked step(s) ${pool.map((s) => s.step).join(", ")}` };
  if (asked.length > 1) return { step: null, keys, detail: `unexpected step: keys "${keys}" are ambiguous between ${asked.map((s) => s.step).join(", ")}` };
  return { step: asked[0]!.step, keys };
}

export interface ScriptedRequest {
  step: string | null;
  keys: string;
  /** The reply file served, or null on a failure. */
  reply: string | null;
  failure?: string;
  /** ISO timestamp. */
  at: string;
}
export interface ReplayFailure {
  kind: "unexpected" | "exhausted";
  step?: string;
  keys: string;
  detail: string;
}
export interface ScriptedModel {
  /** The Ollama URL to hand the test server. */
  url: string;
  requests(): ScriptedRequest[];
  failures(): ReplayFailure[];
  /** Step name -> replies not yet used. */
  remaining(): Record<string, number>;
  stop(): void;
}

export interface ScriptedModelOptions {
  /** JSON lines file: one ScriptedRequest per request. */
  requestLog?: string;
  /**
   * JSON lines file: per request the step, keys, the reply-schema (`format`) and the request's messages, so the replies can be
   * written against what the server really asks. Each message's content is cut to `messagesMaxChars` (default 20000) characters.
   */
  messagesLog?: string;
  messagesMaxChars?: number;
  /** Called once per failure (unexpected or exhausted step), as it happens. */
  onFailure?: (failure: ReplayFailure) => void;
}

export function startScriptedModel(dir: string, opts: ScriptedModelOptions = {}): ScriptedModel {
  const known = loadKnownGood(dir);
  const used: Record<string, number> = {};
  for (const s of known.steps) used[s.step] = 0;
  const log: ScriptedRequest[] = [];
  const fails: ReplayFailure[] = [];
  const record = (r: Omit<ScriptedRequest, "at">) => {
    const entry: ScriptedRequest = { ...r, at: new Date().toISOString() };
    log.push(entry);
    if (opts.requestLog) appendFileSync(opts.requestLog, JSON.stringify(entry) + "\n");
  };
  const max = opts.messagesMaxChars ?? 20000;
  const recordMessages = (req: any, c: Classification) => {
    if (!opts.messagesLog) return;
    const messages = (Array.isArray(req?.messages) ? req.messages : []).map((m: any) => {
      const text = typeof m?.content === "string" ? m.content : JSON.stringify(m?.content ?? "");
      return { role: m?.role, content: text.length > max ? `${text.slice(0, max)}...[cut ${text.length - max} chars]` : text };
    });
    appendFileSync(opts.messagesLog, JSON.stringify({ at: new Date().toISOString(), step: c.step, keys: c.keys, model: req?.model, format: req?.format ?? null, messages }) + "\n");
  };
  const fail = (f: ReplayFailure) => {
    fails.push(f);
    opts.onFailure?.(f);
  };

  const fake = startFakeOllama({
    installed: [STUB_JOB_MODEL],
    chatReply: (req) => {
      const c = classifyStep(known, req);
      recordMessages(req, c);
      if (c.step === null) {
        const detail = c.detail ?? `unexpected step: keys "${c.keys}"`;
        record({ step: null, keys: c.keys, reply: null, failure: detail });
        fail({ kind: "unexpected", keys: c.keys, detail });
        return { __status: 500 };
      }
      const step = known.steps.find((s) => s.step === c.step)!;
      const next = used[step.step]!;
      if (next >= step.replies.length) {
        const detail = `exhausted step "${step.step}": all ${step.replies.length} saved repl${step.replies.length === 1 ? "y is" : "ies are"} used`;
        record({ step: step.step, keys: c.keys, reply: null, failure: detail });
        fail({ kind: "exhausted", step: step.step, keys: c.keys, detail });
        return { __status: 500 };
      }
      used[step.step] = next + 1;
      const file = step.replies[next]!;
      record({ step: step.step, keys: c.keys, reply: file });
      return { message: { role: "assistant", content: known.contents[file]! } };
    },
  });
  // The server reads the pinned Ollama version from /api/version, as with the stub model.
  const front = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    fetch: (req) => {
      const url = new URL(req.url);
      if (url.pathname === "/api/version") return Response.json({ version: "0.32.14" });
      return fetch(fake.url + url.pathname, { method: req.method, headers: req.headers, body: req.method === "POST" ? req.body : undefined });
    },
  });
  return {
    url: `http://127.0.0.1:${front.port}`,
    requests: () => [...log],
    failures: () => [...fails],
    remaining: () => Object.fromEntries(known.steps.map((s) => [s.step, s.replies.length - used[s.step]!])),
    stop() {
      front.stop(true);
      fake.stop();
    },
  };
}

export { FAKE_REVIEW_MODEL, STUB_JOB_MODEL };
