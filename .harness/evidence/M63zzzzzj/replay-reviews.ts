// Replays recorded scenario_review model calls against local Ollama models (M63zzzzzj, FR227 part 2).
// Run (from repo root), one or two replays per command (shell backgrounds calls over ~180 s):
//   bun .harness/evidence/M63zzzzzj/replay-reviews.ts --list          # show the plan and what is saved
//   bun .harness/evidence/M63zzzzzj/replay-reviews.ts --max 2         # replay up to 2 pending (resumable)
//   bun .harness/evidence/M63zzzzzj/replay-reviews.ts --report        # write review-models.md
// Only the `model` field of the recorded request differs; stream:false is added. Replies saved to replies/.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = "/Users/ryankenny/Projects/CodingHarnessv2";
const E2E = join(ROOT, ".harness/evidence/e2e");
const OUT = join(ROOT, ".harness/evidence/M63zzzzzj");
const REPLIES = join(OUT, "replies");
const OLLAMA = "http://127.0.0.1:11434";
const MODELS = [
  { tag: "gemma4:31b", slug: "gemma4-31b" },
  { tag: "qwen3.8:27b-q8_0", slug: "qwen3.8-27b-q8_0" },
];
const PER_CALL_MS = 170_000;

// run dir -> "all" (every scenario_review) or "last" (last review of each job file)
const RUNS: [string, "all" | "last"][] = [
  ["2026-11-12T14-26-47-866Z-smr8pj", "all"],
  ["2026-11-12T17-49-02-346Z-kx2of4", "all"],
  ["2026-11-12T15-25-06-342Z-ihrhde", "all"],
  ["2026-11-12T18-42-25-658Z-7ffwv2", "all"],
  ["2026-11-12T20-02-04-832Z-wjb23c", "all"],
  ["2026-11-12T12-36-19-678Z-572c8x", "last"],
  ["2026-11-12T08-02-22-353Z-vs5mqp", "last"],
];

interface Item { id: string; suffix: string; run: string; job: string; call: number; at: string; origModel: string; origReply: string; origMs: number; request: any }

function items(): Item[] {
  const out: Item[] = [];
  for (const [run, mode] of RUNS) {
    const dir = join(E2E, run, "jobs");
    if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir).filter((x) => x.endsWith(".json")).sort()) {
      const d = JSON.parse(readFileSync(join(dir, f), "utf8"));
      const calls = (d.model_calls ?? []).map((c: any, i: number) => ({ c, i })).filter((x: any) => x.c.step === "scenario_review");
      const pick = mode === "all" ? calls : calls.slice(-1);
      for (const { c, i } of pick) {
        const suffix = run.split("-").pop()!;
        const job = f.slice(0, 8);
        out.push({ id: `${suffix}-${job}-${i}`, suffix, run, job, call: i, at: c.at, origModel: c.model, origReply: c.reply, origMs: c.duration_ms, request: c.request });
      }
    }
  }
  return out;
}

const file = (it: Item, m: { slug: string }) => join(REPLIES, `${it.id}-${m.slug}.json`);

async function replay(it: Item, m: { tag: string; slug: string }) {
  const body = { ...it.request, model: m.tag, stream: false };
  const started = new Date();
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), PER_CALL_MS);
  const rec: any = { id: it.id, source: { run: it.run, job_file_prefix: it.job, model_call_index: it.call, recorded_at: it.at, original_model: it.origModel, original_duration_ms: it.origMs, original_reply: it.origReply }, model: m.tag, started_at: started.toISOString() };
  try {
    const r = await fetch(`${OLLAMA}/api/chat`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: ac.signal });
    rec.http_status = r.status;
    rec.raw_response = await r.json();
    rec.status = r.ok ? "ok" : "http_error";
  } catch (e: any) {
    rec.status = ac.signal.aborted ? "timeout" : "error";
    rec.error = String(e?.message ?? e);
  } finally {
    clearTimeout(timer);
  }
  const fin = new Date();
  rec.finished_at = fin.toISOString();
  rec.duration_ms = fin.getTime() - started.getTime();
  writeFileSync(file(it, m), JSON.stringify(rec, null, 2));
  return rec;
}

function verdictOf(text: string | undefined): { v: string; note: string } {
  if (!text) return { v: "n/a", note: "" };
  try {
    const j = JSON.parse(text);
    const r = (j.reasons ?? [])[0];
    const note = r ? `${j.reasons.length} reason(s); first: ${String(r.scenario).slice(0, 50)} - ${String(r.reason).slice(0, 110)}` : "no reasons";
    return { v: String(j.verdict), note: note.replace(/\|/g, "/").replace(/\n/g, " ") };
  } catch { return { v: "unparseable", note: text.slice(0, 80).replace(/[|\n]/g, " ") }; }
}

