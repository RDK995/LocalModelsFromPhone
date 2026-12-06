/**
 * FR238 (2): a red/green plan reply turned down only because tasks have no test_file (a field the model's plan form cannot carry)
 * is not sent back; the job stops at once with a plain reason. Pure; the reasons are validatePlan's, matched by their stable prefix.
 */

const NO_TEST_FILE = /^Task (\d+) has no test_file\./;

/** The stuck reason when every reason is a missing-test_file one, else null. `replyContent` is the model's reply as sent. */
export function planNoTestFileStopReason(reasons: readonly string[], replyContent: string): string | null {
  if (reasons.length === 0) return null;
  const numbers: number[] = [];
  for (const reason of reasons) {
    const m = NO_TEST_FILE.exec(reason);
    if (!m) return null;
    const n = Number(m[1]);
    if (!numbers.includes(n)) numbers.push(n);
  }
  let tasks: unknown;
  try {
    tasks = (JSON.parse(replyContent) as { tasks?: unknown })?.tasks;
  } catch {
    tasks = undefined;
  }
  return numbers
    .map((n) => {
      const task = Array.isArray(tasks) ? (tasks[n - 1] as { files?: unknown } | null | undefined) : undefined;
      const files = task && Array.isArray(task.files) && task.files.every((f) => typeof f === "string") ? (task.files as string[]).join(", ") : "unknown";
      return `The server could not work out a test file for task ${n} (files: ${files}), and the model's plan form cannot carry one, so the plan was not sent back.`;
    })
    .join(" ");
}
