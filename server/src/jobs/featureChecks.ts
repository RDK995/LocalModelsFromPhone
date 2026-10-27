/**
 * FR107 (component C16): runs a feature's checks (the plan's FR103 `checks`, rendered in `checks_feature`) against the feature
 * branch's latest commit, one scenario at a time, with the project's scenario command. The checks file is written only inside a
 * temporary detached checkout of the branch (`withBranchCheckout`), which is always removed, so the project folder and the branch
 * are never changed. The step library is the step definition files already on the branch: none are added, so a check that uses a
 * step phrase with no definition yet is "not_yet_runnable", not a failure of the code.
 */

import { randomUUID } from "crypto";
import { mkdirSync, writeFileSync } from "fs";
import { join } from "path";
import type { FeatureCheckResult, FeatureCheckRun } from "../../../shared/api";
import type { FeaturePlan } from "./featureStore";
import type { ProjectCommands } from "./projects";
import { truncateOutput } from "./redGate";
import { CHECK_TIMEOUT_MS, escapeRegex, run, scenariosExecuted, words } from "./taskChecks";
import { withBranchCheckout } from "./worktree";

export interface FeatureChecksInput {
  folder: string;
  branch: string;
  language: "typescript" | "python";
  commands: ProjectCommands;
  plan: FeaturePlan;
  afterJob: number;
  timeoutMs?: number;
}

/** The detail kept for a check that did not pass: the end of the runner's output. */
const DETAIL_LIMIT = 1500;
const tail = (text: string) => {
  const t = truncateOutput(text).trim();
  return t.length <= DETAIL_LIMIT ? t : `...${t.slice(t.length - DETAIL_LIMIT)}`;
};

/** True when the runner reports an undefined step: cucumber-js "(1 undefined)" or behave "..., 1 undefined". */
function reportsUndefined(output: string): boolean {
  const found = /(\d+) undefined/g;
  for (let m = found.exec(output); m; m = found.exec(output)) if (Number(m[1]) > 0) return true;
  return false;
}

async function runOne(argv: string[], cwd: string, timeoutMs: number): Promise<{ result: FeatureCheckResult; detail?: string }> {
  const { code, output, timedOut } = await run(argv, cwd, timeoutMs);
  if (timedOut) return { result: "fail", detail: `The check did not finish in time (${Math.round(timeoutMs / 1000)} seconds).` };
  if (code === 0 && scenariosExecuted(output) !== 0) return { result: "pass" };
  const detail = tail(output) || `The scenario command exited with status ${code}.`;
  return { result: reportsUndefined(output) ? "not_yet_runnable" : "fail", detail };
}

const finish = (input: FeatureChecksInput, commit: string, results: FeatureCheckRun["results"]): FeatureCheckRun => {
  const passed = results.filter((r) => r.result === "pass").length;
  const total = results.length;
  return { at: new Date().toISOString(), after_job: input.afterJob, commit, results, passed, total, summary: `${passed} of ${total} feature checks pass` };
};

/** Never throws: when the checkout, the install or anything else fails, every check is "fail" with the reason in words. */
export async function runFeatureChecks(input: FeatureChecksInput): Promise<FeatureCheckRun> {
  const names = input.plan.checks.scenarios.map((s) => s.name);
  const timeoutMs = input.timeoutMs ?? CHECK_TIMEOUT_MS;
  let commit = "";
  try {
    return await withBranchCheckout(input.folder, input.branch, async (dir) => {
      const rev = await run(["git", "rev-parse", "HEAD"], dir, 60_000);
      if (rev.code !== 0) throw new Error(`Could not read the branch's latest commit: ${rev.output.trim()}`);
      commit = rev.output.trim();
      const install = input.language === "typescript" ? ["bun", "install", "--frozen-lockfile"] : ["uv", "sync", "--frozen"];
      const installed = await run(install, dir, timeoutMs);
      if (installed.code !== 0 || installed.timedOut) throw new Error(`Installing the project's dependencies failed: ${tail(installed.output)}`);
      const file = join("features", `feature-checks-${randomUUID().slice(0, 8)}.feature`);
      mkdirSync(join(dir, "features"), { recursive: true });
      writeFileSync(join(dir, file), input.plan.checks_feature);
      const results: FeatureCheckRun["results"] = [];
      for (const name of names) {
        const one = await runOne([...words(input.commands.scenarios), file, "--name", `^${escapeRegex(name)}$`], dir, timeoutMs);
        results.push({ name, ...one });
      }
      return finish(input, commit, results);
    });
  } catch (error) {
    const detail = `The feature checks could not be run: ${error instanceof Error ? error.message : String(error)}`;
    return finish(input, commit, names.map((name) => ({ name, result: "fail" as const, detail })));
  }
}
