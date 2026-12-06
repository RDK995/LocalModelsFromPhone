/**
 * Project creation (FR64, component C16): make a TypeScript or Python project
 * from the kit in kits/<language>/. No model is involved. Validation runs before any
 * filesystem change; the work happens in a staging folder that is renamed into
 * place only after install, git init and the first commit succeed.
 */

import { cpSync, existsSync, mkdirSync, readdirSync, renameSync, rmSync } from "fs";
import { join } from "path";
import type { Project } from "@shared/api";
import { appendProject, readProjectsConfig, type ProjectCommands } from "./projects";

const REAL_KITS_DIR = join(import.meta.dir, "..", "..", "..", "kits");
export const DEFAULT_KIT_DIR = join(REAL_KITS_DIR, "typescript");

/**
 * The folder holding the per-language kits, resolved at call time.
 * KEN_CODE_KITS_DIR: test-only override; the server's own tests point it at server/fixtures/greeting-kits (FR114).
 */
export function kitsDir(): string {
  const override = process.env.KEN_CODE_KITS_DIR;
  return override ? override : REAL_KITS_DIR;
}
export const INITIAL_COMMIT_MESSAGE = "Initial commit from the TypeScript starter kit";
export const TYPESCRIPT_COMMANDS: ProjectCommands = {
  unit: "bun test",
  typecheck: "bun run typecheck",
  lint: "bun run lint",
  scenarios: "bun run scenarios",
};
export const PYTHON_COMMANDS: ProjectCommands = {
  unit: "uv run pytest",
  typecheck: "uv run pyright",
  lint: "uv run ruff check",
  scenarios: "uv run behave",
};
/** FR68 per-file checks used when a project's commands do not set lint_file / typecheck_file. */
export const TYPESCRIPT_FILE_COMMANDS = { lint_file: "bunx biome lint {file}", typecheck_file: "bunx tsc --noEmit" };
export const PYTHON_FILE_COMMANDS = { lint_file: "uv run ruff check {file}", typecheck_file: "uv run pyright {file}" };

/** What differs per language: the kit, the install step, the commands and the first commit message. */
const KITS = {
  typescript: { install: ["bun", "install"], commands: TYPESCRIPT_COMMANDS, commitMessage: INITIAL_COMMIT_MESSAGE },
  python: {
    install: ["uv", "sync"],
    commands: PYTHON_COMMANDS,
    commitMessage: "Initial commit from the Python starter kit",
  },
} as const;

export type CreateProjectErrorCode = "invalid_name" | "unsupported_language" | "name_taken" | "folder_exists" | "create_failed";

export class CreateProjectError extends Error {
  constructor(
    readonly code: CreateProjectErrorCode,
    message: string
  ) {
    super(message);
  }
}

const NAME_PATTERN = /^[A-Za-z0-9-]+$/;
const MAX_NAME_LENGTH = 64;

/** Creates run one at a time so two creates of the same name cannot both win. */
let queue: Promise<unknown> = Promise.resolve();

export function createProject(
  configFile: string,
  request: { name: unknown; language: unknown },
  kitDir?: string
): Promise<Extract<Project, { state: "ready" }>> {
  const run = queue.then(() => createNow(configFile, request, kitDir));
  queue = run.catch(() => undefined);
  return run;
}

async function step(label: string, cwd: string, cmd: string[]): Promise<void> {
  const proc = Bun.spawn(cmd, { cwd, stdout: "pipe", stderr: "pipe", stdin: "ignore" });
  const [out, err, code] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text(), proc.exited]);
  if (code !== 0) {
    const detail = (err || out).trim().split("\n").slice(-5).join(" ");
    throw new Error(`${label} failed (exit ${code})${detail ? `: ${detail}` : ""}`);
  }
}

async function createNow(
  configFile: string,
  request: { name: unknown; language: unknown },
  kitDirOverride: string | undefined
): Promise<Extract<Project, { state: "ready" }>> {
  const { name, language } = request;
  if (typeof name !== "string" || name.length === 0 || name.length > MAX_NAME_LENGTH || !NAME_PATTERN.test(name)) {
    throw new CreateProjectError(
      "invalid_name",
      "The project name must be 1 to 64 characters: letters, digits and dashes only."
    );
  }
  if (language !== "typescript" && language !== "python") {
    throw new CreateProjectError("unsupported_language", 'Only the "typescript" and "python" languages are supported.');
  }
  const kit = KITS[language];
  const kitDir = kitDirOverride ?? join(kitsDir(), language);

  let config;
  try {
    config = readProjectsConfig(configFile);
  } catch (error) {
    throw new CreateProjectError("create_failed", error instanceof Error ? error.message : String(error));
  }
  const root = config.projectsRoot;
  const lower = name.toLowerCase();
  if (config.projects.some((p) => p.name.toLowerCase() === lower)) {
    throw new CreateProjectError("name_taken", `A project named "${name}" already exists.`);
  }
  const folder = join(root, name);
  const siblingExists = existsSync(root) && readdirSync(root).some((f) => f.toLowerCase() === lower);
  if (existsSync(folder) || siblingExists) {
    throw new CreateProjectError("folder_exists", `The folder ${folder} already exists.`);
  }

  const staging = join(root, `.${name}.creating-${crypto.randomUUID().slice(0, 8)}`);
  let current = "copying the starter kit";
  try {
    mkdirSync(root, { recursive: true });
    cpSync(kitDir, staging, { recursive: true });
    current = kit.install.join(" ");
    await step(current, staging, [...kit.install]);
    current = "git init";
    await step(current, staging, ["git", "init", "-q"]);
    current = "git add";
    await step(current, staging, ["git", "add", "-A"]);
    current = "git commit";
    await step(current, staging, [
      "git", "-c", "user.name=Ken Code", "-c", "user.email=ken-code@localhost",
      "commit", "-q", "-m", kit.commitMessage,
    ]);
    current = "moving the project into place";
    // Environment folders hold absolute paths to the staging folder, so they are
    // dropped before the rename and rebuilt in place afterwards.
    rmSync(join(staging, ".venv"), { recursive: true, force: true });
    renameSync(staging, folder);
    try {
      if (language === "python") {
        current = kit.install.join(" ");
        await step(current, folder, [...kit.install]);
      }
      current = "recording the project in the projects file";
      appendProject(configFile, { name, folder, language, commands: kit.commands });
    } catch (error) {
      rmSync(folder, { recursive: true, force: true });
      throw error;
    }
  } catch (error) {
    rmSync(staging, { recursive: true, force: true });
    throw new CreateProjectError(
      "create_failed",
      `Creating the project failed at ${current}: ${error instanceof Error ? error.message : String(error)}`
    );
  }
  return { name, folder, language, state: "ready" };
}
