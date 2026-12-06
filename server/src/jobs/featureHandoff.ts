/**
 * FR105 handoff note (M58): what a feature's next job is told about the feature so far, built from the feature branch's git history
 * and the feature's records. No model conversation is ever read here. Git runs read-only (`rev-parse`, `diff`) with explicit refs
 * in the project's git folder; nothing is read from the working files.
 */

import { extname } from "path";
import type { Job } from "./jobStore";
import type { Feature, FeaturePlan } from "./featureStore";
import { declaredNames } from "./codeMap";
import { renderFeature, type ProposedScenario } from "./scenarios";

export const HANDOFF_NOTE_MAX_CHARS = 8000;

/** The block both of a feature job's early model calls (questions, scenario proposal) carry: FR105's handoff note and the do-not-ask-again rule. */
export function handoffPromptBlock(note: string): string {
  return (
    "This job is one job of a larger feature. The feature's handoff note (the owner's answers so far and what earlier jobs built):\n" +
    `${note}\n\n` +
    "Do not ask again, or propose checks that contradict, anything the feature's answers above already settle."
  );
}

/** FR107: the fixed lead sentence of the block that offers a feature job the feature checks' steps. */
export const FEATURE_CHECK_STEPS_LEAD =
  "These are the steps of the feature's checks. Any of them that is not in the step library may be used as a new step (marked as a new step), so this job can make the feature's checks runnable:";

/** FR107: the feature checks' step phrases, one per line, offered to a feature job's scenario proposal. */
export function featureCheckStepsBlock(steps: readonly string[]): string {
  return `${FEATURE_CHECK_STEPS_LEAD}\n${steps.join("\n")}`;
}

/** FR125: the fixed lead sentence of the block that tells a feature job its own feature checks are already in its proposal. */
export const FEATURE_CHECKS_LEAD =
  'These are this job\'s feature checks. They are already included in your proposal exactly as approved, each labelled "new", so do not write them again. Reply only with any other scenarios of your own (an empty list is fine), and no more than the proposal\'s limit of 3 scenarios in total leaves room for:';

/** FR125: the job's own feature checks as Gherkin text (no blank lines), after the fixed lead sentence. */
export function featureChecksBlock(checks: readonly ProposedScenario[]): string {
  const gherkin = renderFeature({ feature: "Feature checks", scenarios: checks.map((c) => ({ ...c, label: "new" as const })) });
  return `${FEATURE_CHECKS_LEAD}\n${gherkin.split("\n").filter((l) => l.trim() !== "").join("\n")}`;
}

const GIT_TIMEOUT_MS = 120_000;

async function git(folder: string, args: string[]): Promise<string> {
  const proc = Bun.spawn(["git", "-C", folder, ...args], { stdout: "pipe", stderr: "pipe", stdin: "ignore", timeout: GIT_TIMEOUT_MS });
  const [out, err, code] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text(), proc.exited]);
  if (code !== 0) throw new Error(`git ${args[0]} failed (exit ${code})${err.trim() ? `: ${err.trim()}` : ""}`);
  return out;
}

/** The full detail lines of one approved job (everything after its title line). */
async function jobDetail(folder: string, job: Job): Promise<string[]> {
  const lines: string[] = [];
  const worktree = job.worktree;
  if (worktree) {
    try {
      const tip = (await git(folder, ["rev-parse", "--verify", `refs/heads/${worktree.branch}`])).trim();
      const base = worktree.base_commit;
      const files: { path: string; added: string; removed: string }[] = [];
      for (const row of (await git(folder, ["diff", "--numstat", base, tip])).split("\n").filter(Boolean)) {
        const [added, removed, ...rest] = row.split("\t");
        files.push({ path: rest.join("\t"), added, removed });
      }
      lines.push("  Files changed:");
      if (files.length === 0) lines.push("    (none)");
      for (const f of files) lines.push(`    ${f.path} (+${f.added} -${f.removed})`);
      const names: string[] = [];
      for (const f of files) {
        const diff = await git(folder, ["diff", "-U0", base, tip, "--", f.path]);
        const added = diff
          .split("\n")
          .filter((l) => l.startsWith("+") && !l.startsWith("+++"))
          .map((l) => l.slice(1))
          .join("\n");
        for (const name of declaredNames(extname(f.path), added)) if (!names.includes(name)) names.push(name);
      }
      lines.push(`  Added functions, classes and exported items: ${names.length > 0 ? names.join(", ") : "(none)"}`);
    } catch {
      lines.push("  Files changed: (could not be read from git)");
    }
  }
  const scenarios = job.approved_scenarios?.proposal.scenarios.map((s) => s.name) ?? [];
  lines.push(`  Approved scenarios: ${scenarios.length > 0 ? scenarios.join("; ") : "(none)"}`);
  return lines;
}

