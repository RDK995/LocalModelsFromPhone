/**
 * The refactor stage after a red/green task's green commit (FR118, component C16). Pure helpers: the plain-words
 * message that opens the refactor conversation, and the discard that puts a failed tidy-up back to the green commit.
 */

import { rmSync } from "fs";
import { join } from "path";
import { git, isTracked } from "./taskGuards";

/** The user message of the refactor conversation. */
export function refactorMessage(input: { goal: string; files: string[]; testFile: string; forms: string[]; contents: string[] }): string {
  return (
    `This is the refactor stage. Goal of the task: ${input.goal}\n` +
    `The task's checks pass and the work is committed. Make one short tidy-up of the task's files only, with no change in behaviour, then finish. ` +
    `If nothing needs tidying, finish at once. The test file ${input.testFile} is protected: you may not change it. ` +
    `A tidy-up that fails the checks is thrown away.\n` +
    `Files you may change: ${input.files.join(", ")}\nEdit form per file:\n${input.forms.join("\n")}\n\nThe task's files:\n${input.contents.join("\n\n")}`
  );
}

/** Throw a tidy-up away: every changed path goes back to HEAD (the green commit), and files the tidy-up created are deleted. */
export async function discardTidyUp(worktree: string, changed: string[]): Promise<void> {
  for (const p of changed) {
    if (await isTracked(worktree, p)) await git(worktree, ["checkout", "HEAD", "--", p]);
    else rmSync(join(worktree, p), { recursive: true, force: true });
  }
}
