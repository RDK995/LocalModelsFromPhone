/**
 * Review bench, step 2: turns capture folders written by `m51s-check-proof.ts --capture <dir>` into bench case files, one per
 * DISTINCT review request (the proof re-asks identical questions when a review fails or a reply is repeated, so identical
 * requests become one case that lists every occurrence).
 *
 * Split and labels:
 *  - "tuning": a set + job named in fixtures/review-bench/labels-tuning.json (the twelve M51s sets). A step_definition_review label
 *    may be given per replayed step-definitions reply; if one case stands for occurrences with different labels it is "unsure".
 *  - "holdout": a set + job with a fixture in the holdout fixtures folder (default fixtures/review-holdout); the labels come
 *    from that fixture's `expected` block.
 *  - anything else is skipped with a warning.
 *
 * Usage (from server/):
 *   bun run scripts/review-bench-build.ts --capture <dir> [--capture <dir2> ...] [--out scripts/fixtures/review-bench/cases]
 *     [--labels scripts/fixtures/review-bench/labels-tuning.json] [--holdout-fixtures scripts/fixtures/review-holdout]
 * Output: <out>/<split>/<set>-<job>-<call>-<k>.json and <out>/index.json. The split folders it writes are emptied first.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { parseReviewVerdict, REVIEW_CALLS, requestLanguage, stableStringify, type BenchCase, type ExpectedVerdict, type ReviewCall } from "./review-bench-lib";

const HERE = import.meta.dir;
export const DEFAULT_CASES_DIR = join(HERE, "fixtures", "review-bench", "cases");
export const DEFAULT_LABELS_FILE = join(HERE, "fixtures", "review-bench", "labels-tuning.json");
export const DEFAULT_HOLDOUT_DIR = join(HERE, "fixtures", "review-holdout");

interface Label {
  expected: ExpectedVerdict;
  fault: string | null;
  fault_keywords: string[];
}

/** Every <dir>/<set>/<job>/<call>-<n>.json under a capture folder, read. */
export function readCaptures(dir: string): Array<{ file: string; data: any }> {
  const out: Array<{ file: string; data: any }> = [];
  if (!existsSync(dir)) throw new Error(`capture folder ${dir} does not exist`);
  for (const set of readdirSync(dir).sort()) {
    const setDir = join(dir, set);
    if (!isDir(setDir)) continue;
    for (const job of readdirSync(setDir).sort()) {
      const jobDir = join(setDir, job);
      if (!isDir(jobDir)) continue;
      for (const f of readdirSync(jobDir)) {
        if (!/^(scenario_review|step_definition_review)-\d+\.json$/.test(f)) continue;
        const file = join(jobDir, f);
        out.push({ file, data: JSON.parse(readFileSync(file, "utf8")) });
      }
    }
  }
  return out;
}

const isDir = (p: string): boolean => existsSync(p) && statSync(p).isDirectory();

const asLabel = (x: any, fallbackFault: string | null = null): Label => ({
  expected: x?.expected ?? "unsure",
  fault: x?.fault ?? fallbackFault,
  fault_keywords: Array.isArray(x?.fault_keywords) ? x.fault_keywords : [],
});

/** The tuning label for one captured call, or null when the labels file does not name its set + job. */
export function tuningLabel(labels: any, set: string, job: string, call: ReviewCall, stepReply: number): Label | null {
  const entry = labels?.labels?.[`${set}/${job}`];
  if (!entry) return null;
  const forCall = entry[call];
  if (!forCall) return { expected: "unsure", fault: `labels-tuning.json has no ${call} label for ${set}/${job}`, fault_keywords: [] };
  if (forCall.by_step_definitions_reply) {
    const byReply = forCall.by_step_definitions_reply;
    const keys = Object.keys(byReply).map(Number).sort((a, b) => a - b);
    // the last reply repeats, so a later attempt than the list knows is the last one listed
    const key = keys.includes(stepReply) ? stepReply : keys.filter((k) => k <= stepReply).at(-1) ?? keys[0];
    return asLabel(byReply[String(key)]);
  }
  return asLabel(forCall);
}

/** The holdout label for one captured call from the fixture's `expected` block, or null when there is no such fixture. */
export function holdoutLabel(holdoutDir: string, set: string, job: string, call: ReviewCall): Label | null {
  const file = join(holdoutDir, set, `${job}.json`);
  if (!existsSync(file)) return null;
  const e = JSON.parse(readFileSync(file, "utf8")).expected ?? {};
  const verdict: ExpectedVerdict = e[call] ?? "unsure";
  return { expected: verdict, fault: verdict === "fail" ? (e.fault ?? null) : null, fault_keywords: verdict === "fail" && Array.isArray(e.fault_keywords) ? e.fault_keywords : [] };
}

export interface BuildOptions {
  captureDirs: string[];
  outDir?: string;
  labelsFile?: string;
  holdoutDir?: string;
  log?: (line: string) => void;
}

