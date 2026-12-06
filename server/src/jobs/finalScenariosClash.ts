/**
 * FR254 (2), (3): a feature job's final_scenarios check that fails only on an EARLIER job's frozen "is absent" file step
 * (`the file "<path>" does not contain "<text>"` / `the file "<path>" does not exist`) on a file this job's tasks were allowed to
 * change is a planning clash, not something another try can fix. This reads the cucumber "Failed scenarios:" block of the check's
 * output; anything it cannot read with certainty is not a clash (the caller keeps today's stuck reason).
 */

export interface PlanningClash {
  /** The failed scenario's name. */
  scenario: string;
  /** The failed step's text, without its keyword. */
  step: string;
  /** The file the step looks at. */
  file: string;
  /** The earlier job's frozen feature file, e.g. features/job-<id>.feature. */
  featureFile: string;
}

/** The fixed start of the stuck reason of a planning clash; the feature's pause reads it to take "try again" away. */
export const PLANNING_CLASH_PREFIX = "Planning clash:";

export const isPlanningClashReason = (reason: string | undefined): boolean => (reason ?? "").startsWith(PLANNING_CLASH_PREFIX);

const SCENARIO_LINE = /^ {2}\d+\) (.+) # (features\/job-(.+)\.feature):\d+\s*$/;
const STEP_LINE = /^ {5,9}(?:Given|When|Then|And|But|\*) (.+) # \S+:\d+\s*$/;
const ABSENT_STEP = [/^the file "([^"]+)" does not contain ".*"$/, /^the file "([^"]+)" does not exist$/];
const SUMMARY_LINE = /^\d+ (?:hooks?|scenarios?|steps?) \(/;

const normal = (path: string): string => path.replace(/^\.\//, "");

/** The clashes in `output`, or undefined unless there is at least one failed scenario and every failed step of every one is a clash. */
export function planningClashOf(output: string, ownJobId: string, allowedFiles: string[]): PlanningClash[] | undefined {
  const lines = output.split("\n");
  const start = lines.findIndex((l) => l.trim() === "Failed scenarios:");
  if (start < 0) return undefined;
  const allowed = new Set(allowedFiles.map(normal));
  const clashes: PlanningClash[] = [];
  let open: { scenario: string; featureFile: string; steps: number } | undefined;
  const closeOk = (): boolean => open === undefined || open.steps > 0;
  for (let i = start + 1; i < lines.length; i++) {
    const line = lines[i];
    if (SUMMARY_LINE.test(line)) break;
    const header = SCENARIO_LINE.exec(line);
    if (header) {
      if (!closeOk()) return undefined;
      if (header[3] === ownJobId) return undefined;
      open = { scenario: header[1], featureFile: header[2], steps: 0 };
      continue;
    }
    const stepLine = STEP_LINE.exec(line);
    if (!stepLine || !open) continue;
    const step = stepLine[1];
    const file = ABSENT_STEP.map((re) => re.exec(step)?.[1]).find((f) => f !== undefined);
    if (file === undefined || !allowed.has(normal(file))) return undefined;
    open.steps++;
    clashes.push({ scenario: open.scenario, step, file: normal(file), featureFile: open.featureFile });
  }
  if (!closeOk()) return undefined;
  return clashes.length > 0 ? clashes : undefined;
}

/** The stuck reason of a planning clash: one plain line per clash, then the check's whole output so nothing is lost. */
export function planningClashReason(clashes: PlanningClash[], output: string): string {
  const lines = clashes.map(
    (c) =>
      `${PLANNING_CLASH_PREFIX} ${c.featureFile.replace(/\.feature$/, "")}'s check "${c.scenario}" says ${c.step}, but this job had to change ${c.file}; trying again would fail the same way, so the plan needs a re-plan.`,
  );
  return `${lines.join("\n")}\n\n${output}`;
}
