/**
 * FR249 (4): a red test that hard-codes a test id the approved scenarios do not name, though it starts like one of theirs.
 * Pure text checks; the red stage calls them once per task (the red go-back budget).
 */

type AnyStep = { phrase: string; args: string[] } | { new_step: string };
interface ScenarioSteps {
  given: readonly AnyStep[];
  when: readonly AnyStep[];
  then: readonly AnyStep[];
}

const ATTRIBUTE_PHRASE = "the page has an element {string} with the attribute {string} set to {string}";
const SELECTOR_ID = /\[data-testid=\\?["']?([^\]"'\\]+)/g;
const ATTRIBUTE_TEXT = /the page has an element "[^"]*" with the attribute "data-testid" set to "([^"]*)"/g;
const TEST_ID_CALL = /\b(?:get|query|find)(?:All)?ByTestId\(\s*(["'`])((?:\\.|(?!\1)[^\\])*)\1/g;

/** The data-testid values the scenarios name: the third arg of the attribute step when the attribute is data-testid, and each `[data-testid="..."]` in a step arg or step text. */
export function scenarioTestIds(scenarios: readonly ScenarioSteps[]): string[] {
  const found: string[] = [];
  const add = (value: string | undefined): void => {
    if (value !== undefined && value !== "" && !found.includes(value)) found.push(value);
  };
  for (const s of scenarios) {
    for (const step of [...s.given, ...s.when, ...s.then]) {
      if ("new_step" in step) {
        for (const m of step.new_step.matchAll(ATTRIBUTE_TEXT)) add(m[1]);
        for (const m of step.new_step.matchAll(SELECTOR_ID)) add(m[1]);
        continue;
      }
      if (step.phrase === ATTRIBUTE_PHRASE && step.args[1] === "data-testid") add(step.args[2]);
      for (const arg of step.args) for (const m of String(arg).matchAll(SELECTOR_ID)) add(m[1]);
    }
  }
  return found;
}

/** Every test id value (or template) the test text hard-codes in a by-test-id query or a `[data-testid=...]` selector. */
function hardCodedTestIds(text: string): string[] {
  const ids: string[] = [];
  for (const m of text.matchAll(TEST_ID_CALL)) ids.push(m[2]);
  for (const m of text.matchAll(SELECTOR_ID)) ids.push(m[1]);
  return ids;
}

/** Whether a template (with `${...}` holes) can stand for the value. */
function templateMatches(template: string, value: string): boolean {
  if (!template.includes("${")) return template === value;
  const parts = template.split(/\$\{[^}]*\}/).map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return new RegExp(`^${parts.join(".*")}$`).test(value);
}

/** The literal first dash-separated word of an id or template, or null when a template hole comes first. */
function firstWord(id: string): string | null {
  const word = id.split("-")[0];
  return word === "" || word.includes("${") ? null : word;
}

/**
 * The scenario's test id a red test's id should have been, and the id the test uses, or null. An id counts when it is not one of the
 * scenario values (a template that can stand for one does not count) but shares its first dash-separated word with one.
 */
export function findRedTestIdClash(testText: string, scenarioIds: readonly string[]): { scenarioId: string; used: string } | null {
  if (scenarioIds.length === 0) return null;
  for (const id of hardCodedTestIds(testText)) {
    if (scenarioIds.some((v) => templateMatches(id, v))) continue;
    const word = firstWord(id);
    if (word === null) continue;
    const near = scenarioIds.find((v) => firstWord(v) === word);
    if (near !== undefined) return { scenarioId: near, used: id };
  }
  return null;
}

/** The scenario's test id a red test's id should have been, or null. */
export function redTestIdClash(testText: string, scenarioIds: readonly string[]): string | null {
  return findRedTestIdClash(testText, scenarioIds)?.scenarioId ?? null;
}
