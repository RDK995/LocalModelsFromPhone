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
