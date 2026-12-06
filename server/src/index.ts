/**
 * Server entry point.
 *
 * Reads the bearer token from the token file written by the ops token command
 * (default ~/.phone-models/token, mode 0600), refuses to start if the file is
 * missing, empty, not a regular file, or group/world-readable, then starts the
 * HTTP server on 127.0.0.1:7789 in front of Ollama at 127.0.0.1:11434.
 *
 * Server setting:
 *   PHONE_MODELS_RESEARCH_BUDGET_MS - deep research time budget in milliseconds
 *                            (positive integer; absent or invalid -> the 480000 default)
 *   PHONE_MODELS_RESEARCH_MODEL - the one model deep research runs on (FR34); GET /v1/state
 *                            reports it and deep research is refused unless it is loaded
 *                            (trimmed; absent or blank -> qwen3.5:35b-a3b)
 *   PHONE_MODELS_CODING_MODELS_FILE - JSON file {"models": [...], "suggested": "..."} naming the
 *                            coding models GET /v1/state flags (FR50); a missing file means
 *                            qwen3-coder:30b + devstral:24b; an invalid file stops startup
 *                            (default ~/.phone-models/coding-models.json)
 *   PHONE_MODELS_WORKTREES_DIR - directory of job git worktrees, one <job id> each (default ~/.phone-models/worktrees)
 *   PHONE_MODELS_JOBS_DIR    - directory of job records, one <id>.json each (default ~/.phone-models/jobs)
 *   PHONE_MODELS_FEATURES_DIR - directory of feature records, one <id>.json each (default ~/.phone-models/features)
 *   PHONE_MODELS_PROJECTS_FILE - JSON file {"projects_root": "...", "projects": [...]} listing the
 *                            projects coding jobs may use (FR63), served by GET /v1/projects; a
 *                            missing file means no projects; an invalid file stops startup
 *                            (default ~/.phone-models/projects.json)
 *   PHONE_MODELS_JOB_MODEL_FILE - JSON file {"model": "...", "num_ctx": N} naming the one model coding jobs run on
 *                            and its context window (FR77); an unusable file does not stop startup, but
 *                            creating or resuming a job is refused (default ~/.phone-models/job-model.json)
 *   PHONE_MODELS_JOB_SETUP_MINUTES - a job's setup time limit in minutes (FR87): from the job being created until
 *                            planning starts, time waiting for the owner not counted (positive number; absent
 *                            or invalid -> the 30 default)
 *
 * Test-only overrides (never set these in the LaunchAgent):
 *   PHONE_MODELS_PORT        - listen port (loopback host is not overridable)
 *   PHONE_MODELS_TOKEN_FILE  - token file path
 *   PHONE_MODELS_OLLAMA_URL  - Ollama base URL (default http://127.0.0.1:11434)
 *   PHONE_MODELS_SEARCH_URL  - search service base URL (default http://127.0.0.1:7790)
 */

import { readFileSync, statSync } from "fs";
import { homedir } from "os";
import { join } from "path";
import { DEFAULT_CODING_MODELS_FILE, readCodingModelsConfig } from "./codingModels";
import { DEFAULT_PROJECTS_FILE, readProjectsConfig } from "./jobs/projects";
import { DEFAULT_JOB_MODEL_FILE, readJobModelConfig } from "./jobs/jobModel";
import { DEFAULT_JOBS_DIR, DEFAULT_WORKTREES_DIR } from "./jobs/jobStore";
import { DEFAULT_FEATURES_DIR } from "./jobs/featureStore";
import { parseQueueMode } from "./jobs/jobQueue";
import { GenerationManager } from "./generations/manager";
import { createServer, DEFAULT_RESEARCH_MODEL, setValidToken } from "./http/server";
import { OllamaClient } from "./ollama/client";
import { createWebTools } from "./web/tools";

const LISTEN_HOST = "127.0.0.1";
const OLLAMA_URL = "http://127.0.0.1:11434";
const SEARCH_URL = "http://127.0.0.1:7790";
const DEFAULT_PORT = 7789;
export const DEFAULT_TOKEN_FILE = join(homedir(), ".phone-models", "token");

/**
 * Read the bearer token, enforcing the same rule as the ops token command:
 * a group- or world-readable file is refused.
 * @throws {Error} if the file is missing, unsafe, or empty
 */
