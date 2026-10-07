/**
 * M34 timing-study command (FR62 measurements 1-3). Talks to Ollama's HTTP API for ONE model tag,
 * writes every raw request+response and a summary under an evidence folder, and restores the models
 * that were resident before it started.
 *
 * Usage (from server/):
 *   bun run scripts/timing-study.ts --model <tag> --out-dir <folder> [--ollama http://127.0.0.1:11434] [--measure 1,2,3]
 * Exit: 0 every requested measurement ran (a failed individual call is recorded, not fatal),
 *       1 a measurement itself threw (recorded in summary.errors), 2 tool error (bad args, MLX tag, Ollama unreachable).
 *
 * Every /api/chat call: stream false, think false, keep_alive -1, options { num_ctx: STUDY_NUM_CTX, num_predict, temperature 0 },
 * so the model never reloads because of options. MLX tags (/mlx|nvfp4/i) are refused: Ollama 0.32.14 ignores `format`
 * on its MLX engine, jobs use the default engine.
 *
 * Output: <out-dir>/raw/<NNN>-<label>.json for every HTTP call { label, endpoint, request, response, status, wall_ms, started_at };
 *         <out-dir>/summary.json with the computed figures.
 *
 * Measurements (each is one function in MEASUREMENTS, keyed by its FR62 number):
 *   1 speed  prompts of ~4K, ~16K, ~32K tokens, each cold (after an unload) and warm (a different prompt of the same size);
 *            prefill_tok_s = prompt_eval_count / (prompt_eval_duration/1e9), decode_tok_s = eval_count / (eval_duration/1e9),
 *            null when the duration is 0 or missing.
 *   2 cache  one ~16K prefix + suffix A, then the same prefix + suffix B, model warm; both calls' prompt_eval_count/duration/wall.
 *   3 load   unload, one small cold call: load_duration (ms) and the model's /api/ps entry (size, size_vram, context_length).
 * Restore: /api/ps is recorded first; at the end any previously resident model that is gone (or at another context length)
 *   is reloaded with its previous num_ctx, and the study model is unloaded unless it was resident at the start.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const STUDY_NUM_CTX = 40960;
const NUM_PREDICT = 128;
const CHARS_PER_TOKEN = 4;
const UNLOAD_DEADLINE_MS = 30_000;
const UNLOAD_POLL_MS = 100;
const MLX_TAG = /mlx|nvfp4/i;

export class ToolError extends Error {}

export interface StudyOptions {
  model: string;
  outDir: string;
  ollamaUrl: string;
  measures: number[];
  log?: (s: string) => void;
}

export interface CallFigures {
  label: string;
  wall_ms: number;
  error?: string;
  prompt_eval_count: number | null;
  prompt_eval_duration: number | null;
  eval_count: number | null;
  eval_duration: number | null;
  load_duration: number | null;
  total_duration: number | null;
  prefill_tok_s: number | null;
  decode_tok_s: number | null;
}
export interface PsEntry {
  name: string;
  size: number | null;
  size_vram: number | null;
  context_length: number | null;
}
export interface ResidentModel {
  name: string;
  context_length: number | null;
}
export interface StudySummary {
  model: string;
  ollama_url: string;
  started_at: string;
  num_ctx: number;
  show: { format: string | null; quantization_level: string | null };
  speed: { size_label: string; target_tokens: number; cold: CallFigures; warm: CallFigures }[];
  cache?: {
    prefix_target_tokens: number;
    first: CallFigures;
    second: CallFigures;
    ratio_prompt_eval_count: number | null;
    ratio_prompt_eval_duration: number | null;
    ratio_wall_ms: number | null;
  };
  load?: { load_duration_ms: number | null; call: CallFigures; ps: PsEntry | null };
  errors: string[];
  restore: { before: ResidentModel[]; after: ResidentModel[]; restored: boolean; detail: string };
}

interface HttpResult {
  status: number;
  response: any;
  wall_ms: number;
}

/** Deterministic code-like filler of about `tokens` tokens; `seed` makes the text differ from the first line. */
export function filler(seed: string, tokens: number): string {
  const target = tokens * CHARS_PER_TOKEN;
  let out = "";
  for (let i = 0; out.length < target; i++) {
    out += `function ${seed}_${i}(a, b) { return a * ${i} + b; }\n`;
  }
  return out;
}

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const rate = (count: number | null, durationNs: number | null): number | null =>
  count !== null && durationNs !== null && durationNs > 0 ? count / (durationNs / 1e9) : null;
const ratio = (a: number | null, b: number | null): number | null => (a !== null && b !== null && b !== 0 ? a / b : null);

class Study {
  private seq = 0;
  readonly summary: StudySummary;
  constructor(readonly opts: StudyOptions) {
    this.summary = {
      model: opts.model,
      ollama_url: opts.ollamaUrl,
      started_at: new Date().toISOString(),
      num_ctx: STUDY_NUM_CTX,
      show: { format: null, quantization_level: null },
      speed: [],
      errors: [],
      restore: { before: [], after: [], restored: false, detail: "" },
    };
  }
  log(s: string): void {
    this.opts.log?.(s);
  }

