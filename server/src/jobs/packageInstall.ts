/**
 * Package install runner (FR70, component C16). Validates a model's dependency request (registry,
 * package name, exact version, reason), builds the install command as an argument list (no shell),
 * and runs it in the job worktree with a time limit. The request comes from model text, so every
 * field is checked against a fixed pattern before it can reach a network command: no ranges, URLs,
 * paths, git specs or words starting with "-". This is the only place the server gives a job
 * network access, and only after the owner allows the request. The job loop wires it in (M44b-T2).
 */

import { existsSync } from "node:fs";
import { join } from "node:path";
import { run } from "./taskChecks";
import { failureOutputForModel } from "./trimOutput";

export type PackageRegistry = "npm" | "pypi";

export interface PackageRequestInput {
  registry: PackageRegistry;
  package: string;
  version: string;
  reason: string;
}

/** The only files an approved install may add to a task's allowed files. */
export const MANIFEST_FILES: Record<PackageRegistry, string[]> = {
  npm: ["package.json", "bun.lock", "bun.lockb", "package-lock.json"],
  pypi: ["pyproject.toml", "uv.lock"]
};

export const INSTALL_TIMEOUT_MS = 300_000;

export const NPM_NAME = /^(@[a-z0-9][a-z0-9._~-]*\/)?[a-z0-9][a-z0-9._~-]*$/;
const PYPI_NAME = /^[A-Za-z0-9](?:[A-Za-z0-9._-]*[A-Za-z0-9])?$/;
const EXACT_VERSION = /^[0-9]+(?:\.[0-9]+){0,3}(?:[-+.]?[A-Za-z0-9]+(?:\.[A-Za-z0-9]+)*)?$/;
const MAX_REASON = 500;

export function validatePackageRequest(
  raw: unknown,
  language: "typescript" | "python"
): { ok: true; request: PackageRequestInput } | { ok: false; error: string } {
  const fail = (error: string) => ({ ok: false as const, error });
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return fail("The package request must be an object with registry, package, version and reason.");
  }
  const o = raw as Record<string, unknown>;
  for (const key of ["registry", "package", "version", "reason"]) {
    if (typeof o[key] !== "string") return fail(`The package request needs a text field "${key}".`);
  }
  const registry = o.registry as string;
  const name = o.package as string;
  const version = o.version as string;
  const reason = (o.reason as string).trim();

  if (registry !== "npm" && registry !== "pypi") return fail('The registry must be exactly "npm" or "pypi".');
  const expected: PackageRegistry = language === "typescript" ? "npm" : "pypi";
  if (registry !== expected) {
    return fail(`This project uses ${expected === "npm" ? "npm" : "PyPI"}, so the registry must be "${expected}", not "${registry}".`);
  }
  if (registry === "npm") {
    if (name.length > 214 || !NPM_NAME.test(name)) {
      return fail("The npm package name is not valid: use a lowercase name such as left-pad or @scope/name, at most 214 characters.");
    }
  } else if (name.length > 100 || !PYPI_NAME.test(name)) {
    return fail("The PyPI package name is not valid: use letters, digits, dots, hyphens and underscores, starting and ending with a letter or digit, at most 100 characters.");
  }
  if (version.length > 64 || !EXACT_VERSION.test(version)) {
    return fail('The version must be one exact version such as 1.2.3. Ranges, "latest", URLs, paths, git specs and spaces are not allowed.');
  }
  if (reason === "") return fail("Give a reason for adding this package.");
  if (reason.length > MAX_REASON) return fail(`The reason must be at most ${MAX_REASON} characters.`);
  return { ok: true, request: { registry, package: name, version, reason } };
}

/** The install command as an argument list (run without a shell). */
export function installCommand(worktree: string, request: PackageRequestInput): string[] {
  if (request.registry === "pypi") return ["uv", "add", `${request.package}==${request.version}`];
  const spec = `${request.package}@${request.version}`;
  const hasBun = existsSync(join(worktree, "bun.lock")) || existsSync(join(worktree, "bun.lockb"));
  if (existsSync(join(worktree, "package-lock.json")) && !hasBun) return ["npm", "install", "--save-exact", spec];
  return ["bun", "add", "--exact", spec];
}

const REACT_PAIRS: Record<string, string> = {
  react: "react-dom",
  "react-dom": "react",
  "@types/react": "@types/react-dom",
  "@types/react-dom": "@types/react"
};

/**
 * FR193 (2): the partner a react-family install must move with (react <-> react-dom, @types/react <->
 * @types/react-dom), when package.json lists it in any dependency section; otherwise null.
 */
export function reactPairPartner(packageName: string, packageJsonText: string | null): string | null {
  const partner = REACT_PAIRS[packageName];
  if (!partner || packageJsonText === null) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(packageJsonText);
  } catch {
    return null;
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return null;
  for (const section of ["dependencies", "devDependencies", "optionalDependencies", "peerDependencies"]) {
    const listed = (parsed as Record<string, unknown>)[section];
    if (typeof listed === "object" && listed !== null && !Array.isArray(listed) && Object.prototype.hasOwnProperty.call(listed, partner)) return partner;
  }
  return null;
}

export type InstallRunner = (
  worktree: string,
  argv: string[],
  timeoutMs: number
) => Promise<{ exit_status: number; output: string; timed_out: boolean }>;

/** Runs the install with the shared command runner (process group stopped at the time limit). */
export const runInstall: InstallRunner = async (worktree, argv, timeoutMs) => {
  const r = await run(argv, worktree, timeoutMs);
  return {
    exit_status: r.timedOut && r.code === 0 ? 1 : r.code,
    output: failureOutputForModel(r.output, []),
    timed_out: r.timedOut
  };
};
