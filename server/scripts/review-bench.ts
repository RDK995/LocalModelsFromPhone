/**
 * Review bench, step 3: runs bench cases (built by review-bench-build.ts) once each against Ollama /api/chat and scores the
 * verdicts against the labels. Experiment tooling: it never changes server code; a fix to try is a system-prompt file or a
 * variant module that rewrites the request first.
 *
 * Usage (from server/):
 *   bun run scripts/review-bench.ts --out <dir> [--cases scripts/fixtures/review-bench/cases] [--split tuning|holdout|all]
 *     [--call scenario_review|step_definition_review] [--filter <text in the case id>] [--limit N] [--resume]
 *     [--ollama http://localhost:11434] [--model <name>] [--think | --no-think] [--num-predict N] [--num-ctx N]
 *     [--timeout-minutes 30] [--system-prompt-file [<call>=]<path>]... [--variant <name or path>]
 * Order of rewrites: --system-prompt-file (replaces the system message; "<call>=" limits it to one review), then the variant's
 * transform(request, case), then --model / --think / --num-predict / --num-ctx. A variant is a TS module exporting
 * `transform(request, benchCase) => request` (may be async); a bare name is looked up in scripts/review-bench-variants/<name>.ts.
 * Output: <out>/cases/<id>.json (reply, thinking, verdict, reasons, time, counts, score), <out>/summary.json, <out>/summary.md
 * (rewritten after every case). Keyword hits are a hint only: a human judges whether the reasons name the real fault.
 * Exit: 0 when the run finished (whatever the scores), 2 on a tool error.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { isAbsolute, join, resolve } from "node:path";
import { parseReviewVerdict, readChatStream, type BenchCase, type ChatStreamResult, type ReviewCall } from "./review-bench-lib";

const HERE = import.meta.dir;
export const DEFAULT_CASES_DIR = join(HERE, "fixtures", "review-bench", "cases");
export const VARIANTS_DIR = join(HERE, "review-bench-variants");
export const DEFAULT_TIMEOUT_MS = 30 * 60 * 1000;

export type Transform = (request: any, benchCase: BenchCase) => any | Promise<any>;

export interface BenchOptions {
  outDir: string;
  casesDir?: string;
  split?: string;
  call?: ReviewCall;
  filter?: string;
  limit?: number;
  resume?: boolean;
  ollamaUrl?: string;
  model?: string;
  think?: boolean;
  numPredict?: number;
  numCtx?: number;
  timeoutMs?: number;
  /** Replaces the system message: for every case (key "*") or one review call. */
  systemPrompts?: Partial<Record<ReviewCall | "*", string>>;
  variant?: { name: string; transform: Transform };
  log?: (line: string) => void;
}

export type Outcome = "correct" | "false_reject" | "false_pass" | "no_verdict" | "unscored";

export interface CaseResult {
  id: string;
  split: string;
  call: ReviewCall;
  expected: BenchCase["expected"];
  verdict: "pass" | "fail" | "invalid" | "cut_off" | "error";
  reasons: Array<{ about: string; reason: string }>;
  problem: string | null;
  outcome: Outcome;
  /** Fault keywords found in the reasons (case-insensitive), for a correct fail: a hint only. */
  keyword_hits: string[];
  reply: string;
  thinking: string;
  done_reason: string | null;
  eval_count: number | null;
  prompt_eval_count: number | null;
  wall_ms: number;
  error: string | null;
  request_sent: any;
}

export function loadCases(casesDir: string, split = "all"): BenchCase[] {
  if (!existsSync(casesDir)) throw new Error(`cases folder ${casesDir} does not exist (build it with review-bench-build.ts)`);
  const splits = split === "all" ? readdirSync(casesDir).filter((d) => !d.endsWith(".json")).sort() : [split];
  const out: BenchCase[] = [];
  for (const s of splits) {
    const dir = join(casesDir, s);
    if (!existsSync(dir)) throw new Error(`no "${s}" split under ${casesDir}`);
    for (const f of readdirSync(dir).filter((f) => f.endsWith(".json")).sort()) out.push(JSON.parse(readFileSync(join(dir, f), "utf8")));
  }
  return out;
}

