/**
 * M63zzu (FR166 (2), (6)): the check menu's open / type / click steps run in a simulated page, which needs happy-dom in the project.
 * When a menu job's approved checks use one of those steps and the project does not list both packages, the server adds them (pinned
 * to the version the server itself uses) before the red gate.
 */
export const HAPPY_DOM_VERSION = "20.12.0";
export const INTERACTION_PACKAGES = ["happy-dom", "@happy-dom/global-registrator"] as const;

const INTERACTION_STEP = [
  /^\s*(Given|When|Then|And|But)\s+I open the component in "/,
  /^\s*(Given|When|Then|And|But)\s+I open the component "[^"]*" in "/,
  /^\s*(Given|When|Then|And|But)\s+I open the page "/,
  /^\s*(Given|When|Then|And|But)\s+I type "[^"]*" into "/,
  /^\s*(Given|When|Then|And|But)\s+I click "/,
  /^\s*(Given|When|Then|And|But)\s+I click the button with the text "/,
];

/** True when any step line of the feature text is one of the menu's interaction steps. */
export function usesInteractionSteps(featureText: string): boolean {
  return featureText.split(/\r?\n/).some((line) => INTERACTION_STEP.some((re) => re.test(line)));
}

/** True when package.json lists both packages in dependencies or devDependencies. Unreadable text lists neither. */
export function listsInteractionDeps(packageJsonText: string): boolean {
  let pkg: any;
  try {
    pkg = JSON.parse(packageJsonText);
  } catch {
    return false;
  }
  const listed = (name: string) => Boolean(pkg?.dependencies?.[name] ?? pkg?.devDependencies?.[name]);
  return INTERACTION_PACKAGES.every(listed);
}

export function interactionDepsArgv(): string[] {
  return ["bun", "add", "--dev", "--exact", ...INTERACTION_PACKAGES.map((p) => `${p}@${HAPPY_DOM_VERSION}`)];
}

/** The two packages with the version, as named in events and the stuck reason. */
export const interactionDepsLabel = (): string => INTERACTION_PACKAGES.map((p) => `${p}@${HAPPY_DOM_VERSION}`).join(" and ");

/** FR172 (5): true when the reason text cites rule (7) and no other numbered rule ("(7)", "rule 7", "rule (7)"). */
export function citesOnlyRuleSeven(reason: string): boolean {
  const numbers = new Set<string>();
  for (const m of reason.matchAll(/\((\d+)\)|\brules?\s+(\d+)\b/gi)) numbers.add((m[1] ?? m[2])!);
  return numbers.size === 1 && numbers.has("7");
}

const BROWSER_WORDS = /\b(?:browser|rendered environment|rendering environment|real page|running app)\b/i;

/** The numbers of the rules a text cites ("(7)", "rule 7", "rule (7)"). */
function citedRuleNumbers(text: string): Set<string> {
  const numbers = new Set<string>();
  for (const m of text.matchAll(/\((\d+)\)|\brules?\s+(\d+)\b/gi)) numbers.add((m[1] ?? m[2])!);
  return numbers;
}

/**
 * FR246 (1): splits a reviewer reason into sentences (on ".", "!" or "?" followed by white space or the end). A browser sentence cites rule (7) and no
 * other numbered rule, or (when it cites no other rule) names a browser, a rendered or rendering environment, a real page or a running app.
 * `aside` holds the browser sentences; `rest` the other sentences joined by one space ("" when none).
 */
export function browserPartOf(reason: string): { aside: string[]; rest: string } {
  const aside: string[] = [];
  const rest: string[] = [];
  for (const raw of reason.split(/(?<=[.!?])\s+/)) {
    const sentence = raw.trim();
    if (sentence === "") continue;
    const numbers = citedRuleNumbers(sentence);
    const otherRule = [...numbers].some((n) => n !== "7");
    const browser = !otherRule && (numbers.has("7") || BROWSER_WORDS.test(sentence));
    (browser ? aside : rest).push(sentence);
  }
  return { aside, rest: rest.join(" ").trim() };
}

type PhraseStep = { phrase: string; args: string[] } | { new_step: string };

/** FR172 (5): true when every step of the scenario is a menu step and at least one of them opens, types or clicks. */
export function isMenuInteractionScenario(sc: { given: PhraseStep[]; when: PhraseStep[]; then: PhraseStep[] }, menuPhrases: ReadonlySet<string>): boolean {
  const steps = [...sc.given, ...sc.when, ...sc.then];
  if (!steps.every((st) => "phrase" in st && menuPhrases.has(st.phrase))) return false;
  return steps.some((st) => "phrase" in st && usesInteractionSteps(`When ${st.phrase.replace(/\{string\}/g, '"x"')}`));
}