export function readTokenFile(filePath: string): string {
  let stats;
  try {
    stats = statSync(filePath);
  } catch {
    throw new Error(
      `Token file "${filePath}" not found; create it with the ops token command`
    );
  }
  if (!stats.isFile()) {
    throw new Error(`Token file "${filePath}" is not a regular file`);
  }
  if ((stats.mode & 0o044) !== 0) {
    throw new Error(
      `Token file "${filePath}" is group or world-readable (mode ${(stats.mode & 0o777).toString(8)}); it must be 0600`
    );
  }
  const token = readFileSync(filePath, "utf-8").trim();
  if (!token) {
    throw new Error(`Token file "${filePath}" is empty`);
  }
  return token;
}

function parsePortOverride(value: string | undefined): number | undefined {
  if (value === undefined || value === "") return undefined;
  const port = Number(value);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`PHONE_MODELS_PORT must be an integer 1-65535, got "${value}"`);
  }
  return port;
}

export { DEFAULT_RESEARCH_MODEL };

export function parseResearchModel(value: string | undefined): string {
  const name = value?.trim();
  return name ? name : DEFAULT_RESEARCH_MODEL;
}

export function parseResearchBudget(value: string | undefined): number | undefined {
  if (value === undefined || !/^[1-9]\d*$/.test(value.trim())) return undefined;
  const ms = Number(value.trim());
  return Number.isSafeInteger(ms) ? ms : undefined;
}

/** FR87: PHONE_MODELS_JOB_SETUP_MINUTES as a limit in ms; undefined (the 30-minute default) unless it is a positive number. */
export function parseSetupMinutes(value: string | undefined): number | undefined {
  if (value === undefined || value.trim() === "") return undefined;
  const minutes = Number(value.trim());
  return Number.isFinite(minutes) && minutes > 0 ? minutes * 60 * 1000 : undefined;
}

/** The job service options main() builds: every feature stage on, and the check menu (FR164 (4)). */
export function mainJobsOptions(env: Record<string, string | undefined>) {
  const setupLimitMs = parseSetupMinutes(env.PHONE_MODELS_JOB_SETUP_MINUTES);
  return {
    jobsDir: env.PHONE_MODELS_JOBS_DIR || DEFAULT_JOBS_DIR,
    featuresDir: env.PHONE_MODELS_FEATURES_DIR || DEFAULT_FEATURES_DIR,
    worktreesDir: env.PHONE_MODELS_WORKTREES_DIR || DEFAULT_WORKTREES_DIR,
    queueMode: parseQueueMode(env.PHONE_MODELS_JOB_QUEUE_MODE),
    taskLimits: setupLimitMs === undefined ? { redGreen: true, refactor: true } : { setupLimitMs, redGreen: true, refactor: true },
    loadJobModel: true,
    featureQuestions: true,
    featurePlanning: true,
    featureJobs: true,
    featureRewrite: true,
    featureChecks: true,
    checkMenu: true,
    jobModel: readJobModelConfig(env.PHONE_MODELS_JOB_MODEL_FILE || DEFAULT_JOB_MODEL_FILE),
  };
}

export function main(env: Record<string, string | undefined> = process.env): void {
  const tokenFile = env.PHONE_MODELS_TOKEN_FILE || DEFAULT_TOKEN_FILE;
  const port = parsePortOverride(env.PHONE_MODELS_PORT) ?? DEFAULT_PORT;

  setValidToken(readTokenFile(tokenFile));

  const projectsFile = env.PHONE_MODELS_PROJECTS_FILE || DEFAULT_PROJECTS_FILE;
  readProjectsConfig(projectsFile); // refuse to start on an invalid file

  const ollama = new OllamaClient(env.PHONE_MODELS_OLLAMA_URL || OLLAMA_URL);
  const webTools = createWebTools({ baseUrl: env.PHONE_MODELS_SEARCH_URL || SEARCH_URL });
  const budgetMs = parseResearchBudget(env.PHONE_MODELS_RESEARCH_BUDGET_MS);
  const manager = new GenerationManager(ollama, webTools, budgetMs === undefined ? {} : { budgetMs });
  const server = createServer({
    ollama,
    manager,
    port,
    icon: webTools.icon,
    researchModel: parseResearchModel(env.PHONE_MODELS_RESEARCH_MODEL),
    codingModels: readCodingModelsConfig(env.PHONE_MODELS_CODING_MODELS_FILE || DEFAULT_CODING_MODELS_FILE),
    projects: { configFile: projectsFile },
    jobs: mainJobsOptions(env),
  });

  if (server.hostname !== LISTEN_HOST) {
    server.stop(true);
    throw new Error(
      `Refusing to run: server bound to ${server.hostname}, expected ${LISTEN_HOST}`
    );
  }

  console.log(`phone-models server listening on http://${server.hostname}:${server.port}`);
}

if (import.meta.main) {
  try {
    main();
  } catch (error) {
    console.error(`Error: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  }
}