/** Applies the system prompt, the variant and the model settings, in that order, to a copy of the case's request. */
export async function prepareRequest(c: BenchCase, o: Pick<BenchOptions, "systemPrompts" | "variant" | "model" | "think" | "numPredict" | "numCtx">): Promise<any> {
  let req = structuredClone(c.request);
  const system = o.systemPrompts?.[c.call] ?? o.systemPrompts?.["*"];
  if (system !== undefined) {
    const messages = [...(req.messages ?? [])];
    const i = messages.findIndex((m: any) => m.role === "system");
    if (i >= 0) messages[i] = { ...messages[i], content: system };
    else messages.unshift({ role: "system", content: system });
    req = { ...req, messages };
  }
  if (o.variant) req = await o.variant.transform(req, c);
  const options = { ...(req.options ?? {}) };
  if (o.numPredict !== undefined) options.num_predict = o.numPredict;
  if (o.numCtx !== undefined) options.num_ctx = o.numCtx;
  return { ...req, ...(o.model !== undefined ? { model: o.model } : {}), ...(o.think !== undefined ? { think: o.think } : {}), options, stream: true };
}

/** Scores one reply against the case's label. */
export function scoreReply(c: BenchCase, r: ChatStreamResult, numPredict: number | undefined): Pick<CaseResult, "verdict" | "reasons" | "problem" | "outcome" | "keyword_hits"> {
  let verdict: CaseResult["verdict"];
  let reasons: CaseResult["reasons"] = [];
  let problem: string | null = null;
  if (r.error !== null && r.content === "") {
    verdict = "error";
    problem = r.error;
  } else if (r.done_reason === "length" || (numPredict !== undefined && r.eval_count === numPredict)) {
    verdict = "cut_off";
    problem = `the reply stopped at the output limit (${numPredict ?? "?"} tokens)`;
  } else {
    const v = parseReviewVerdict(r.content, c.call);
    verdict = v.verdict;
    if (v.verdict === "invalid") problem = v.problem;
    else reasons = v.reasons;
  }
  const exp = c.expected.verdict;
  const outcome: Outcome =
    exp !== "pass" && exp !== "fail"
      ? "unscored"
      : verdict !== "pass" && verdict !== "fail"
        ? "no_verdict"
        : verdict === exp
          ? "correct"
          : exp === "pass"
            ? "false_reject"
            : "false_pass";
  const text = reasons.map((x) => `${x.about} ${x.reason}`).join("\n").toLowerCase();
  const keyword_hits = verdict === "fail" ? c.expected.fault_keywords.filter((k) => text.includes(k.toLowerCase())) : [];
  return { verdict, reasons, problem, outcome, keyword_hits };
}