/** FR232 (B1, B2): the menu's render steps (the page is rendered in a simulated page, no real browser). */
const RENDER_PHRASES: ReadonlySet<string> = new Set(["I render the component in {string}", "I render the component {string} in {string}"]);

/** FR232 (B1, B2): true when every step of the scenario is a menu step and at least one of them renders a component. */
export function isRenderStepScenario(sc: { given: PhraseStep[]; when: PhraseStep[]; then: PhraseStep[] }, menuPhrases: ReadonlySet<string>): boolean {
  const steps = [...sc.given, ...sc.when, ...sc.then];
  if (!steps.every((st) => "phrase" in st && menuPhrases.has(st.phrase))) return false;
  return steps.some((st) => "phrase" in st && RENDER_PHRASES.has(st.phrase));
}

/** FR232 (B1, B2): true when any scenario holds a render step (menu or not). */
export const holdsRenderStep = (scenarios: ReadonlyArray<{ given: PhraseStep[]; when: PhraseStep[]; then: PhraseStep[] }>): boolean =>
  scenarios.some((sc) => [...sc.given, ...sc.when, ...sc.then].some((st) => "phrase" in st && RENDER_PHRASES.has(st.phrase)));

/** FR232 (B1, B2): true when the text names a UI framework (React, Preact, Vue, Svelte, Solid, Angular) as a whole word, in any case. */
export function namesUiFramework(text: string): boolean {
  return /\b(React|Preact|Vue|Svelte|Solid|Angular)\b/i.test(text);
}

/** FR232 (B1, B2): true when an owner's answer in a feature handoff note (the "A:" lines before the job list) names a UI framework. */
export function handoffAnswersNameUiFramework(handoffNote: string): boolean {
  const head = handoffNote.split("\nApproved job list:")[0] ?? "";
  return head.split(/\r?\n/).some((line) => line.startsWith("A: ") && namesUiFramework(line));
}

const TYPE_PHRASE = "I type {string} into {string}";
const CLICK_BUTTON_PHRASE = "I click the button with the text {string}";
const ELEMENT_TEXT_PHRASE = "the page has an element {string} with the text {string}";
const CONTAINS_TEXT_PHRASE = "the page contains the text {string}";
const REMOVE_WORDS = ["delete", "remove", "×", "clear"];

/** A menu step as the sentence a reader sees: the phrase with its {string} slots filled by the quoted args. */
function renderedStep(phrase: string, args: string[]): string {
  let i = 0;
  return phrase.replace(/\{string\}/g, () => `"${args[i++] ?? ""}"`);
}

/**
 * FR246 (2): a menu scenario that types one item, clicks a remove button (the button text is or starts with Delete, Remove, ×, Clear) and then
 * expects the typed text or the remove button's text on the page contradicts itself. Walks the given, when and then steps in order (the given
 * steps count for the typing). Returns the offending then step as text, e.g. `the page has an element "li" with the text "First Item"`, else null.
 */
export function removedStillExpected(sc: { given: PhraseStep[]; when: PhraseStep[]; then: PhraseStep[] }): string | null {
  const typed = new Set<string>();
  let clickText: string | null = null;
  let typedAfterClick = false;
  for (const st of [...sc.given, ...sc.when]) {
    if (!("phrase" in st)) continue;
    if (st.phrase === TYPE_PHRASE) {
      if (clickText !== null) typedAfterClick = true;
      else typed.add(st.args[0] ?? "");
    } else if (st.phrase === CLICK_BUTTON_PHRASE && clickText === null && typed.size > 0) {
      const text = (st.args[0] ?? "").trim().toLowerCase();
      if (REMOVE_WORDS.some((w) => text === w || text.startsWith(w))) clickText = (st.args[0] ?? "").trim();
    }
  }
  if (clickText === null || typedAfterClick || typed.size !== 1) return null;
  const [item] = [...typed];
  const matches = (text: string) => text === item || text.toLowerCase() === clickText!.toLowerCase();
  for (const st of sc.then) {
    if (!("phrase" in st)) continue;
    const text = st.phrase === ELEMENT_TEXT_PHRASE ? st.args[1] : st.phrase === CONTAINS_TEXT_PHRASE ? st.args[0] : undefined;
    if (text !== undefined && matches(text)) return renderedStep(st.phrase, st.args);
  }
  return null;
}