function read(it: Item, m: { slug: string }) {
  const f = file(it, m);
  if (!existsSync(f)) return null;
  const rec = JSON.parse(readFileSync(f, "utf8"));
  const vr = rec.status === "ok" ? verdictOf(rec.raw_response?.message?.content) : { v: rec.status, note: rec.error ?? "" };
  return { rec, ...vr };
}

function report(all: Item[]) {
  const rows: string[] = [];
  let n = 0, agree = 0, dis = 0, gOrig = 0, qOrig = 0, gAgreeable = 0, skipped = 0;
  const pending: string[] = [];
  for (const it of all) {
    const g = read(it, MODELS[0]), q = read(it, MODELS[1]);
    if (!g || !q) { pending.push(it.id); continue; }
    const o = verdictOf(it.origReply);
    const valid = (x: string) => x === "pass" || x === "fail";
    let ag = "n/a";
    if (valid(g.v) && valid(q.v)) { n++; ag = g.v === q.v ? "agree" : "disagree"; ag === "agree" ? agree++ : dis++; if (g.v === o.v) gOrig++; if (q.v === o.v) qOrig++; } else skipped++;
    rows.push(`| ${it.suffix} | ${it.job} c${it.call} | ${o.v} (${it.origModel}) | ${g.v} | ${q.v} | ${ag} | ${Math.round(g.rec.duration_ms / 1000)}s / ${Math.round(q.rec.duration_ms / 1000)}s (orig ${Math.round(it.origMs / 1000)}s) | gemma: ${g.note}<br>qwen: ${q.note} |`);
  }
  const md = `# Scenario-review replay: gemma4:31b vs qwen3.8:27b-q8_0 (M63zzzzzj, AC2)

Report only. Nothing switched, no product code touched. Generated by \`replay-reviews.ts --report\`.

## How the replay differs from the original call

Each recorded \`scenario_review\` request (messages, format schema, options incl. temperature 0 and seed, think) was sent unchanged to Ollama \`${OLLAMA}/api/chat\` with only the \`model\` field changed, plus \`stream:false\` (the server streams). \`keep_alive\` was left at Ollama's default (the server sends -1). Caveats: Ollama output is not fully deterministic even at temperature 0 with a seed (GPU/batching, model load state), so a replay by the same model that made the original may differ; durations include model load/swap time when the other model was resident, and the original durations were measured on the test server possibly while other jobs ran. Models: gemma4:31b and qwen3.8:27b-q8_0 (exact installed tags, from GET /api/tags; plain qwen3.8:27b is also installed but the e2e coder is the q8_0 tag). Every original review in these runs was made by gemma4:31b.

## How to run

\`\`\`
bun .harness/evidence/M63zzzzzj/replay-reviews.ts --list
bun .harness/evidence/M63zzzzzj/replay-reviews.ts --max 2   # resumable: skips saved replies
bun .harness/evidence/M63zzzzzj/replay-reviews.ts --report
\`\`\`

Raw replies: \`.harness/evidence/M63zzzzzj/replies/<run-suffix>-<job>-<call>-<model-slug>.json\` (request source pointer, model tag, started/finished, duration, full Ollama response).

## Results

Run = run-dir suffix; call = job-file prefix and index in that job's model_calls.

| run | call | original verdict | gemma4:31b replay | qwen3.8:27b-q8_0 replay | gemma vs qwen | duration gemma / qwen | what each flagged |
|---|---|---|---|---|---|---|---|
${rows.join("\n")}

## Summary

- Replayed reviews compared: ${all.length - pending.length}; both verdicts valid: ${n}; invalid/timeout/error rows: ${skipped}; pending: ${pending.length}${pending.length ? " (" + pending.join(", ") + ")" : ""}.
- gemma4 and qwen agree: ${agree}; disagree: ${dis}.
- gemma4 replay matches the original verdict: ${gOrig} of ${n}; qwen replay matches the original verdict: ${qOrig} of ${n}.

## Runs and reviews not replayed

SKIPPED_PLACEHOLDER
`;
  writeFileSync(join(OUT, "review-models.md"), md);
  console.log(`report written: ${rows.length} rows, ${pending.length} pending`);
}

const args = process.argv.slice(2);
const all = items();
if (args.includes("--list")) {
  for (const it of all) console.log(it.id, MODELS.map((m) => (existsSync(file(it, m)) ? "saved" : "pending")).join(" "));
} else if (args.includes("--report")) {
  report(all);
} else {
  const max = Number(args[args.indexOf("--max") + 1] || 1);
  const t0 = Date.now();
  let done = 0;
  outer: for (const m of MODELS) for (const it of all) {
    if (existsSync(file(it, m))) continue;
    if (done >= max || (done > 0 && Date.now() - t0 > 60_000)) break outer;
    const r = await replay(it, m);
    done++;
    console.log(it.id, m.tag, r.status, `${r.duration_ms}ms`, verdictOf(r.raw_response?.message?.content).v);
  }
  console.log(done === 0 ? "nothing pending" : `done ${done}`);
}