  /** One HTTP call to Ollama, always written to raw/. A network failure yields status 0. */
  async http(label: string, method: "GET" | "POST", endpoint: string, request?: unknown): Promise<HttpResult> {
    const started_at = new Date().toISOString();
    const t0 = performance.now();
    let status = 0;
    let response: any;
    try {
      const res = await fetch(this.opts.ollamaUrl + endpoint, {
        method,
        headers: request === undefined ? undefined : { "content-type": "application/json" },
        body: request === undefined ? undefined : JSON.stringify(request),
      });
      status = res.status;
      const text = await res.text();
      try {
        response = JSON.parse(text);
      } catch {
        response = text;
      }
    } catch (e) {
      response = { error: String(e) };
    }
    const wall_ms = Math.round(performance.now() - t0);
    this.seq += 1;
    const n = String(this.seq).padStart(3, "0");
    const file = join(this.opts.outDir, "raw", `${n}-${label.replace(/[^a-zA-Z0-9_.-]/g, "_")}.json`);
    writeFileSync(file, JSON.stringify({ label, endpoint, request: request ?? null, response, status, wall_ms, started_at }, null, 2));
    return { status, response, wall_ms };
  }

  async ps(label: string): Promise<{ result: HttpResult; models: PsEntry[] }> {
    const result = await this.http(label, "GET", "/api/ps");
    const raw: any[] = Array.isArray(result.response?.models) ? result.response.models : [];
    const models = raw.map((m) => ({
      name: String(m.name ?? m.model),
      size: num(m.size),
      size_vram: num(m.size_vram),
      context_length: num(m.context_length),
    }));
    return { result, models };
  }

  /** Unloads the study model and waits (bounded) until /api/ps no longer lists it. */
  async unload(label: string): Promise<void> {
    await this.http(`${label}-unload`, "POST", "/api/generate", { model: this.opts.model, keep_alive: 0 });
    const deadline = Date.now() + UNLOAD_DEADLINE_MS;
    for (let poll = 0; ; poll++) {
      const { models } = await this.ps(`${label}-ps-after-unload-${poll}`);
      if (!models.some((m) => m.name === this.opts.model)) return;
      if (Date.now() >= deadline) {
        this.summary.errors.push(`${label}: model still resident after ${UNLOAD_DEADLINE_MS} ms`);
        return;
      }
      await Bun.sleep(UNLOAD_POLL_MS);
    }
  }

  async chat(label: string, prompt: string): Promise<CallFigures> {
    const request = {
      model: this.opts.model,
      messages: [{ role: "user", content: prompt }],
      stream: false,
      think: false,
      keep_alive: -1,
      options: { num_ctx: STUDY_NUM_CTX, num_predict: NUM_PREDICT, temperature: 0 },
    };
    const r = await this.http(label, "POST", "/api/chat", request);
    const b = r.status === 200 && r.response && typeof r.response === "object" ? r.response : {};
    const figures: CallFigures = {
      label,
      wall_ms: r.wall_ms,
      prompt_eval_count: num(b.prompt_eval_count),
      prompt_eval_duration: num(b.prompt_eval_duration),
      eval_count: num(b.eval_count),
      eval_duration: num(b.eval_duration),
      load_duration: num(b.load_duration),
      total_duration: num(b.total_duration),
      prefill_tok_s: null,
      decode_tok_s: null,
    };
    figures.prefill_tok_s = rate(figures.prompt_eval_count, figures.prompt_eval_duration);
    figures.decode_tok_s = rate(figures.eval_count, figures.eval_duration);
    if (r.status !== 200) figures.error = `HTTP ${r.status}: ${JSON.stringify(r.response).slice(0, 200)}`;
    return figures;
  }
}

const SIZES: { label: string; tokens: number }[] = [
  { label: "4k", tokens: 4096 },
  { label: "16k", tokens: 16384 },
  { label: "32k", tokens: 32768 },
];
const CACHE_PREFIX_TOKENS = 16384;

type Measurement = (s: Study) => Promise<void>;

/** FR62 (1): prefill and decode speed, cold and warm, at three prompt sizes. */
const measureSpeed: Measurement = async (s) => {
  for (const size of SIZES) {
    await s.unload(`speed-${size.label}`);
    const cold = await s.chat(`speed-${size.label}-cold`, filler(`cold_${size.label}`, size.tokens));
    const warm = await s.chat(`speed-${size.label}-warm`, filler(`warm_${size.label}`, size.tokens));
    s.summary.speed.push({ size_label: size.label, target_tokens: size.tokens, cold, warm });
  }
};