export function buildCases(options: BuildOptions): { cases: BenchCase[]; skipped: string[] } {
  const log = options.log ?? ((l: string) => console.log(l));
  const outDir = options.outDir ?? DEFAULT_CASES_DIR;
  const labels = JSON.parse(readFileSync(options.labelsFile ?? DEFAULT_LABELS_FILE, "utf8"));
  const holdoutDir = options.holdoutDir ?? DEFAULT_HOLDOUT_DIR;
  const captures = options.captureDirs.flatMap((d) => readCaptures(d).map((c) => ({ ...c, root: d })));
  // capture order: set, job, call, n
  captures.sort((a, b) => `${a.data.set}/${a.data.job}/${a.data.call}`.localeCompare(`${b.data.set}/${b.data.job}/${b.data.call}`) || a.data.n - b.data.n);

  const groups = new Map<string, { split: string; set: string; job: string; call: ReviewCall; request: any; members: Array<{ file: string; root: string; data: any; label: Label }> }>();
  const skipped: string[] = [];
  for (const c of captures) {
    const { set, job, call } = c.data as { set: string; job: string; call: ReviewCall };
    if (!REVIEW_CALLS.includes(call)) continue;
    const stepReply = Number(c.data.replay?.step_definitions ?? 0);
    const tuning = tuningLabel(labels, set, job, call, stepReply);
    const holdout = tuning ? null : holdoutLabel(holdoutDir, set, job, call);
    const split = tuning ? "tuning" : holdout ? "holdout" : null;
    if (!split) {
      skipped.push(`${set}/${job}`);
      continue;
    }
    const key = `${split}\u0000${set}\u0000${job}\u0000${call}\u0000${stableStringify(c.data.request_built)}`;
    const g = groups.get(key) ?? { split, set, job, call, request: c.data.request_built, members: [] };
    g.members.push({ file: c.file, root: c.root, data: c.data, label: (tuning ?? holdout)! });
    groups.set(key, g);
  }
  for (const s of [...new Set(skipped)]) log(`skipped ${s}: not in the tuning labels and no holdout fixture`);

  const counters = new Map<string, number>();
  const cases: BenchCase[] = [];
  for (const g of groups.values()) {
    const ck = `${g.split}/${g.set}/${g.job}/${g.call}`;
    const k = (counters.get(ck) ?? 0) + 1;
    counters.set(ck, k);
    const distinct = new Set(g.members.map((m) => stableStringify(m.label)));
    const first = g.members[0]!.label;
    const expected =
      distinct.size === 1
        ? { verdict: first.expected, fault: first.fault, fault_keywords: first.fault_keywords, source: g.split === "tuning" ? "labels-tuning.json" : `${g.set}/${g.job}.json expected` }
        : {
            verdict: "unsure" as const,
            fault: null,
            fault_keywords: [...new Set(g.members.flatMap((m) => m.label.fault_keywords))],
            source: "labels-tuning.json",
            note: `one request stands for occurrences with different labels (${[...new Set(g.members.map((m) => m.label.expected))].join(", ")})`,
          };
    cases.push({
      id: `${g.set}-${g.job}-${g.call}-${k}`,
      split: g.split,
      set: g.set,
      job: g.job,
      call: g.call,
      k,
      language: requestLanguage(g.request),
      expected,
      occurrences: g.members.map((m) => ({ capture: relative(m.root, m.file), n: m.data.n, replay: m.data.replay })),
      captured: g.members.map((m) => ({
        n: m.data.n,
        model: m.data.request_sent?.model ?? null,
        think: m.data.request_sent?.think,
        verdict: m.data.error ? `error: ${m.data.error}` : m.data.done_reason === "length" ? "cut off" : parseReviewVerdict(m.data.content ?? "", g.call).verdict,
        done_reason: m.data.done_reason ?? null,
        eval_count: m.data.eval_count ?? null,
        wall_ms: m.data.wall_ms ?? 0,
      })),
      request: g.request,
    });
  }

  for (const split of new Set(cases.map((c) => c.split))) rmSync(join(outDir, split), { recursive: true, force: true });
  for (const c of cases) {
    mkdirSync(join(outDir, c.split), { recursive: true });
    writeFileSync(join(outDir, c.split, `${c.id}.json`), JSON.stringify(c, null, 2) + "\n");
  }
  mkdirSync(outDir, { recursive: true });
  writeFileSync(
    join(outDir, "index.json"),
    JSON.stringify(
      {
        built_at: new Date().toISOString(),
        captures: options.captureDirs,
        cases: cases.map((c) => ({ id: c.id, split: c.split, call: c.call, expected: c.expected.verdict, occurrences: c.occurrences.length })),
      },
      null,
      2
    ) + "\n"
  );
  const unsure = cases.filter((c) => c.expected.verdict === "unsure").map((c) => c.id);
  log(`built ${cases.length} case(s) from ${captures.length} captured call(s) into ${outDir}${unsure.length ? `; unsure (not scored): ${unsure.join(", ")}` : ""}`);
  return { cases, skipped: [...new Set(skipped)] };
}

function args(name: string): string[] {
  const out: string[] = [];
  process.argv.forEach((a, i) => {
    if (a === name && process.argv[i + 1] !== undefined) out.push(process.argv[i + 1]!);
  });
  return out;
}

if (import.meta.main) {
  try {
    const captureDirs = args("--capture");
    if (captureDirs.length === 0) throw new Error("give at least one --capture <dir>");
    buildCases({ captureDirs, outDir: args("--out")[0], labelsFile: args("--labels")[0], holdoutDir: args("--holdout-fixtures")[0] });
    process.exit(0);
  } catch (e) {
    console.error("tool error:", (e as Error).message);
    process.exit(2);
  }
}