export async function runCase(c: BenchCase, o: BenchOptions): Promise<CaseResult> {
  const url = (o.ollamaUrl ?? "http://localhost:11434").replace(/\/$/, "");
  const request_sent = await prepareRequest(c, o);
  const t0 = Date.now();
  let r: ChatStreamResult;
  try {
    const res = await fetch(`${url}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request_sent),
      signal: AbortSignal.timeout(o.timeoutMs ?? DEFAULT_TIMEOUT_MS),
    });
    if (!res.ok || !res.body) {
      r = { status: res.status, content: "", thinking: "", done_reason: null, eval_count: null, prompt_eval_count: null, wall_ms: Date.now() - t0, error: `HTTP ${res.status}: ${(await res.text()).slice(0, 500)}` };
    } else {
      r = await readChatStream(res.body, res.status, t0);
    }
  } catch (e) {
    r = { status: null, content: "", thinking: "", done_reason: null, eval_count: null, prompt_eval_count: null, wall_ms: Date.now() - t0, error: (e as Error).message };
  }
  const scored = scoreReply(c, r, request_sent.options?.num_predict);
  return {
    id: c.id,
    split: c.split,
    call: c.call,
    expected: c.expected,
    ...scored,
    reply: r.content,
    thinking: r.thinking,
    done_reason: r.done_reason,
    eval_count: r.eval_count,
    prompt_eval_count: r.prompt_eval_count,
    wall_ms: r.wall_ms,
    error: r.error,
    request_sent,
  };
}

interface Tally {
  cases: number;
  scored: number;
  correct: number;
  accuracy: number | null;
  false_rejects: string[];
  false_passes: string[];
  no_verdict: string[];
  cut_offs: string[];
  unscored: string[];
  /** Correct fails whose reasons mention at least one fault keyword, of all correct fails. */
  keyword_hint: { hit: number; of: number };
  wall_ms: { total: number; mean: number; max: number };
  eval_count_mean: number | null;
}

export function tally(results: CaseResult[]): Tally {
  const scored = results.filter((r) => r.outcome !== "unscored");
  const correct = scored.filter((r) => r.outcome === "correct");
  const correctFails = correct.filter((r) => r.verdict === "fail");
  const walls = results.map((r) => r.wall_ms);
  const evals = results.map((r) => r.eval_count).filter((x): x is number => typeof x === "number");
  const total = walls.reduce((a, b) => a + b, 0);
  return {
    cases: results.length,
    scored: scored.length,
    correct: correct.length,
    accuracy: scored.length ? correct.length / scored.length : null,
    false_rejects: results.filter((r) => r.outcome === "false_reject").map((r) => r.id),
    false_passes: results.filter((r) => r.outcome === "false_pass").map((r) => r.id),
    no_verdict: results.filter((r) => r.outcome === "no_verdict").map((r) => r.id),
    cut_offs: results.filter((r) => r.verdict === "cut_off").map((r) => r.id),
    unscored: results.filter((r) => r.outcome === "unscored").map((r) => r.id),
    keyword_hint: { hit: correctFails.filter((r) => r.keyword_hits.length > 0).length, of: correctFails.length },
    wall_ms: { total, mean: results.length ? Math.round(total / results.length) : 0, max: walls.length ? Math.max(...walls) : 0 },
    eval_count_mean: evals.length ? Math.round(evals.reduce((a, b) => a + b, 0) / evals.length) : null,
  };
}

export function summarise(results: CaseResult[], settings: Record<string, unknown>): { json: any; md: string } {
  const splits = [...new Set(results.map((r) => r.split))].sort();
  const groups: Array<[string, CaseResult[]]> = [["all", results]];
  for (const s of splits) {
    groups.push([s, results.filter((r) => r.split === s)]);
    for (const call of ["scenario_review", "step_definition_review"] as const) {
      const rs = results.filter((r) => r.split === s && r.call === call);
      if (rs.length) groups.push([`${s} / ${call}`, rs]);
    }
  }
  const tallies = Object.fromEntries(groups.map(([k, rs]) => [k, tally(rs)]));
  const pct = (x: number | null) => (x === null ? "-" : `${Math.round(x * 100)}%`);
  const secs = (ms: number) => `${(ms / 1000).toFixed(1)}s`;
  const md = [
    "# Review bench",
    "",
    `Settings: ${JSON.stringify(settings)}`,
    "",
    "Keyword hits are a hint only (do the reasons mention any of the fault's keywords); a human judges whether the reasons name the real fault.",
    "",
    "| group | cases | scored | correct | accuracy | false rejects | false passes | no verdict | cut off | keyword hint | time total | mean | max |",
    "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
    ...groups.map(([k]) => {
      const t = tallies[k]!;
      return `| ${k} | ${t.cases} | ${t.scored} | ${t.correct} | ${pct(t.accuracy)} | ${t.false_rejects.length} | ${t.false_passes.length} | ${t.no_verdict.length} | ${t.cut_offs.length} | ${t.keyword_hint.hit}/${t.keyword_hint.of} | ${secs(t.wall_ms.total)} | ${secs(t.wall_ms.mean)} | ${secs(t.wall_ms.max)} |`;
    }),
    "",
    "| case | expected | verdict | outcome | keyword hits | time | eval_count | done | first reason |",
    "| --- | --- | --- | --- | --- | --- | --- | --- | --- |",
    ...results.map(
      (r) =>
        `| ${r.id} | ${r.expected.verdict} | ${r.verdict} | ${r.outcome} | ${r.keyword_hits.join(", ") || "-"} | ${secs(r.wall_ms)} | ${r.eval_count ?? "-"} | ${r.done_reason ?? "-"} | ${(r.reasons[0]?.reason ?? r.problem ?? "").replace(/\|/g, "/").replace(/\s+/g, " ").slice(0, 160)} |`
    ),
    "",
  ].join("\n");
  return { json: { settings, tallies, results: results.map((r) => ({ id: r.id, split: r.split, call: r.call, expected: r.expected.verdict, verdict: r.verdict, outcome: r.outcome, keyword_hits: r.keyword_hits, wall_ms: r.wall_ms, eval_count: r.eval_count, done_reason: r.done_reason })) }, md };
}

export async function runBench(o: BenchOptions): Promise<{ results: CaseResult[]; summary: any }> {
  const log = o.log ?? ((l: string) => console.log(`${new Date().toISOString()} ${l}`));
  let cases = loadCases(o.casesDir ?? DEFAULT_CASES_DIR, o.split ?? "all");
  if (o.call) cases = cases.filter((c) => c.call === o.call);
  if (o.filter) cases = cases.filter((c) => c.id.includes(o.filter!));
  if (o.limit !== undefined) cases = cases.slice(0, o.limit);
  if (cases.length === 0) throw new Error("no cases match");
  const settings = {
    ollama: o.ollamaUrl ?? "http://localhost:11434",
    model: o.model ?? "(the request's)",
    think: o.think ?? "(the request's)",
    num_predict: o.numPredict ?? "(the request's)",
    num_ctx: o.numCtx ?? "(the request's)",
    system_prompts: Object.keys(o.systemPrompts ?? {}),
    variant: o.variant?.name ?? null,
    split: o.split ?? "all",
    call: o.call ?? "both",
    filter: o.filter ?? null,
    started_at: new Date().toISOString(),
  };
  const caseDir = join(o.outDir, "cases");
  mkdirSync(caseDir, { recursive: true });
  writeFileSync(join(o.outDir, "run.json"), JSON.stringify({ ...settings, cases: cases.map((c) => c.id) }, null, 2) + "\n");
  const results: CaseResult[] = [];
  let summary: any = null;
  for (const [i, c] of cases.entries()) {
    const file = join(caseDir, `${c.id}.json`);
    let r: CaseResult;
    if (o.resume && existsSync(file)) {
      r = JSON.parse(readFileSync(file, "utf8"));
      log(`[${i + 1}/${cases.length}] ${c.id}: kept from an earlier run (${r.verdict}, ${r.outcome})`);
    } else {
      log(`[${i + 1}/${cases.length}] ${c.id}: asking (expected ${c.expected.verdict})`);
      r = await runCase(c, o);
      writeFileSync(file, JSON.stringify(r, null, 2) + "\n");
      log(`[${i + 1}/${cases.length}] ${c.id}: ${r.verdict} -> ${r.outcome} in ${(r.wall_ms / 1000).toFixed(1)}s${r.keyword_hits.length ? ` (keywords: ${r.keyword_hits.join(", ")})` : ""}`);
    }
    results.push(r);
    const s = summarise(results, settings);
    summary = s.json;
    writeFileSync(join(o.outDir, "summary.json"), JSON.stringify(s.json, null, 2) + "\n");
    writeFileSync(join(o.outDir, "summary.md"), s.md);
  }
  return { results, summary };
}

/** Loads a variant: a path to a module, or a bare name in scripts/review-bench-variants/. */
export async function loadVariant(nameOrPath: string): Promise<{ name: string; transform: Transform }> {
  const candidates = [isAbsolute(nameOrPath) ? nameOrPath : resolve(nameOrPath), join(VARIANTS_DIR, nameOrPath), join(VARIANTS_DIR, `${nameOrPath}.ts`)];
  const file = candidates.find((p) => existsSync(p) && p.endsWith(".ts"));
  if (!file) throw new Error(`variant "${nameOrPath}" not found (looked for ${candidates.join(", ")})`);
  const mod = await import(file);
  if (typeof mod.transform !== "function") throw new Error(`variant ${file} does not export a transform(request, case) function`);
  return { name: nameOrPath, transform: mod.transform };
}

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}
function args(name: string): string[] {
  return process.argv.flatMap((a, i) => (a === name && process.argv[i + 1] !== undefined ? [process.argv[i + 1]!] : []));
}
const num = (name: string) => (arg(name) !== undefined ? Number(arg(name)) : undefined);

if (import.meta.main) {
  try {
    const out = arg("--out");
    if (!out) throw new Error("--out <dir> is required");
    const call = arg("--call");
    if (call !== undefined && call !== "scenario_review" && call !== "step_definition_review") throw new Error('--call must be "scenario_review" or "step_definition_review"');
    const systemPrompts: BenchOptions["systemPrompts"] = {};
    for (const v of args("--system-prompt-file")) {
      const m = /^(scenario_review|step_definition_review)=(.+)$/.exec(v);
      systemPrompts[m ? (m[1] as ReviewCall) : "*"] = readFileSync(m ? m[2]! : v, "utf8");
    }
    const variantName = arg("--variant");
    const { summary } = await runBench({
      outDir: out,
      casesDir: arg("--cases"),
      split: arg("--split") ?? "all",
      call: call as ReviewCall | undefined,
      filter: arg("--filter"),
      limit: num("--limit"),
      resume: process.argv.includes("--resume"),
      ollamaUrl: arg("--ollama"),
      model: arg("--model"),
      think: process.argv.includes("--think") ? true : process.argv.includes("--no-think") ? false : undefined,
      numPredict: num("--num-predict"),
      numCtx: num("--num-ctx"),
      timeoutMs: arg("--timeout-minutes") ? Number(arg("--timeout-minutes")) * 60000 : undefined,
      systemPrompts,
      variant: variantName ? await loadVariant(variantName) : undefined,
    });
    const all = summary.tallies.all;
    console.log(`done: ${all.cases} case(s), ${all.correct}/${all.scored} correct; summary in ${join(out, "summary.md")}`);
    process.exit(0);
  } catch (e) {
    console.error("tool error:", (e as Error).message);
    process.exit(2);
  }
}