/** FR62 (2): the same long prefix twice with a new suffix. */
const measureCache: Measurement = async (s) => {
  const prefix = filler("cache_prefix", CACHE_PREFIX_TOKENS);
  const first = await s.chat("cache-first", `${prefix}\nQuestion A: summarise the first function.`);
  const second = await s.chat("cache-second", `${prefix}\nQuestion B: list every function name.`);
  s.summary.cache = {
    prefix_target_tokens: CACHE_PREFIX_TOKENS,
    first,
    second,
    ratio_prompt_eval_count: ratio(second.prompt_eval_count, first.prompt_eval_count),
    ratio_prompt_eval_duration: ratio(second.prompt_eval_duration, first.prompt_eval_duration),
    ratio_wall_ms: ratio(second.wall_ms, first.wall_ms),
  };
};

/** FR62 (3): load_duration after an unload, and the resident entry from /api/ps. */
const measureLoad: Measurement = async (s) => {
  await s.unload("load");
  const call = await s.chat("load-cold", filler("load_probe", 256));
  const { models } = await s.ps("load-ps");
  s.summary.load = {
    load_duration_ms: call.load_duration === null ? null : call.load_duration / 1e6,
    call,
    ps: models.find((m) => m.name === s.opts.model) ?? null,
  };
};

/** A measurement is one function added here (M34-T3/T4 add 4 and 5). */
const MEASUREMENTS: Record<number, Measurement> = { 1: measureSpeed, 2: measureCache, 3: measureLoad };

async function restore(s: Study, before: ResidentModel[]): Promise<void> {
  const r = s.summary.restore;
  r.before = before;
  try {
    let { models } = await s.ps("restore-ps-1");
    const wasResident = before.some((m) => m.name === s.opts.model);
    const details: string[] = [];
    if (!wasResident && models.some((m) => m.name === s.opts.model)) {
      await s.unload("restore");
      details.push(`unloaded ${s.opts.model}`);
    }
    for (const b of before) {
      const now = models.find((m) => m.name === b.name);
      if (now && now.context_length === b.context_length) continue;
      const options = b.context_length === null ? undefined : { num_ctx: b.context_length };
      await s.http(`restore-load-${b.name}`, "POST", "/api/generate", { model: b.name, keep_alive: -1, options });
      details.push(`reloaded ${b.name} at ${b.context_length}`);
    }
    models = (await s.ps("restore-ps-2")).models;
    r.after = models.map((m) => ({ name: m.name, context_length: m.context_length }));
    r.restored = before.every((b) => r.after.some((a) => a.name === b.name && a.context_length === b.context_length));
    r.detail = details.length ? details.join("; ") : "nothing to restore";
  } catch (e) {
    r.detail = `restore failed: ${String(e)}`;
  }
}

export async function runStudy(opts: StudyOptions): Promise<StudySummary> {
  if (MLX_TAG.test(opts.model)) throw new ToolError(`refusing MLX tag "${opts.model}": jobs use the default engine`);
  for (const n of opts.measures) if (!MEASUREMENTS[n]) throw new ToolError(`unknown measurement ${n}`);
  mkdirSync(join(opts.outDir, "raw"), { recursive: true });
  const s = new Study(opts);

  const start = await s.ps("start-ps");
  if (start.result.status !== 200) {
    throw new ToolError(`Ollama unreachable or /api/ps failed at ${opts.ollamaUrl} (status ${start.result.status})`);
  }
  const before = start.models.map((m) => ({ name: m.name, context_length: m.context_length }));
  const show = await s.http("show", "POST", "/api/show", { model: opts.model });
  s.summary.show = {
    format: show.response?.details?.format ?? null,
    quantization_level: show.response?.details?.quantization_level ?? null,
  };

  try {
    for (const n of opts.measures) {
      try {
        s.log(`measurement ${n}: start`);
        await MEASUREMENTS[n]!(s);
        s.log(`measurement ${n}: done`);
      } catch (e) {
        s.summary.errors.push(`measurement ${n}: ${String(e)}`);
      }
    }
  } finally {
    await restore(s, before);
    writeFileSync(join(opts.outDir, "summary.json"), JSON.stringify(s.summary, null, 2));
  }
  return s.summary;
}

function parseArgs(argv: string[]): StudyOptions {
  const get = (name: string): string | undefined => {
    const i = argv.indexOf(name);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const model = get("--model");
  const outDir = get("--out-dir");
  if (!model || !outDir) throw new ToolError("usage: timing-study.ts --model <tag> --out-dir <folder> [--ollama <url>] [--measure 1,2,3]");
  const measures = (get("--measure") ?? "1,2,3").split(",").map((x) => Number(x.trim()));
  if (measures.some((n) => !Number.isInteger(n))) throw new ToolError("--measure must be a comma-separated list of numbers");
  return { model, outDir, ollamaUrl: (get("--ollama") ?? "http://127.0.0.1:11434").replace(/\/$/, ""), measures, log: (m) => console.log(m) };
}

if (import.meta.main) {
  try {
    const summary = await runStudy(parseArgs(process.argv.slice(2)));
    console.log(`summary written; restore: ${summary.restore.detail}`);
    process.exit(summary.errors.length ? 1 : 0);
  } catch (e) {
    console.error(e instanceof ToolError ? e.message : String(e));
    process.exit(2);
  }
}