function endedInWords(head: string, job: Job): string {
  switch (job.state) {
    case "approved":
      if (job.events?.some((e) => e.kind === "already_done")) return `${head} ended already done by earlier work (no commit was made).`;
      return `${head} ended approved at sign-off.`;
    case "stuck":
      return `${head} ended stuck${job.stuck?.reason ? `: ${job.stuck.reason}` : ""}.`;
    case "thrown_away":
      return `${head} ended thrown away.`;
    default:
      return `${head} ended in the state ${job.state.replace(/_/g, " ")}.`;
  }
}

function titleOf(job: Job): string {
  return job.request.split("\n")[0].trim();
}

/** Builds FR105's note for the planned job `nextIndex` (1-based). Always at most `maxChars` characters. */
export async function buildHandoffNote(
  input: { folder: string; feature: Feature; jobs: Job[]; nextIndex: number },
  maxChars = HANDOFF_NOTE_MAX_CHARS
): Promise<string> {
  const { folder, feature, jobs, nextIndex } = input;
  const plan = feature.plan as FeaturePlan | undefined;
  const planJobs = plan && plan.too_big === false ? plan.jobs : [];
  const titleAt = (i: number): string => feature.jobs?.[i]?.title ?? planJobs[i]?.title ?? titleOf(jobs[i]);

  // Part 1
  const part1: string[] = ["Feature description:", feature.description, ""];
  const answered = (feature.questions ?? []).filter((q) => q.answer !== undefined && q.answer !== "");
  if (answered.length === 0) part1.push("No questions were asked.");
  else for (const q of answered) part1.push(`Q: ${q.question}`, `A: ${q.answer}`);

  // Part 2
  const part2: string[] = ["", "Approved job list:"];
  planJobs.forEach((p, i) => {
    const state = i < jobs.length ? jobs[i].state : i + 1 === nextIndex ? "next" : "not made yet";
    part2.push(`${i + 1}. ${p.title} - ${state}`);
  });

  // Part 3: one entry per approved job: full lines and the shortened line
  const sections: { full: string[]; short: string }[] = [];
  for (let i = 0; i < jobs.length; i++) {
    if (jobs[i].state !== "approved") continue;
    const title = titleAt(i);
    sections.push({
      full: [`Job ${i + 1} (${title}): approved`, ...(await jobDetail(folder, jobs[i]))],
      short: `Job ${i + 1} (${title}): approved — details shortened to fit.`,
    });
  }

  // Part 4
  const part4: string[] = [""];
  if (jobs.length === 0) part4.push("This is the feature's first job.");
  else {
    const last = jobs.length - 1;
    const job = jobs[last];
    part4.push(`How the last job ended: ${endedInWords(`Job ${last + 1} (${titleAt(last)})`, job)}`);
  }

  const assemble = (shortened: number): string => {
    const part3: string[] = sections.length > 0 ? ["", "Approved jobs' work:"] : [];
    sections.forEach((s, i) => part3.push(...(i < shortened ? [s.short] : s.full)));
    return [...part1, ...part2, ...part3, ...part4].join("\n");
  };

  let note = assemble(0);
  for (let n = 1; note.length > maxChars && n <= sections.length; n++) note = assemble(n);
  if (note.length > maxChars) note = maxChars > 0 ? note.slice(0, Math.max(0, maxChars - 1)) + "…" : "";
  return note;
}
