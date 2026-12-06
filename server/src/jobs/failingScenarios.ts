/**
 * FR71 / FR67 / the task failure record: the one parser for "which scenario failed". It reads the names of the task's scenarios
 * that a failed scenarios run reports as failing. cucumber-js lists each failure under "Failed scenarios:" as
 * "1) <name> # <file>:<line>" (older output carries a "Scenario:" / "Scenario Outline:" keyword before the name); behave lists
 * "Failing scenarios:" then "  <file>:<line>  <name>". Only names among `names` (the task's scenarios) count. When the runner
 * names none but the task has exactly one scenario, that one failed (the run was filtered to it). Otherwise empty:
 * the failing scenario is not known.
 */
export function failingScenarios(output: string, names: string[]): string[] {
  const found = new Set<string>();
  const text = output.replace(/\r/g, "");
  for (const m of text.matchAll(/^\s*\d+\) (?:Scenario(?: Outline)?: )?(.+?)\s+#\s+\S+:\d+\s*$/gm)) found.add(m[1].trim());
  const behave = /^Failing scenarios:\n((?:[ \t]+\S+:\d+[ \t]+.+\n?)+)/m.exec(text);
  if (behave) for (const m of behave[1].matchAll(/^[ \t]+\S+:\d+[ \t]+(.+?)\s*$/gm)) found.add(m[1].trim());
  const known = names.filter((n) => found.has(n));
  if (known.length > 0) return known;
  return names.length === 1 ? [...names] : [];
}
